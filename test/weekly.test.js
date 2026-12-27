const test = require('node:test')
const assert = require('node:assert/strict')
const { getWeeklyStats } = require('../utils/weekly.js')

const TODAY = new Date(2025, 1, 5) // 2025-02-05

test('周报按今天往前 7 个自然日生成，且跨月日期正确', () => {
  const stats = getWeeklyStats([
    { date: '2025-01-30', yelled: false, timestamp: 1 },
    { date: '2025-02-05', yelled: true, timestamp: 2 },
    { date: '2025-01-29', yelled: false, timestamp: 3 }
  ], TODAY)
  assert.equal(stats.weekRecords.length, 7)
  assert.equal(stats.weekRecords[0].date, '2025-01-30')
  assert.equal(stats.weekRecords[6].date, '2025-02-05')
  assert.equal(stats.dateRange, '1月30日 - 2月5日')
  assert.equal(stats.totalDays, 2)
  assert.equal(stats.calmDays, 1)
  assert.equal(stats.yelledDays, 1)
})

test('只打卡 1 天且没吼不会被算成完美一周', () => {
  const stats = getWeeklyStats([
    { date: '2025-02-05', yelled: false, timestamp: 1 }
  ], TODAY)
  assert.equal(stats.totalDays, 1)
  assert.equal(stats.missedDays, 6)
  assert.equal(stats.calmDays, 1)
  assert.equal(stats.calmRate, 14)
  assert.equal(stats.encouragement.includes('完美'), false)
})

test('7 天全部打卡且没吼才是完美一周', () => {
  const records = Array.from({ length: 7 }, (_, index) => {
    const date = index < 2 ? `2025-01-${30 + index}` : `2025-02-${String(index - 1).padStart(2, '0')}`
    return { date, yelled: false, timestamp: index + 1 }
  })
  const stats = getWeeklyStats(records, TODAY)
  assert.equal(stats.totalDays, 7)
  assert.equal(stats.calmDays, 7)
  assert.equal(stats.calmRate, 100)
  assert.equal(stats.missedDays, 0)
  assert.equal(stats.encouragement.includes('完美'), true)
})
