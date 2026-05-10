const STORAGE_KEY = 'challengeData'
const COLLECTION = 'challenge_data'

function getToday() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function formatDate(dateStr) {
  const date = new Date(dateStr)
  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)

  const todayStr = getToday()
  const yy = yesterday.getFullYear()
  const ym = String(yesterday.getMonth() + 1).padStart(2, '0')
  const yd = String(yesterday.getDate()).padStart(2, '0')
  const yesterdayStr = `${yy}-${ym}-${yd}`

  if (dateStr === todayStr) return '今天'
  if (dateStr === yesterdayStr) return '昨天'

  const weekDays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
  return `${date.getMonth() + 1}月${date.getDate()}日 ${weekDays[date.getDay()]}`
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

// ========== 业务逻辑（不变） ==========

function calculateStreak(records) {
  if (records.length === 0) return 0

  const sorted = records.slice().sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  )

  let streak = 0
  const today = new Date(getToday())

  for (let i = 0; i < 365; i++) {
    const checkDate = new Date(today)
    checkDate.setDate(checkDate.getDate() - i)
    const y = checkDate.getFullYear()
    const m = String(checkDate.getMonth() + 1).padStart(2, '0')
    const d = String(checkDate.getDate()).padStart(2, '0')
    const dateStr = `${y}-${m}-${d}`

    const record = sorted.find(r => r.date === dateStr)

    if (record) {
      if (record.yelled) break
      streak++
    } else if (i === 0) {
      continue
    } else {
      break
    }
  }

  return streak
}

function calculateLongestStreak(records) {
  if (records.length === 0) return 0

  const sorted = records.slice().sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  )

  let longest = 0
  let current = 0

  for (const record of sorted) {
    if (!record.yelled) {
      current++
      longest = Math.max(longest, current)
    } else {
      current = 0
    }
  }

  return longest
}

function recordDay(yelled, note) {
  const data = loadData()
  const todayStr = getToday()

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

  data.currentStreak = calculateStreak(data.records)
  data.longestStreak = calculateLongestStreak(data.records)
  data.totalCalmDays = data.records.filter(r => !r.yelled).length
  data.totalYelledDays = data.records.filter(r => r.yelled).length
  data.challengeCompleted = data.currentStreak >= 21 || data.longestStreak >= 21

  if (!data.challengeStartDate && !yelled) {
    data.challengeStartDate = todayStr
  }

  saveData(data)
  return data
}

function refreshData() {
  const data = loadData()
  data.currentStreak = calculateStreak(data.records)
  data.longestStreak = calculateLongestStreak(data.records)
  data.totalCalmDays = data.records.filter(r => !r.yelled).length
  data.totalYelledDays = data.records.filter(r => r.yelled).length
  data.challengeCompleted = data.currentStreak >= 21 || data.longestStreak >= 21
  saveData(data)
  return data
}

function getTodayRecord() {
  const data = loadData()
  const todayStr = getToday()
  return data.records.find(r => r.date === todayStr) || null
}

function getRecordForDate(dateStr) {
  const data = loadData()
  return data.records.find(r => r.date === dateStr) || null
}

function getLast21Days() {
  const today = new Date(getToday())
  const days = []

  for (let i = 20; i >= 0; i--) {
    const d = new Date(today)
    d.setDate(d.getDate() - i)
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const dd = String(d.getDate()).padStart(2, '0')
    const dateStr = `${y}-${m}-${dd}`
    const record = getRecordForDate(dateStr)

    days.push({
      date: dateStr,
      label: `${d.getMonth() + 1}/${d.getDate()}`,
      isToday: i === 0,
      hasRecord: !!record,
      yelled: record ? record.yelled : null
    })
  }

  return days
}

function getCalmRate() {
  const data = loadData()
  const total = data.totalCalmDays + data.totalYelledDays
  if (total === 0) return 0
  return Math.round((data.totalCalmDays / total) * 100)
}

module.exports = {
  getToday,
  formatDate,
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