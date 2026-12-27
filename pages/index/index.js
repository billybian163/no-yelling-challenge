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
    editingToday: false,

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

  onHide() {
    this.clearConfirmModalTimer()
  },

  onUnload() {
    this.clearConfirmModalTimer()
  },

  clearConfirmModalTimer() {
    if (this.confirmModalTimer) {
      clearTimeout(this.confirmModalTimer)
      this.confirmModalTimer = null
    }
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
    const todayRecord = challenge.getTodayRecord(data)
    const calendarDays = challenge.getLast21Days(data)
    const quote = quotes.getDailyQuote()
    const calmRate = challenge.getCalmRate(data)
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
      daysRemaining: remaining,
      editingToday: false
    })
  },

  // 选择"没有吼"
  onTapCalm() {
    this.openConfirm(false)
  },

  // 选择"吼了"
  onTapYelled() {
    this.openConfirm(true)
  },

  openConfirm(yelled) {
    const patch = {
      showConfirm: true,
      pendingYelled: yelled
    }
    if (!this.data.editingToday) {
      patch.noteText = ''
      patch.showNoteInput = false
    }
    this.setData({
      ...patch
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
      showNoteInput: false,
      editingToday: false
    })

    wx.showToast({
      title: pendingYelled ? '已记录，明天加油' : '太棒了！',
      icon: pendingYelled ? 'none' : 'success',
      duration: 1500
    })

    // 延迟显示鼓励消息；页面隐藏或卸载时清理，避免弹窗出现在其他页面
    this.clearConfirmModalTimer()
    this.confirmModalTimer = setTimeout(() => {
      this.confirmModalTimer = null
      wx.showModal({
        title: pendingYelled ? '没关系' : '继续加油',
        content: msg,
        showCancel: false,
        confirmText: '好的',
        confirmColor: '#4a8c6f'
      })
    }, 1800)

    this.loadAllData()
  },

  // 取消确认
  onCancel() {
    this.setData({
      showConfirm: false,
      noteText: '',
      showNoteInput: false,
      editingToday: false
    })
  },

  // 修改今日记录
  onEditToday() {
    const todayRecord = challenge.getTodayRecord()
    if (!todayRecord) return
    this.setData({
      editingToday: true,
      showConfirm: false,
      noteText: todayRecord.note || '',
      showNoteInput: !!todayRecord.note
    })
  }
})
