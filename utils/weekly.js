const { toDateKey, parseDateKey, addDays, getWeekday } = require('./date.js')

const PERIOD_DAYS = 7

function getWeeklyStats(records, todayDate) {
  const today = todayDate instanceof Date ? todayDate : new Date()
  const todayKey = toDateKey(today)
  const byDate = new Map()
  for (const record of records || []) {
    if (!record || !parseDateKey(record.date)) continue
    byDate.set(record.date, record)
  }

  const startKey = addDays(todayKey, -(PERIOD_DAYS - 1))
  const weekRecords = []
  for (let i = 0; i < PERIOD_DAYS; i++) {
    const dateStr = addDays(startKey, i)
    const date = parseDateKey(dateStr)
    const record = byDate.get(dateStr)
    weekRecords.push({
      date: dateStr,
      weekday: getWeekday(dateStr).replace('周', ''),
      dayNum: date.getDate(),
      month: date.getMonth() + 1,
      hasRecord: !!record,
      yelled: record ? !!record.yelled : null
    })
  }

  const recorded = weekRecords.filter(day => day.hasRecord)
  const calmDays = recorded.filter(day => !day.yelled).length
  const yelledDays = recorded.filter(day => day.yelled).length
  const totalDays = recorded.length
  const missedDays = PERIOD_DAYS - totalDays
  // 温柔率分母固定为 7 天：只打卡 1 天且没吼，不应被算成“完美的一周”
  const calmRate = Math.round((calmDays / PERIOD_DAYS) * 100)

  let encouragement = ''
  if (calmRate === 100) encouragement = '完美的一周！7天全勤且都是温柔的一天'
  else if (calmRate >= 80) encouragement = '非常棒！近7天大部分时间都保持了温柔'
  else if (calmRate >= 60) encouragement = '继续加油！每一次克制都是成长'
  else if (calmRate >= 40) encouragement = '不要气馁，改变需要时间和勇气'
  else encouragement = '新的一周，新的开始！你可以的'

  const start = parseDateKey(startKey)
  const end = parseDateKey(todayKey)
  const dateRange = `${start.getMonth() + 1}月${start.getDate()}日 - ${end.getMonth() + 1}月${end.getDate()}日`

  return {
    weekRecords,
    calmDays,
    yelledDays,
    totalDays,
    missedDays,
    periodDays: PERIOD_DAYS,
    calmRate,
    encouragement,
    dateRange
  }
}

module.exports = {
  PERIOD_DAYS,
  getWeeklyStats
}
