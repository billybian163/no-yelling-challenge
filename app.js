const challenge = require('./utils/challenge.js')

App({
  globalData: {
    cloudReady: false,
    syncReady: Promise.resolve(false)
  },

  onLaunch() {
    challenge.ensureInitialized()

    if (wx.cloud) {
      try {
        wx.cloud.init({
          traceUser: true
        })
        this.globalData.cloudReady = true
        // 启动时从云端拉取并合并数据；页面会在同步完成后刷新展示
        this.globalData.syncReady = challenge.syncFromCloud()
      } catch (e) {
        this.globalData.cloudReady = false
        console.warn('云开发初始化失败，使用本地数据', e)
      }
    }
  },

  whenSynced() {
    return this.globalData.syncReady || Promise.resolve(false)
  }
})
