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
const SCHEMA_VERSION = 1
const CLOUD_QUERY_LIMIT = 20

let cloudSyncQueue = Promise.resolve()
let cloudGeneration = 0

function getToday() {
  return toDateKey(new Date())
}

function formatDate(dateStr) {
  return formatDateKey(dateStr, getToday())
}

function toTimestamp(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (value instanceof Date) return value.getTime()
  if (value && typeof value === 'object' && value.$date) {
    return new Date(value.$date).getTime() || 0
  }
  return 0
}

function getDefaultData() {
  return {
    schemaVersion: SCHEMA_VERSION,
    records: [],
    challengeStartDate: null,
    currentStreak: 0,
    longestStreak: 0,
    totalCalmDays: 0,
    totalYelledDays: 0,
    challengeCompleted: false,
    currentCycleCompleted: false,
    everCompleted: false,
    clearedAt: 0,
    updatedAt: 0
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
    // 当前周期是否完成，以及历史是否曾经完成，是两个不同的概念
    currentCycleCompleted: currentStreak >= CHALLENGE_DAYS,
    everCompleted: longestStreak >= CHALLENGE_DAYS,
    // 兼容旧字段：表示历史上是否曾完成 21 天挑战
    challengeCompleted: longestStreak >= CHALLENGE_DAYS
  }
}

function normalizeData(raw) {
  const input = raw && typeof raw === 'object' ? raw : {}
  const stats = calculateStats(input.records)
  return {
    schemaVersion: SCHEMA_VERSION,
    records: stats.records,
    challengeStartDate: typeof input.challengeStartDate === 'string' ? input.challengeStartDate : null,
    currentStreak: stats.currentStreak,
    longestStreak: stats.longestStreak,
    totalCalmDays: stats.totalCalmDays,
    totalYelledDays: stats.totalYelledDays,
    challengeCompleted: stats.challengeCompleted,
    currentCycleCompleted: stats.currentCycleCompleted,
    everCompleted: stats.everCompleted,
    clearedAt: toTimestamp(input.clearedAt),
    updatedAt: toTimestamp(input.updatedAt)
  }
}

// 合并本地和云端数据：以记录为单位按时间取较新值，并用 clearedAt 标记清空操作
function mergeData(localRaw, cloudRaw) {
  const local = normalizeData(localRaw)
  const cloud = normalizeData(cloudRaw)
  const clearedAt = Math.max(local.clearedAt, cloud.clearedAt)
  const byDate = new Map()

  for (const record of [...local.records, ...cloud.records]) {
    if (record.timestamp <= clearedAt) continue
    const existing = byDate.get(record.date)
    if (!existing || record.timestamp > existing.timestamp) {
      byDate.set(record.date, record)
    }
  }

  const records = normalizeRecords(Array.from(byDate.values()))
    .filter(record => record.timestamp > clearedAt)

  let challengeStartDate = null
  if (local.clearedAt > cloud.clearedAt) {
    challengeStartDate = local.challengeStartDate
  } else if (cloud.clearedAt > local.clearedAt) {
    challengeStartDate = cloud.challengeStartDate
  } else {
    const candidates = [local.challengeStartDate, cloud.challengeStartDate]
      .filter(Boolean)
      .sort()
    challengeStartDate = candidates[0] || null
  }
  if (records.length === 0) challengeStartDate = null

  return normalizeData({
    records,
    challengeStartDate,
    clearedAt,
    updatedAt: Math.max(local.updatedAt, cloud.updatedAt)
  })
}

function sameContent(a, b) {
  return JSON.stringify({
    records: a.records,
    challengeStartDate: a.challengeStartDate,
    clearedAt: a.clearedAt
  }) === JSON.stringify({
    records: b.records,
    challengeStartDate: b.challengeStartDate,
    clearedAt: b.clearedAt
  })
}

// ========== 本地存储 ==========

function readLocalRaw() {
  try {
    return wx.getStorageSync(STORAGE_KEY)
  } catch (e) {
    console.error('读取本地数据失败', e)
    return null
  }
}

function writeLocal(data) {
  try {
    wx.setStorageSync(STORAGE_KEY, data)
    return true
  } catch (e) {
    console.error('保存本地数据失败', e)
    return false
  }
}

function ensureInitialized() {
  const raw = readLocalRaw()
  if (!raw) {
    writeLocal(normalizeData(getDefaultData()))
  }
}

function loadData() {
  const raw = readLocalRaw()
  return normalizeData(raw || getDefaultData())
}

function saveData(data) {
  const normalized = normalizeData(data)
  normalized.updatedAt = Math.max(Date.now(), normalized.updatedAt)
  // 先写本地（同步，快速），云端由队列异步同步
  writeLocal(normalized)
  scheduleCloudPush()
  return normalized
}

// ========== 云端同步 ==========

function isCloudReady() {
  const app = getApp()
  return !!(app && app.globalData && app.globalData.cloudReady && wx.cloud)
}

