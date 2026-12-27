const { loadData } = require('../../utils/challenge')
const { getAchievementState } = require('../../utils/achievements')

const SEEN_BADGES_KEY = 'achievementSeenBadges'

function loadSeenBadges() {
  try {
    const seen = wx.getStorageSync(SEEN_BADGES_KEY)
    return Array.isArray(seen) ? seen : null
  } catch (e) {
    console.warn('读取已查看徽章失败', e)
    return null
  }
}

function saveSeenBadges(ids) {
  try {
    wx.setStorageSync(SEEN_BADGES_KEY, ids)
  } catch (e) {
    console.warn('保存已查看徽章失败', e)
  }
}

Page({
  data: getAchievementState({}),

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
    const state = getAchievementState(loadData())
    const newlyUnlocked = this.collectNewlyUnlockedBadges(state.badges)
    this.setData(state)

    if (newlyUnlocked.length > 0) {
      const title = newlyUnlocked.length === 1
        ? `解锁新徽章：${newlyUnlocked[0].name}`
        : `解锁 ${newlyUnlocked.length} 枚新徽章`
      wx.showToast({
        title,
        icon: 'none',
        duration: 2500
      })
    }
  },

  collectNewlyUnlockedBadges(badges) {
    const unlocked = badges.filter(badge => badge.unlocked)
    const seen = loadSeenBadges()
    const newlyUnlocked = seen
      ? unlocked.filter(badge => !seen.includes(badge.id))
      : []
    // 第一次打开成就页时只记录基准，不为历史已获得的徽章批量弹提示
    saveSeenBadges(unlocked.map(badge => badge.id))
    return newlyUnlocked
  }
})
