const challenge = require('../../utils/challenge.js')

Page({
  data: {
    records: [],
    hasRecords: false,
    currentStreak: 0,
    longestStreak: 0,
    totalCalmDays: 0,
    totalYelledDays: 0,
    calmRate: 0
  },

  onShow() {
    this.loadRecords()
  },

  loadRecords() {
    const data = challenge.refreshData()
    const calmRate = challenge.getCalmRate()

    // 按日期倒序排列
    const sorted = data.records.slice().sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    )

    // 格式化记录
    const records = sorted.map(r => ({
      ...r,
      displayDate: challenge.formatDate(r.date),
      statusText: r.yelled ? '吼了' : '没有吼',
      statusClass: r.yelled ? 'yelled' : 'calm'
    }))

    this.setData({
      records: records,
      hasRecords: records.length > 0,
      currentStreak: data.currentStreak,
      longestStreak: data.longestStreak,
      totalCalmDays: data.totalCalmDays,
      totalYelledDays: data.totalYelledDays,
      calmRate: calmRate
    })
  },

  onClearData() {
    wx.showModal({
      title: '确认清除',
      content: '清除所有记录后无法恢复，确定要清除吗？',
      confirmColor: '#e67e56',
      success: (res) => {
        if (res.confirm) {
          challenge.clearAllData()
          this.loadRecords()
          wx.showToast({
            title: '已清除',
            icon: 'success'
          })
        }
      }
    })
  }
})