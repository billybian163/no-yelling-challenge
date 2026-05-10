Page({
  data: {
    // 呼吸状态
    phase: 'idle', // idle | inhale | hold | exhale | done
    phaseText: '准备开始',
    phaseSubText: '点击开始深呼吸',
    circleScale: 0.6,
    timer: null,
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

  onUnload() {
    this.stopBreathing()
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

    this.setData({
      isRunning: true,
      roundCount: 0,
      showTips: false
    })

    this.runBreathCycle()
  },

  // 运行一轮呼吸循环（4-7-8）
  runBreathCycle() {
    const { roundCount, totalRounds } = this.data

    if (roundCount >= totalRounds) {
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

    wx.vibrateShort({ type: 'light' }).catch(() => {})

    this.data.timer = setTimeout(() => {
      // 屏息 7秒
      this.setData({
        phase: 'hold',
        phaseText: '屏住',
        phaseSubText: '轻轻屏住呼吸...',
        circleScale: 1
      })

      this.data.timer = setTimeout(() => {
        // 呼气 8秒
        this.setData({
          phase: 'exhale',
          phaseText: '呼气',
          phaseSubText: '慢慢用嘴呼出...',
          circleScale: 0.6
        })

        wx.vibrateShort({ type: 'light' }).catch(() => {})

        this.data.timer = setTimeout(() => {
          this.setData({ roundCount: roundCount + 1 })
          this.runBreathCycle()
        }, 8000)
      }, 7000)
    }, 4000)
  },

  // 呼吸完成
  finishBreathing() {
    this.randomTip()
    this.setData({
      phase: 'done',
      phaseText: '做得很好',
      phaseSubText: '你已经冷静下来了',
      circleScale: 0.8,
      isRunning: false,
      showTips: true
    })

    wx.vibrateShort({ type: 'heavy' }).catch(() => {})
  },

  // 停止呼吸
  stopBreathing() {
    if (this.data.timer) {
      clearTimeout(this.data.timer)
    }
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

  // 切换话术
  onNextTip() {
    this.randomTip()
  }
})