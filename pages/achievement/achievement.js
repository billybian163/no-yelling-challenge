const { loadData } = require('../../utils/challenge')

// 段位定义
const RANKS = [
  { name: '新手家长', minDays: 0, icon: '🌱', color: '#a0d468' },
  { name: '温柔学徒', minDays: 3, icon: '🌿', color: '#48cfad' },
  { name: '平静守护者', minDays: 7, icon: '🌳', color: '#4fc1e9' },
  { name: '情绪大师', minDays: 14, icon: '🏔️', color: '#5d9cec' },
  { name: '育儿圣人', minDays: 21, icon: '👑', color: '#f6bb42' },
  { name: '传奇家长', minDays: 60, icon: '🌟', color: '#e040fb' }
]

// 徽章定义
const BADGES = [
  { id: 'first_calm', name: '初心不吼', desc: '完成第一次"今天没吼"打卡', icon: '🎯', condition: (data) => data.totalCalmDays >= 1 },
  { id: 'streak_3', name: '三日温柔', desc: '连续3天没有吼孩子', icon: '🌸', condition: (data) => data.longestStreak >= 3 },
  { id: 'streak_7', name: '一周平静', desc: '连续7天没有吼孩子', icon: '🌈', condition: (data) => data.longestStreak >= 7 },
  { id: 'streak_14', name: '半月坚守', desc: '连续14天没有吼孩子', icon: '💎', condition: (data) => data.longestStreak >= 14 },
  { id: 'streak_21', name: '21天挑战达人', desc: '完成21天不吼挑战！', icon: '🏆', condition: (data) => data.longestStreak >= 21 },
  { id: 'streak_60', name: '两月传奇', desc: '连续60天没有吼孩子', icon: '🌟', condition: (data) => data.longestStreak >= 60 },
  { id: 'total_10', name: '十日累积', desc: '累计10天没有吼孩子', icon: '📅', condition: (data) => data.totalCalmDays >= 10 },
  { id: 'total_30', name: '月度标兵', desc: '累计30天没有吼孩子', icon: '🗓️', condition: (data) => data.totalCalmDays >= 30 },
  { id: 'comeback', name: '重新出发', desc: '吼了之后第二天坚持打卡"没吼"', icon: '🔄', condition: (data) => checkComeback(data.records) },
  { id: 'week_perfect', name: '完美一周', desc: '一周内每天都打卡且全部"没吼"', icon: '⭐', condition: (data) => checkPerfectWeek(data.records) }
]

function checkComeback(records) {
  if (records.length < 2) return false
  const sorted = records.slice().sort((a, b) => new Date(a.date) - new Date(b.date))
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i - 1].yelled && !sorted[i].yelled) {
      // 检查是否连续日期
      const prev = new Date(sorted[i - 1].date)
      const curr = new Date(sorted[i].date)
      const diff = (curr - prev) / (1000 * 60 * 60 * 24)
      if (diff === 1) return true
    }
  }
  return false
}

function checkPerfectWeek(records) {
  if (records.length < 7) return false
  const sorted = records.slice().sort((a, b) => new Date(a.date) - new Date(b.date))
  
  for (let i = 0; i <= sorted.length - 7; i++) {
    let perfect = true
    const startDate = new Date(sorted[i].date)
    
    for (let j = 0; j < 7; j++) {
      const expectedDate = new Date(startDate)
      expectedDate.setDate(expectedDate.getDate() + j)
      const expectedStr = formatDateStr(expectedDate)
      const record = sorted.find(r => r.date === expectedStr)
      
      if (!record || record.yelled) {
        perfect = false
        break
      }
    }
    
    if (perfect) return true
  }
  return false
}

function formatDateStr(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function getCurrentRank(longestStreak) {
  let rank = RANKS[0]
  for (const r of RANKS) {
    if (longestStreak >= r.minDays) {
      rank = r
    }
  }
  return rank
}

function getNextRank(longestStreak) {
  for (const r of RANKS) {
    if (longestStreak < r.minDays) {
      return r
    }
  }
  return null
}

Page({
  data: {
    currentRank: null,
    nextRank: null,
    progressPercent: 0,
    daysToNext: 0,
    badges: [],
    unlockedCount: 0,
    totalBadges: BADGES.length,
    currentStreak: 0,
    longestStreak: 0,
    totalCalmDays: 0
  },

  onShow() {
    this.refreshAchievements()
    this.reloadAfterSync()
  },

  reloadAfterSync() {
    const app = getApp()
    if (!app || typeof app.whenSynced !== 'function') return
    app.whenSynced().then(changed => {
      if (changed) this.refreshAchievements()
    })
  },

  refreshAchievements() {
    const data = loadData()
    const currentStreak = data.currentStreak || 0
    const longestStreak = data.longestStreak || 0
    const totalCalmDays = data.totalCalmDays || 0

    // 计算段位
    const currentRank = getCurrentRank(longestStreak)
    const nextRank = getNextRank(longestStreak)

    let progressPercent = 100
    let daysToNext = 0
    if (nextRank) {
      const nextMin = nextRank.minDays
      // 段位看历史最高，但升级进度必须从当前连续天数重新累计，
      // 否则中断后只差 1 天达到历史最长，会被误显示为“还差 1 天升级”。
      progressPercent = Math.min(Math.round((currentStreak / nextMin) * 100), 100)
      daysToNext = Math.max(nextMin - currentStreak, 0)
    }

    // 计算徽章
    const badges = BADGES.map(badge => ({
      ...badge,
      unlocked: badge.condition(data)
    }))
    const unlockedCount = badges.filter(b => b.unlocked).length

    this.setData({
      currentRank,
      nextRank,
      progressPercent,
      daysToNext,
      badges,
      unlockedCount,
      totalBadges: BADGES.length,
      currentStreak,
      longestStreak,
      totalCalmDays
    })
  }
})
