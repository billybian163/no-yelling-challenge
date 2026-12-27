const INHALE_MS = 4000
const HOLD_MS = 7000
const EXHALE_MS = 8000

Page({
  data: {
    // 呼吸状态
    phase: 'idle', // idle | inhale | hold | exhale | done
    phaseText: '准备开始',
    phaseSubText: '点击开始深呼吸',
    circleScale: 0.6,
    roundCount: 0,
    totalRounds: 3,
    isRunning: false,

    // 冷静话术
    tips: [
      '他只是个孩子，他还在学习',
      '我深呼吸，我是安全的',
      '这件事情5年后还重要吗？',
      '我可以选择平静地回应',
      '孩子需要的是引导，不是吼叫',
      '我先让自己冷静下来',
      '情绪是暂时的，亲子关系是永久的'
    ],
    currentTip: '',
    showTips: false
  },

  onLoad() {
    this.randomTip()
  },

  onHide() {
    // 呼吸页是 tabBar 页面，切走时不会触发 onUnload，必须在这里停止计时和振动
    if (this.data.isRunning) {
      this.stopBreathing()
    } else {
      this.clearTimer()
    }
  },

  onUnload() {
    this.clearTimer()
  },

  // 随机获取冷静话术
  randomTip() {
    const tips = this.data.tips
    const index = Math.floor(Math.random() * tips.length)
    this.setData({ currentTip: tips[index] })
  },

  // 开始/重置呼吸
  onStartBreathing() {
    if (this.data.isRunning) {
      this.stopBreathing()
      return
    }

    this.clearTimer()
    this.setData({
      isRunning: true,
      roundCount: 0,
      showTips: false
    })

    this.runBreathCycle(0)
  },

  // 运行一轮呼吸循环（4-7-8），显式传入轮次避免依赖异步 setData 后的 data
  runBreathCycle(round) {
    if (!this.data.isRunning) return
    if (round >= this.data.totalRounds) {
      this.finishBreathing()
      return
    }

    // 吸气 4秒
    this.setData({
      phase: 'inhale',
      phaseText: '吸气',
      phaseSubText: '用鼻子慢慢吸气...',
      circleScale: 1
    })

    this.vibrate('light')

    this.timer = setTimeout(() => {
      if (!this.data.isRunning) return
      // 屏息 7秒
      this.setData({
        phase: 'hold',
        phaseText: '屏住',
        phaseSubText: '轻轻屏住呼吸...',
        circleScale: 1
      })

      this.timer = setTimeout(() => {
        if (!this.data.isRunning) return
        // 呼气 8秒
        this.setData({
          phase: 'exhale',
          phaseText: '呼气',
          phaseSubText: '慢慢用嘴呼出...',
          circleScale: 0.6
        })

        this.vibrate('light')

        this.timer = setTimeout(() => {
          if (!this.data.isRunning) return
          const nextRound = round + 1
          this.setData({ roundCount: nextRound })
          this.runBreathCycle(nextRound)
        }, EXHALE_MS)
      }, HOLD_MS)
    }, INHALE_MS)
  },

  // 呼吸完成
  finishBreathing() {
    this.clearTimer()
    this.randomTip()
    this.setData({
      phase: 'done',
      phaseText: '做得很好',
      phaseSubText: '你已经冷静下来了',
      circleScale: 0.8,
      isRunning: false,
      showTips: true
    })

    this.vibrate('heavy')
  },

  // 停止呼吸
  stopBreathing() {
    this.clearTimer()
    this.setData({
      phase: 'idle',
      phaseText: '准备开始',
      phaseSubText: '点击开始深呼吸',
      circleScale: 0.6,
      isRunning: false,
      roundCount: 0,
      showTips: false
    })
  },

  clearTimer() {
    if (this.timer) {
      clearTimeout(this.timer)
      this.timer = null
    }
  },

  vibrate(type) {
    if (typeof wx.vibrateShort !== 'function') return
    try {
      wx.vibrateShort({ type, fail: () => {} })
    } catch (e) {
      // 部分旧基础库不支持震动参数，静默忽略
    }
  },

  // 切换话术
  onNextTip() {
    this.randomTip()
  },

  onGoCheckIn() {
    wx.switchTab({ url: '/pages/index/index' })
  }
})
