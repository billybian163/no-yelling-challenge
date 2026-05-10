App({
  globalData: {
    cloudReady: false
  },

  onLaunch() {
    // 初始化本地默认数据
    const data = wx.getStorageSync('challengeData')
    if (!data) {
      wx.setStorageSync('challengeData', {
        records: [],
        challengeStartDate: null,
        currentStreak: 0,
        longestStreak: 0,
        totalCalmDays: 0,
        totalYelledDays: 0,
        challengeCompleted: false
      })
    }

    // 初始化云开发
    if (wx.cloud) {
      wx.cloud.init({
        traceUser: true
      })
      this.globalData.cloudReady = true

      // 启动时从云端同步数据到本地
      this.syncFromCloud()
    }
  },

  // 从云端拉取数据覆盖本地（云端为准）
  syncFromCloud() {
    const db = wx.cloud.database()
    db.collection('challenge_data').where({
      _openid: '{openid}'
    }).limit(1).get().then(res => {
      if (res.data.length > 0) {
        const cloudData = res.data[0]
        // 去掉云数据库自带字段
        const cleanData = {
          records: cloudData.records || [],
          challengeStartDate: cloudData.challengeStartDate || null,
          currentStreak: cloudData.currentStreak || 0,
          longestStreak: cloudData.longestStreak || 0,
          totalCalmDays: cloudData.totalCalmDays || 0,
          totalYelledDays: cloudData.totalYelledDays || 0,
          challengeCompleted: cloudData.challengeCompleted || false
        }
        // 云端记录更多时，以云端为准
        const localData = wx.getStorageSync('challengeData')
        if (!localData || cloudData.records.length >= (localData.records || []).length) {
          wx.setStorageSync('challengeData', cleanData)
        }
      }
    }).catch(err => {
      console.warn('云端同步失败，使用本地数据', err)
    })
  }
})