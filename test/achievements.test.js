const test = require('node:test')
const assert = require('node:assert/strict')
const { getAchievementState, checkComeback, checkPerfectWeek } = require('../utils/achievements.js')

test('重新出发徽章要求吼了之后第二天没吼', () => {
  assert.equal(checkComeback([
    { date: '2025-01-01', yelled: true },
    { date: '2025-01-02', yelled: false }
  ]), true)
  assert.equal(checkComeback([
    { date: '2025-01-01', yelled: true },
    { date: '2025-01-03', yelled: false }
  ]), false)
})

test('完美一周必须连续 7 天且都没有吼', () => {
  const sevenDays = Array.from({ length: 7 }, (_, index) => {
    const day = String(index + 1).padStart(2, '0')
    return { date: `2025-01-${day}`, yelled: false }
  })
  assert.equal(checkPerfectWeek(sevenDays), true)
  assert.equal(checkPerfectWeek(sevenDays.slice(0, 6)), false)
  assert.equal(checkPerfectWeek([
    ...sevenDays.slice(0, 6),
    { date: '2025-01-08', yelled: false }
  ]), false)
  assert.equal(checkPerfectWeek([
    ...sevenDays.slice(0, 6),
    { date: '2025-01-07', yelled: true }
  ]), false)
})

test('段位使用历史最长连续，但升级进度从当前连续天数重新计算', () => {
  const state = getAchievementState({
    records: [],
    currentStreak: 0,
    longestStreak: 6,
    totalCalmDays: 6
  })
  assert.equal(state.currentRank.name, '温柔学徒')
  assert.equal(state.nextRank.name, '平静守护者')
  assert.equal(state.daysToNext, 7)
  assert.equal(state.progressPercent, 0)
})

test('成就状态输出纯数据，不包含条件函数，并为未解锁徽章提供进度', () => {
  const state = getAchievementState({
    records: [],
    currentStreak: 2,
    longestStreak: 2,
    totalCalmDays: 2
  })
  const streak3 = state.badges.find(badge => badge.id === 'streak_3')
  assert.equal(streak3.unlocked, false)
  assert.equal(streak3.progressText, '已达成 2/3 天')
  assert.equal('condition' in streak3, false)
  assert.equal(state.unlockedCount, 1)
})
