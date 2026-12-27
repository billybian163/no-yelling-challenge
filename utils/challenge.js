const {
  toDateKey,
  parseDateKey,
  diffDays,
  addDays,
  formatDate: formatDateKey
} = require('./date.js')

const STORAGE_KEY = 'challengeData'
const COLLECTION = 'challenge_data'
const CHALLENGE_DAYS = 21

function getToday() {
  return toDateKey(new Date())
}

function formatDate(dateStr) {
  return formatDateKey(dateStr, getToday())
}

function getDefaultData() {
  return {
    records: [],
    challengeStartDate: null,
    currentStreak: 0,
    longestStreak: 0,
    totalCalmDays: 0,
    totalYelledDays: 0,
    challengeCompleted: false
  }
}

function normalizeRecords(records) {
  if (!Array.isArray(records)) return []

  const byDate = new Map()
  for (const raw of records) {
    if (!raw || !parseDateKey(raw.date)) continue
    const record = {
      date: raw.date,
      yelled: !!raw.yelled,
      note: typeof raw.note === 'string' ? raw.note : '',
      timestamp: Number(raw.timestamp) || 0
    }
    const existing = byDate.get(record.date)
    if (!existing || record.timestamp >= existing.timestamp) {
      byDate.set(record.date, record)
    }
  }

  return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date))
}

function calculateStats(records, todayKey) {
  const today = todayKey || getToday()
  const normalized = normalizeRecords(records)
  const byDate = new Map(normalized.map(record => [record.date, record]))

  const totalCalmDays = normalized.filter(record => !record.yelled).length
  const totalYelledDays = normalized.filter(record => record.yelled).length

  // 当前连续：今天还没记录时，保留截至昨天的连续天数；今天记录“吼了”则立即归零
  let currentStreak = 0
  let cursor = today
  let firstDay = true
  let guard = 0
  while (guard <= normalized.length + 1) {
    const record = byDate.get(cursor)
    if (record) {
      if (record.yelled) break
      currentStreak++
    } else if (!firstDay) {
      break
    }
    firstDay = false
    cursor = addDays(cursor, -1)
    guard++
  }

  // 历史最长连续：必须日期相邻，且相邻两天都没有吼
  const calmDates = normalized
    .filter(record => !record.yelled)
    .map(record => record.date)
    .sort()
  let longestStreak = 0
  let run = 0
  let previousDate = null
  for (const date of calmDates) {
    if (previousDate && diffDays(previousDate, date) === 1) {
      run++
    } else {
      run = 1
    }
    if (run > longestStreak) longestStreak = run
    previousDate = date
  }

  return {
    records: normalized,
    currentStreak,
    longestStreak,
    totalCalmDays,
    totalYelledDays,
    calmRate: totalCalmDays + totalYelledDays > 0
      ? Math.round((totalCalmDays / (totalCalmDays + totalYelledDays)) * 100)
      : 0,
    challengeCompleted: currentStreak >= CHALLENGE_DAYS || longestStreak >= CHALLENGE_DAYS
  }
}

// ========== 本地存储 ==========

function loadData() {
  try {
    const data = wx.getStorageSync(STORAGE_KEY)
    if (data) return data
  } catch (e) {
    console.error('读取本地数据失败', e)
  }
  return getDefaultData()
}

function saveData(data) {
  // 1. 先写本地（同步，快速）
  try {
    wx.setStorageSync(STORAGE_KEY, data)
  } catch (e) {
    console.error('保存本地数据失败', e)
  }

  // 2. 异步写云端（后台同步，不阻塞界面）
  syncToCloud(data)
}

// ========== 云端同步 ==========

