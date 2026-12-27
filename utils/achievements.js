const { parseDateKey, diffDays } = require('./date.js')

// 段位定义
const RANKS = [
  { name: '新手家长', minDays: 0, icon: '🌱', color: '#a0d468' },
  { name: '温柔学徒', minDays: 3, icon: '🌿', color: '#48cfad' },
  { name: '平静守护者', minDays: 7, icon: '🌳', color: '#4fc1e9' },
  { name: '情绪大师', minDays: 14, icon: '🏔️', color: '#5d9cec' },
  { name: '育儿圣人', minDays: 21, icon: '👑', color: '#f6bb42' },
  { name: '传奇家长', minDays: 60, icon: '🌟', color: '#e040fb' }
]

function getUniqueSortedRecords(records) {
  if (!Array.isArray(records)) return []
  const byDate = new Map()
  for (const record of records) {
    if (!record || !parseDateKey(record.date)) continue
    byDate.set(record.date, {
      date: record.date,
      yelled: !!record.yelled,
      timestamp: Number(record.timestamp) || 0
    })
  }
  return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date))
}

function checkComeback(records) {
  const sorted = getUniqueSortedRecords(records)
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i - 1].yelled && !sorted[i].yelled &&
      diffDays(sorted[i - 1].date, sorted[i].date) === 1) {
      return true
    }
  }
  return false
}

function checkPerfectWeek(records) {
  const calmDates = getUniqueSortedRecords(records)
    .filter(record => !record.yelled)
    .map(record => record.date)
  let run = 0
  let previousDate = null
  for (const date of calmDates) {
    if (previousDate && diffDays(previousDate, date) === 1) {
      run++
    } else {
      run = 1
    }
    if (run >= 7) return true
    previousDate = date
  }
  return false
}

function streakProgress(target) {
  return data => ({ current: data.longestStreak || 0, target })
}

function totalProgress(target) {
  return data => ({ current: data.totalCalmDays || 0, target })
}

// 徽章定义
const BADGES = [
  {
    id: 'first_calm',
    name: '初心不吼',
    desc: '完成第一次"今天没吼"打卡',
    icon: '🎯',
    condition: data => (data.totalCalmDays || 0) >= 1,
    progress: totalProgress(1)
  },
  {
    id: 'streak_3',
    name: '三日温柔',
    desc: '连续3天没有吼孩子',
    icon: '🌸',
    condition: data => (data.longestStreak || 0) >= 3,
    progress: streakProgress(3)
  },
  {
    id: 'streak_7',
    name: '一周平静',
    desc: '连续7天没有吼孩子',
    icon: '🌈',
    condition: data => (data.longestStreak || 0) >= 7,
    progress: streakProgress(7)
  },
  {
    id: 'streak_14',
    name: '半月坚守',
    desc: '连续14天没有吼孩子',
    icon: '💎',
    condition: data => (data.longestStreak || 0) >= 14,
    progress: streakProgress(14)
  },
  {
    id: 'streak_21',
    name: '21天挑战达人',
    desc: '完成21天不吼挑战！',
    icon: '🏆',
    condition: data => (data.longestStreak || 0) >= 21,
    progress: streakProgress(21)
  },
  {
    id: 'streak_60',
    name: '两月传奇',
    desc: '连续60天没有吼孩子',
    icon: '🌟',
    condition: data => (data.longestStreak || 0) >= 60,
    progress: streakProgress(60)
  },
  {
    id: 'total_10',
    name: '十日累积',
    desc: '累计10天没有吼孩子',
    icon: '📅',
    condition: data => (data.totalCalmDays || 0) >= 10,
    progress: totalProgress(10)
  },
  {
    id: 'total_30',
    name: '月度标兵',
    desc: '累计30天没有吼孩子',
    icon: '🗓️',
    condition: data => (data.totalCalmDays || 0) >= 30,
    progress: totalProgress(30)
  },
  {
    id: 'comeback',
    name: '重新出发',
    desc: '吼了之后第二天坚持打卡"没吼"',
    icon: '🔄',
    condition: data => checkComeback(data.records)
  },
  {
    id: 'week_perfect',
    name: '完美一周',
    desc: '一周内每天都打卡且全部"没吼"',
    icon: '⭐',
    condition: data => checkPerfectWeek(data.records)
  }
]

function getCurrentRank(longestStreak) {
  let rank = RANKS[0]
  for (const item of RANKS) {
    if (longestStreak >= item.minDays) {
      rank = item
    }
  }
  return rank
}

function getNextRank(longestStreak) {
  for (const item of RANKS) {
    if (longestStreak < item.minDays) {
      return item
    }
  }
  return null
}

function getAchievementState(data) {
  const source = data || {}
  const records = source.records || []
  const currentStreak = source.currentStreak || 0
  const longestStreak = source.longestStreak || 0
  const totalCalmDays = source.totalCalmDays || 0

  const currentRank = getCurrentRank(longestStreak)
  const nextRank = getNextRank(longestStreak)

  let progressPercent = 100
  let daysToNext = 0
  if (nextRank) {
    // 段位看历史最高，但升级进度必须从当前连续天数重新累计，
    // 否则中断后只差 1 天达到历史最长，会被误显示为“还差 1 天升级”。
    progressPercent = Math.min(Math.round((currentStreak / nextRank.minDays) * 100), 100)
    daysToNext = Math.max(nextRank.minDays - currentStreak, 0)
  }

  const badges = BADGES.map(badge => {
    const unlocked = !!badge.condition({ ...source, records })
    const progress = !unlocked && badge.progress ? badge.progress(source) : null
    const progressText = progress
      ? `已达成 ${Math.min(progress.current, progress.target)}/${progress.target} 天`
      : ''
    return {
      id: badge.id,
      name: badge.name,
      desc: badge.desc,
      icon: badge.icon,
      unlocked,
      progressText
    }
  })

  return {
    currentRank,
    nextRank,
    progressPercent,
    daysToNext,
    badges,
    unlockedCount: badges.filter(badge => badge.unlocked).length,
    totalBadges: BADGES.length,
    currentStreak,
    longestStreak,
    totalCalmDays
  }
}

module.exports = {
  RANKS,
  BADGES,
  checkComeback,
  checkPerfectWeek,
  getCurrentRank,
  getNextRank,
  getAchievementState
}
