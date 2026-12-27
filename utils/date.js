const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/

function pad2(n) {
  return String(n).padStart(2, '0')
}

function toDateKey(date) {
  const d = date instanceof Date ? date : new Date(date)
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

function parseDateKey(dateKey) {
  const match = DATE_KEY_RE.exec(String(dateKey))
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(year, month - 1, day)
  // 拒绝 2025-02-31 这类会被 Date 自动进位的非法日期
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null
  }
  return date
}

// 日期字符串只表示日历天，使用 UTC 时间戳计算相差天数，避开本地时区和夏令时影响
function toUtcDay(dateKey) {
  const date = parseDateKey(dateKey)
  if (!date) return NaN
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
}

function diffDays(fromKey, toKey) {
  return Math.round((toUtcDay(toKey) - toUtcDay(fromKey)) / 86400000)
}

function addDays(dateKey, amount) {
  const date = parseDateKey(dateKey)
  if (!date) return ''
  date.setDate(date.getDate() + amount)
  return toDateKey(date)
}

function formatDate(dateKey, todayKey) {
  const today = todayKey || toDateKey(new Date())
  const diff = diffDays(dateKey, today)
  if (diff === 0) return '今天'
  if (diff === 1) return '昨天'

  const date = parseDateKey(dateKey)
  if (!date) return ''
  return `${date.getMonth() + 1}月${date.getDate()}日 ${WEEKDAYS[date.getDay()]}`
}

function getWeekday(dateKey) {
  const date = parseDateKey(dateKey)
  if (!date) return ''
  return WEEKDAYS[date.getDay()]
}

module.exports = {
  WEEKDAYS,
  toDateKey,
  parseDateKey,
  diffDays,
  addDays,
  formatDate,
  getWeekday
}
