const test = require('node:test')
const assert = require('node:assert/strict')
const { addDays } = require('../utils/date.js')

function loadChallenge(records) {
  const store = {
    challengeData: {
      records: records || [],
      challengeStartDate: null,
      currentStreak: 0,
      longestStreak: 0,
      totalCalmDays: 0,
      totalYelledDays: 0,
      challengeCompleted: false
    }
  }
  let storageReads = 0

  global.wx = {
    getStorageSync(key) {
      storageReads++
      return store[key]
    },
    setStorageSync(key, value) {
      store[key] = JSON.parse(JSON.stringify(value))
    }
  }
  global.getApp = () => ({ globalData: { cloudReady: false } })

  delete require.cache[require.resolve('../utils/challenge.js')]
  const challenge = require('../utils/challenge.js')
  return { challenge, store, getStorageReads: () => storageReads }
}

test('最长连续天数不会把间隔日期算作连续', () => {
  const { challenge } = loadChallenge([
    { date: '2025-01-01', yelled: false, timestamp: 1 },
    { date: '2025-01-03', yelled: false, timestamp: 2 },
    { date: '2025-01-05', yelled: false, timestamp: 3 }
  ])
  const stats = challenge.calculateStats(challenge.loadData().records, '2025-01-05')
  assert.equal(stats.currentStreak, 1)
  assert.equal(stats.longestStreak, 1)
})

test('相邻日期且没有吼才累计最长连续天数', () => {
  const { challenge } = loadChallenge([
    { date: '2025-01-01', yelled: false, timestamp: 1 },
    { date: '2025-01-02', yelled: false, timestamp: 2 },
    { date: '2025-01-03', yelled: true, timestamp: 3 },
    { date: '2025-01-04', yelled: false, timestamp: 4 },
    { date: '2025-01-05', yelled: false, timestamp: 5 }
  ])
  const stats = challenge.calculateStats(challenge.loadData().records, '2025-01-05')
  assert.equal(stats.currentStreak, 2)
  assert.equal(stats.longestStreak, 2)
  assert.equal(stats.totalCalmDays, 4)
  assert.equal(stats.totalYelledDays, 1)
})

test('今天未记录时保留截至昨天的当前连续天数', () => {
  const { challenge } = loadChallenge([
    { date: '2025-01-30', yelled: false, timestamp: 1 },
    { date: '2025-01-31', yelled: false, timestamp: 2 },
    { date: '2025-02-01', yelled: false, timestamp: 3 }
  ])
  const stats = challenge.calculateStats(challenge.loadData().records, '2025-02-02')
  assert.equal(stats.currentStreak, 3)
})

test('今天记录吼了后当前连续归零，历史最长保留', () => {
  const { challenge } = loadChallenge([
    { date: '2025-01-01', yelled: false, timestamp: 1 },
    { date: '2025-01-02', yelled: false, timestamp: 2 },
    { date: '2025-01-03', yelled: false, timestamp: 3 }
  ])
  const stats = challenge.calculateStats(
    [...challenge.loadData().records, { date: '2025-01-04', yelled: true, timestamp: 4 }],
    '2025-01-04'
  )
  assert.equal(stats.currentStreak, 0)
  assert.equal(stats.longestStreak, 3)
})

test('最长连续可跨月和跨年计算', () => {
  const { challenge } = loadChallenge([
    { date: '2024-12-30', yelled: false, timestamp: 1 },
    { date: '2024-12-31', yelled: false, timestamp: 2 },
    { date: '2025-01-01', yelled: false, timestamp: 3 },
    { date: '2025-01-02', yelled: false, timestamp: 4 }
  ])
  const stats = challenge.calculateStats(challenge.loadData().records, '2025-01-02')
  assert.equal(stats.currentStreak, 4)
  assert.equal(stats.longestStreak, 4)
})

test('getLast21Days 一次读取本地存储', () => {
  const { challenge, getStorageReads } = loadChallenge([
    { date: '2025-01-01', yelled: false, timestamp: 1 }
  ])
  const days = challenge.getLast21Days()
  assert.equal(days.length, 21)
  assert.equal(days[20].isToday, true)
  assert.equal(getStorageReads(), 1)
})

test('重复日期只保留时间更新的记录', () => {
  const { challenge } = loadChallenge()
  const records = challenge.normalizeRecords([
    { date: '2025-01-01', yelled: true, note: 'old', timestamp: 1 },
    { date: '2025-01-01', yelled: false, note: 'new', timestamp: 2 }
  ])
  assert.equal(records.length, 1)
  assert.equal(records[0].yelled, false)
  assert.equal(records[0].note, 'new')
})

test('完成 21 天后区分当前周期完成与历史曾完成', () => {
  const { challenge } = loadChallenge()
  const records = Array.from({ length: 21 }, (_, index) => ({
    date: addDays('2025-01-01', index),
    yelled: false,
    timestamp: index + 1
  }))
  const completed = challenge.calculateStats(records, '2025-01-21')
  assert.equal(completed.currentCycleCompleted, true)
  assert.equal(completed.everCompleted, true)
  assert.equal(completed.challengeCompleted, true)

  const relapsed = challenge.calculateStats(
    [...records, { date: '2025-01-22', yelled: true, timestamp: 100 }],
    '2025-01-22'
  )
  assert.equal(relapsed.currentStreak, 0)
  assert.equal(relapsed.longestStreak, 21)
  assert.equal(relapsed.currentCycleCompleted, false)
  assert.equal(relapsed.everCompleted, true)
  assert.equal(relapsed.challengeCompleted, true)
})

test('第一天就记录吼了也会设置 challengeStartDate', () => {
  const { challenge, store } = loadChallenge()
  challenge.recordDay(true, '')
  assert.equal(store.challengeData.challengeStartDate, challenge.getToday())
})