function syncToCloud(data) {
  const app = getApp()
  if (!app || !app.globalData.cloudReady) return

  const db = wx.cloud.database()

  // 构造纯数据，去掉不需要的字段
  const cloudPayload = {
    records: data.records,
    challengeStartDate: data.challengeStartDate,
    currentStreak: data.currentStreak,
    longestStreak: data.longestStreak,
    totalCalmDays: data.totalCalmDays,
    totalYelledDays: data.totalYelledDays,
    challengeCompleted: data.challengeCompleted,
    updatedAt: db.serverDate()
  }

  // 查找当前用户在云端是否已有文档
  db.collection(COLLECTION).where({
    _openid: '{openid}'
  }).limit(1).get().then(res => {
    if (res.data.length > 0) {
      // 已有文档，更新
      db.collection(COLLECTION).doc(res.data[0]._id).update({
        data: cloudPayload
      }).catch(err => {
        console.warn('云端更新失败', err)
      })
    } else {
      // 新用户，创建文档
      db.collection(COLLECTION).add({
        data: cloudPayload
      }).catch(err => {
        console.warn('云端创建失败', err)
      })
    }
  }).catch(err => {
    console.warn('云端查询失败', err)
  })
}

// ========== 清除数据（含云端） ==========

function clearAllData() {
  const defaultData = getDefaultData()

  try {
    wx.setStorageSync(STORAGE_KEY, defaultData)
  } catch (e) {
    console.error('清除本地数据失败', e)
  }

  // 同步清除云端
  const app = getApp()
  if (app && app.globalData.cloudReady) {
    const db = wx.cloud.database()
    db.collection(COLLECTION).where({
      _openid: '{openid}'
    }).limit(1).get().then(res => {
      if (res.data.length > 0) {
        db.collection(COLLECTION).doc(res.data[0]._id).update({
          data: {
            records: [],
            challengeStartDate: null,
            currentStreak: 0,
            longestStreak: 0,
            totalCalmDays: 0,
            totalYelledDays: 0,
            challengeCompleted: false,
            updatedAt: db.serverDate()
          }
        })
      }
    }).catch(() => {})
  }

  return defaultData
}

// ========== 业务逻辑 ==========

function applyStats(data) {
  const stats = calculateStats(data.records)
  data.records = stats.records
  data.currentStreak = stats.currentStreak
  data.longestStreak = stats.longestStreak
  data.totalCalmDays = stats.totalCalmDays
  data.totalYelledDays = stats.totalYelledDays
  data.challengeCompleted = stats.challengeCompleted
  return data
}

function recordDay(yelled, note) {
  const data = loadData()
  const todayStr = getToday()

  if (!Array.isArray(data.records)) data.records = []

  const newRecord = {
    date: todayStr,
    yelled: yelled,
    note: note || '',
    timestamp: Date.now()
  }

  const existingIndex = data.records.findIndex(r => r.date === todayStr)
  if (existingIndex >= 0) {
    data.records[existingIndex] = newRecord
  } else {
    data.records.push(newRecord)
  }

  if (!data.challengeStartDate && !yelled) {
    data.challengeStartDate = todayStr
  }

  applyStats(data)
  saveData(data)
  return data
}

function refreshData() {
  const data = loadData()
  applyStats(data)
  saveData(data)
  return data
}

function getTodayRecord() {
  const data = loadData()
  const todayStr = getToday()
  return (data.records || []).find(r => r.date === todayStr) || null
}

function getRecordForDate(dateStr) {
  const data = loadData()
  return (data.records || []).find(r => r.date === dateStr) || null
}

function getLast21Days() {
  const todayKey = getToday()
  const data = loadData()
  const byDate = new Map((data.records || []).map(record => [record.date, record]))
  const days = []

  for (let i = 20; i >= 0; i--) {
    const dateStr = addDays(todayKey, -i)
    const date = parseDateKey(dateStr)
    const record = byDate.get(dateStr)

    days.push({
      date: dateStr,
      label: `${date.getMonth() + 1}/${date.getDate()}`,
      isToday: i === 0,
      hasRecord: !!record,
      yelled: record ? record.yelled : null
    })
  }

  return days
}

function getCalmRate(data) {
  const source = data || loadData()
  const total = source.totalCalmDays + source.totalYelledDays
  if (total === 0) return 0
  return Math.round((source.totalCalmDays / total) * 100)
}

module.exports = {
  getToday,
  formatDate,
  calculateStats,
  normalizeRecords,
  loadData,
  saveData,
  clearAllData,
  recordDay,
  refreshData,
  getTodayRecord,
  getRecordForDate,
  getLast21Days,
  getCalmRate
}