function enqueueCloud(task) {
  const run = cloudSyncQueue.then(task, task)
  cloudSyncQueue = run.then(() => undefined, () => undefined)
  return run
}

function cloudPayload(data) {
  return {
    schemaVersion: data.schemaVersion,
    records: data.records,
    challengeStartDate: data.challengeStartDate,
    clearedAt: data.clearedAt,
    updatedAt: data.updatedAt,
    // 兼容旧版本客户端读取这些字段
    currentStreak: data.currentStreak,
    longestStreak: data.longestStreak,
    totalCalmDays: data.totalCalmDays,
    totalYelledDays: data.totalYelledDays,
    challengeCompleted: data.challengeCompleted,
    currentCycleCompleted: data.currentCycleCompleted,
    everCompleted: data.everCompleted
  }
}

function getCloudCollection() {
  return wx.cloud.database().collection(COLLECTION)
}

function fetchCloudDocs() {
  return getCloudCollection()
    .where({ _openid: '{openid}' })
    .limit(CLOUD_QUERY_LIMIT)
    .get()
    .then(res => res.data || [])
}

function latestCloudDoc(docs) {
  return docs.reduce((latest, doc) => {
    if (!latest) return doc
    return toTimestamp(doc.updatedAt) > toTimestamp(latest.updatedAt) ? doc : latest
  }, null)
}

function pushCloud(data) {
  if (!isCloudReady()) return Promise.resolve(false)

  return fetchCloudDocs().then(docs => {
    const payload = cloudPayload(data)
    const latest = latestCloudDoc(docs)
    if (latest) {
      return getCloudCollection().doc(latest._id).update({ data: payload }).then(() => true)
    }
    return getCloudCollection().add({ data: payload }).then(() => true)
  }).catch(err => {
    console.warn('云端同步失败', err)
    return false
  })
}

function scheduleCloudPush() {
  if (!isCloudReady()) return Promise.resolve(false)
  const generation = cloudGeneration
  return enqueueCloud(() => {
    // 清空数据会递增 generation，避免清空前排队的旧写入把数据写回云端
    if (generation !== cloudGeneration) return false
    // 执行时重新读取本地最新数据，避免并发保存时旧快照覆盖新数据
    return pushCloud(loadData())
  })
}

// 启动时从云端拉取并合并到本地，返回本地是否发生变化
function syncFromCloud() {
  if (!isCloudReady()) return Promise.resolve(false)

  return enqueueCloud(() => {
    return fetchCloudDocs().then(docs => {
      const localBefore = loadData()
      if (docs.length === 0) {
        return {
          changed: false,
          shouldPush: localBefore.records.length > 0 || localBefore.clearedAt > 0
        }
      }

      let merged = localBefore
      for (const doc of docs) {
        merged = mergeData(merged, doc)
      }
      const changed = !sameContent(localBefore, merged)
      if (changed) writeLocal(merged)

      const maxCloudUpdatedAt = docs.reduce(
        (max, doc) => Math.max(max, toTimestamp(doc.updatedAt)),
        0
      )
      return {
        changed,
        shouldPush: merged.updatedAt > maxCloudUpdatedAt &&
          (merged.records.length > 0 || merged.clearedAt > 0)
      }
    }).catch(err => {
      console.warn('云端同步失败，使用本地数据', err)
      return { changed: false, shouldPush: false }
    })
  }).then(result => {
    if (result.shouldPush) scheduleCloudPush()
    return result.changed
  })
}

// ========== 清除数据（含云端） ==========

function clearAllData() {
  // 让清空前已经排队的写入失效
  cloudGeneration++
  const now = Date.now()
  const defaultData = normalizeData({
    ...getDefaultData(),
    clearedAt: now,
    updatedAt: now
  })
  writeLocal(defaultData)

  if (isCloudReady()) {
    enqueueCloud(() => pushCloud(defaultData))
  }

  return defaultData
}

function flushCloudSync() {
  return cloudSyncQueue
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
  data.currentCycleCompleted = stats.currentCycleCompleted
  data.everCompleted = stats.everCompleted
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

  if (!data.challengeStartDate) {
    data.challengeStartDate = todayStr
  }

  applyStats(data)
  return saveData(data)
}

function refreshData() {
  return loadData()
}

function getTodayRecord(sourceData) {
  const data = sourceData || loadData()
  const todayStr = getToday()
  return data.records.find(r => r.date === todayStr) || null
}

function getRecordForDate(dateStr, sourceData) {
  const data = sourceData || loadData()
  return data.records.find(r => r.date === dateStr) || null
}

function getLast21Days(sourceData) {
  const todayKey = getToday()
  const data = sourceData || loadData()
  const byDate = new Map(data.records.map(record => [record.date, record]))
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
  normalizeData,
  mergeData,
  loadData,
  saveData,
  clearAllData,
  recordDay,
  refreshData,
  getTodayRecord,
  getRecordForDate,
  getLast21Days,
  getCalmRate,
  ensureInitialized,
  syncFromCloud,
  flushCloudSync
}
