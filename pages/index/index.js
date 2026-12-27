const challenge = require('../../utils/challenge.js')
const quotes = require('../../utils/quotes.js')

Page({
  data: {
    // 挑战数据
    currentStreak: 0,
    longestStreak: 0,
    totalCalmDays: 0,
    totalYelledDays: 0,
    challengeCompleted: false,
    currentCycleCompleted: false,
    everCompleted: false,
    calmRate: 0,
    hasRecords: false,

    // 今日状态
    hasRecordedToday: false,
    todayYelled: false,

    // 打卡确认弹窗
    showConfirm: false,
    pendingYelled: false,
    noteText: '',
    showNoteInput: false,

    // 21天日历
    calendarDays: [],

    // 每日名言
    quote: { text: '', author: '' },

    // 打卡后鼓励名言
    checkInQuote: { text: '', author: '' },
    showCheckInQuote: false,

    // 进度
    progressPercent: 0,
    daysRemaining: 21
  },

  onShow() {
    this.loadAllData()
    this.reloadAfterSync()
  },

  reloadAfterSync() {
    const app = getApp()
    if (!app || typeof app.whenSynced !== 'function') return
    app.whenSynced().then(changed => {
      if (changed) this.loadAllData()
    })
  },

  loadAllData() {
    const data = challenge.refreshData()
    const todayRecord = challenge.getTodayRecord()
    const calendarDays = challenge.getLast21Days()
    const quote = quotes.getDailyQuote()
    const calmRate = challenge.getCalmRate()
    const progress = Math.min((data.currentStreak / 21) * 100, 100)
    const remaining = Math.max(21 - data.currentStreak, 0)
    const currentCycleCompleted = data.currentCycleCompleted
    const everCompleted = data.everCompleted

    // 如果今天已打卡，获取打卡专属鼓励名言
    let checkInQuote = { text: '', author: '' }
    let showCheckInQuote = false
    if (todayRecord) {
      checkInQuote = quotes.getCheckInQuote(todayRecord.yelled)
      showCheckInQuote = true
    }

    this.setData({
      currentStreak: data.currentStreak,
      longestStreak: data.longestStreak,
      totalCalmDays: data.totalCalmDays,
      totalYelledDays: data.totalYelledDays,
      challengeCompleted: data.challengeCompleted,
      currentCycleCompleted,
      everCompleted,
      calmRate: calmRate,
      hasRecords: data.records.length > 0,
      hasRecordedToday: !!todayRecord,
      todayYelled: todayRecord ? todayRecord.yelled : false,
      calendarDays: calendarDays,
      quote: quote,
      checkInQuote: checkInQuote,
      showCheckInQuote: showCheckInQuote,
      progressPercent: progress,
      daysRemaining: remaining
    })
  },

  // 选择"没有吼"
  onTapCalm() {
    this.setData({
      showConfirm: true,
      pendingYelled: false,
      noteText: '',
      showNoteInput: false
    })
  },

  // 选择"吼了"
  onTapYelled() {
    this.setData({
      showConfirm: true,
      pendingYelled: true,
      noteText: '',
      showNoteInput: false
    })
  },

  // 显示备注输入
  onToggleNote() {
    this.setData({ showNoteInput: !this.data.showNoteInput })
  },

  // 备注输入
  onNoteInput(e) {
    this.setData({ noteText: e.detail.value })
  },

  // 确认记录
  onConfirm() {
    const { pendingYelled, noteText } = this.data
    const data = challenge.recordDay(pendingYelled, noteText)
    const newStreak = pendingYelled ? 0 : data.currentStreak
    const msg = quotes.getEncouragementMessage(newStreak, pendingYelled)

    this.setData({
      showConfirm: false,
      noteText: '',
      showNoteInput: false
    })

    wx.showToast({
      title: pendingYelled ? '已记录，明天加油' : '太棒了！',
      icon: pendingYelled ? 'none' : 'success',
      duration: 1500
    })

    // 延迟显示鼓励消息
    setTimeout(() => {
      wx.showModal({
        title: pendingYelled ? '没关系' : '继续加油',
        content: msg,
        showCancel: false,
        confirmText: '好的',
        confirmColor: '#4a8c6f'
      })
    }, 1800)

    // 打卡后请求订阅消息（每日提醒）
    this.requestSubscribeMessage()

    this.loadAllData()
  },

  // 取消确认
  onCancel() {
    this.setData({
      showConfirm: false,
      noteText: '',
      showNoteInput: false
    })
  },

  // 修改今日记录
  onEditToday() {
    this.setData({
      hasRecordedToday: false
    })
  },

  // 请求订阅消息权限（每日打卡提醒）
  requestSubscribeMessage() {
    // tmplId 需要在微信公众平台 -> 订阅消息 中配置后获取
    // 这里使用占位模板ID，实际使用时替换为真实的模板ID
    const tmplId = 'YOUR_TEMPLATE_ID'
    if (tmplId === 'YOUR_TEMPLATE_ID') return // 未配置模板时跳过

    wx.requestSubscribeMessage({
      tmplIds: [tmplId],
      success(res) {
        if (res[tmplId] === 'accept') {
          console.log('用户同意订阅消息')
        }
      },
      fail() {
        // 用户拒绝或不支持，静默处理
      }
    })
  }
})
