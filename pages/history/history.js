const challenge = require('../../utils/challenge.js')
const { getWeeklyStats } = require('../../utils/weekly.js')

Page({
  data: {
    records: [],
    hasRecords: false,
    currentStreak: 0,
    longestStreak: 0,
    totalCalmDays: 0,
    totalYelledDays: 0,
    calmRate: 0,
    showPoster: false,
    posterReady: false,
    weeklyData: null,
    posterTempPath: ''
  },

  onShow() {
    this.loadRecords()
    this.reloadAfterSync()
  },

  onUnload() {
    this.clearPosterTimer()
    wx.hideLoading()
  },

  noop() {},

  clearPosterTimer() {
    if (this.posterTimer) {
      clearTimeout(this.posterTimer)
      this.posterTimer = null
    }
  },

  reloadAfterSync() {
    const app = getApp()
    if (!app || typeof app.whenSynced !== 'function') return
    app.whenSynced().then(changed => {
      if (changed) this.loadRecords()
    })
  },

  // ========== 分享给朋友 ==========
  onShareAppMessage() {
    const data = this.data
    const shareObj = {
      title: data.currentStreak > 0
        ? `我已连续${data.currentStreak}天不吼孩子，一起来挑战吧！`
        : '我正在挑战21天不吼孩子，一起来吧！',
      path: '/pages/index/index'
    }
    if (data.posterTempPath) {
      shareObj.imageUrl = data.posterTempPath
    }
    return shareObj
  },

  // ========== 分享到朋友圈 ==========
  onShareTimeline() {
    const shareObj = {
      title: '不吼孩子 · 21天温柔育儿挑战',
      query: 'from=timeline'
    }
    if (this.data.posterTempPath) {
      shareObj.imageUrl = this.data.posterTempPath
    }
    return shareObj
  },

  loadRecords() {
    const data = challenge.refreshData()
    const calmRate = challenge.getCalmRate(data)

    const sorted = data.records.slice().sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    )

    const records = sorted.map(r => ({
      ...r,
      displayDate: challenge.formatDate(r.date),
      statusText: r.yelled ? '吼了' : '没有吼',
      statusClass: r.yelled ? 'yelled' : 'calm'
    }))

    this.setData({
      records,
      hasRecords: records.length > 0,
      currentStreak: data.currentStreak,
      longestStreak: data.longestStreak,
      totalCalmDays: data.totalCalmDays,
      totalYelledDays: data.totalYelledDays,
      calmRate
    })
  },

  // ========== 周报海报 ==========

  onGenerateReport() {
    if (this.data.showPoster || this.posterTimer) return

    const data = challenge.loadData()
    const weeklyData = getWeeklyStats(data.records)

    if (weeklyData.totalDays === 0) {
      wx.showToast({ title: '近7天暂无记录', icon: 'none' })
      return
    }

    wx.showLoading({ title: '生成中...', mask: true })
    this.setData({
      showPoster: true,
      posterReady: false,
      weeklyData,
      posterTempPath: ''
    }, () => {
      if (!this.data.showPoster) return
      // setData 回调时 canvas 已挂载；留一个极短延迟兼容部分 Android 机型
      this.posterTimer = setTimeout(() => {
        this.posterTimer = null
        if (!this.data.showPoster) return
        this.drawPoster(weeklyData)
      }, 50)
    })
  },

  drawPoster(weeklyData) {
    const query = wx.createSelectorQuery()
    query.select('#posterCanvas')
      .fields({ node: true, size: true })
      .exec((res) => {
        if (!this.data.showPoster) {
          wx.hideLoading()
          return
        }
        if (!res[0] || !res[0].node) {
          this.failPoster('海报生成失败，请重试')
          return
        }

        const canvas = res[0].node
        const ctx = canvas.getContext('2d')
        const dpr = (wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()).pixelRatio
        const width = 600
        const height = 960

        canvas.width = width * dpr
        canvas.height = height * dpr
        ctx.scale(dpr, dpr)

        // ===== 背景 =====
        const gradient = ctx.createLinearGradient(0, 0, 0, height)
        gradient.addColorStop(0, '#e8f5e9')
        gradient.addColorStop(0.5, '#f1f8e9')
        gradient.addColorStop(1, '#fff8e1')
        ctx.fillStyle = gradient
        ctx.fillRect(0, 0, width, height)

        // 装饰圆
        ctx.beginPath()
        ctx.arc(width - 60, 80, 100, 0, Math.PI * 2)
        ctx.fillStyle = 'rgba(74, 140, 111, 0.08)'
        ctx.fill()

        ctx.beginPath()
        ctx.arc(40, height - 150, 80, 0, Math.PI * 2)
        ctx.fillStyle = 'rgba(255, 183, 77, 0.1)'
        ctx.fill()

        // ===== 标题 =====
        ctx.fillStyle = '#2e7d32'
        ctx.font = 'bold 36px sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText('不吼孩子 · 近7天情绪周报', width / 2, 70)

        ctx.fillStyle = '#666'
        ctx.font = '20px sans-serif'
        ctx.fillText(weeklyData.dateRange, width / 2, 110)

        // ===== 核心数据卡片 =====
        this.drawRoundRect(ctx, 40, 140, width - 80, 160, 20)
        ctx.fillStyle = '#ffffff'
        ctx.fill()
        ctx.strokeStyle = 'rgba(74, 140, 111, 0.2)'
        ctx.lineWidth = 1
        ctx.stroke()

        const cardY = 180
        const colWidth = (width - 80) / 3

        ctx.fillStyle = '#4a8c6f'
        ctx.font = 'bold 48px sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText(String(weeklyData.calmDays), 40 + colWidth * 0.5, cardY + 30)
        ctx.fillStyle = '#888'
        ctx.font = '18px sans-serif'
        ctx.fillText('温柔天数', 40 + colWidth * 0.5, cardY + 65)

        ctx.fillStyle = '#4a8c6f'
        ctx.font = 'bold 48px sans-serif'
        ctx.fillText(weeklyData.calmRate + '%', 40 + colWidth * 1.5, cardY + 30)
        ctx.fillStyle = '#888'
        ctx.font = '18px sans-serif'
        ctx.fillText('7天温柔率', 40 + colWidth * 1.5, cardY + 65)

        ctx.fillStyle = '#ff8f00'
        ctx.font = 'bold 48px sans-serif'
        ctx.fillText(String(weeklyData.totalDays), 40 + colWidth * 2.5, cardY + 30)
        ctx.fillStyle = '#888'
        ctx.font = '18px sans-serif'
        ctx.fillText('打卡天数', 40 + colWidth * 2.5, cardY + 65)

        // ===== 一周日历 =====
        const calY = 340
        ctx.fillStyle = '#333'
        ctx.font = 'bold 22px sans-serif'
        ctx.textAlign = 'left'
        ctx.fillText('近7天记录', 50, calY)

        const dotStartX = 50
        const dotSpacing = (width - 100) / 7
        const dotY = calY + 60

        weeklyData.weekRecords.forEach((day, i) => {
          const cx = dotStartX + dotSpacing * i + dotSpacing / 2

          ctx.beginPath()
          ctx.arc(cx, dotY, 24, 0, Math.PI * 2)
          if (day.hasRecord && !day.yelled) {
            ctx.fillStyle = '#4caf50'
          } else if (day.hasRecord && day.yelled) {
            ctx.fillStyle = '#ff7043'
          } else {
            ctx.fillStyle = '#e0e0e0'
          }
          ctx.fill()

          ctx.fillStyle = '#fff'
          ctx.font = '18px sans-serif'
          ctx.textAlign = 'center'
          if (day.hasRecord) {
            ctx.fillText(day.yelled ? '✕' : '✓', cx, dotY + 6)
          }

          ctx.fillStyle = '#999'
          ctx.font = '16px sans-serif'
          ctx.fillText('周' + day.weekday, cx, dotY + 55)
          ctx.fillText(day.dayNum + '日', cx, dotY + 75)
        })

        // ===== 鼓励语卡片 =====
        const encY = 510
        this.drawRoundRect(ctx, 40, encY, width - 80, 100, 16)
        ctx.fillStyle = 'rgba(74, 140, 111, 0.06)'
        ctx.fill()

        ctx.fillStyle = '#2e7d32'
        ctx.font = '22px sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText(weeklyData.encouragement, width / 2, encY + 58)

        // ===== 进度条 =====
        const barY = 650
        ctx.fillStyle = '#333'
        ctx.font = 'bold 20px sans-serif'
        ctx.textAlign = 'left'
        ctx.fillText('7天温柔率进度', 50, barY)

        this.drawRoundRect(ctx, 50, barY + 20, width - 100, 24, 12)
        ctx.fillStyle = '#e8e8e8'
        ctx.fill()

        const barWidth = (width - 100) * weeklyData.calmRate / 100
        if (barWidth > 0) {
          this.drawRoundRect(ctx, 50, barY + 20, barWidth, 24, 12)
          const barGradient = ctx.createLinearGradient(50, 0, 50 + barWidth, 0)
          barGradient.addColorStop(0, '#66bb6a')
          barGradient.addColorStop(1, '#2e7d32')
          ctx.fillStyle = barGradient
          ctx.fill()
        }

        ctx.fillStyle = '#4a8c6f'
        ctx.font = 'bold 18px sans-serif'
        ctx.textAlign = 'right'
        ctx.fillText(weeklyData.calmRate + '%', width - 50, barY + 75)

        // ===== 底部：小程序码 =====
        const bottomY = 760
        const qrSize = 120
        const qrX = width / 2 - qrSize / 2
        const qrY = bottomY

        const drawFinish = () => {
          ctx.fillStyle = '#888'
          ctx.font = '16px sans-serif'
          ctx.textAlign = 'center'
          ctx.fillText('长按识别小程序码', width / 2, qrY + qrSize + 25)
          ctx.fillText('一起挑战21天不吼孩子', width / 2, qrY + qrSize + 50)

          ctx.fillStyle = '#ccc'
          ctx.font = '14px sans-serif'
          ctx.fillText('「不吼孩子」小程序 · 每一次温柔都是给孩子最好的礼物', width / 2, height - 20)

          wx.canvasToTempFilePath({
            canvas: canvas,
            fileType: 'png',
            quality: 1,
            success: (tmpRes) => {
              wx.hideLoading()
              if (!this.data.showPoster) return
              this.setData({
                posterReady: true,
                posterTempPath: tmpRes.tempFilePath
              })
            },
            fail: () => {
              this.failPoster('海报保存失败，请重试')
            }
          })
        }

        // 加载本地小程序码图片 noyelling.jpg
        const qrImg = canvas.createImage()
        qrImg.onload = () => {
          // 白色圆角背景
          this.drawRoundRect(ctx, qrX - 10, qrY - 10, qrSize + 20, qrSize + 20, 16)
          ctx.fillStyle = '#ffffff'
          ctx.fill()
          // 绘制小程序码
          ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize)
          drawFinish()
        }
        qrImg.onerror = () => {
          // 图片加载失败，显示文字替代
          ctx.fillStyle = '#4a8c6f'
          ctx.font = 'bold 20px sans-serif'
          ctx.textAlign = 'center'
          ctx.fillText('「不吼孩子」', width / 2, qrY + 50)
          ctx.fillStyle = '#888'
          ctx.font = '16px sans-serif'
          ctx.fillText('微信搜索小程序', width / 2, qrY + 80)
          drawFinish()
        }
        qrImg.src = '/images/noyelling.jpg'
      })
  },

  failPoster(message) {
    wx.hideLoading()
    if (!this.data.showPoster) return
    this.setData({
      showPoster: false,
      posterReady: false,
      weeklyData: null,
      posterTempPath: ''
    })
    wx.showToast({ title: message || '海报生成失败，请重试', icon: 'none' })
  },

  drawRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath()
    ctx.moveTo(x + r, y)
    ctx.lineTo(x + w - r, y)
    ctx.arcTo(x + w, y, x + w, y + r, r)
    ctx.lineTo(x + w, y + h - r)
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r)
    ctx.lineTo(x + r, y + h)
    ctx.arcTo(x, y + h, x, y + h - r, r)
    ctx.lineTo(x, y + r)
    ctx.arcTo(x, y, x + r, y, r)
    ctx.closePath()
  },

  // ========== 保存到相册 ==========
  onSavePoster() {
    const path = this.data.posterTempPath
    if (!path) {
      wx.showToast({ title: '海报尚未生成', icon: 'none' })
      return
    }

    this.savePosterToAlbum(path, () => {
      wx.showToast({ title: '已保存到相册', icon: 'success' })
    })
  },

  // ========== 分享到朋友圈（保存图片+引导） ==========
  onShareToTimeline() {
    const path = this.data.posterTempPath
    if (!path) {
      wx.showToast({ title: '海报尚未生成', icon: 'none' })
      return
    }

    this.savePosterToAlbum(path, () => {
      wx.showModal({
        title: '分享到朋友圈',
        content: '海报已保存到相册，打开微信朋友圈即可选择图片分享',
        confirmText: '我知道了',
        showCancel: false
      })
    })
  },

  savePosterToAlbum(path, onSuccess) {
    wx.saveImageToPhotosAlbum({
      filePath: path,
      success: onSuccess,
      fail: (err) => {
        this.handleSavePosterFail(err)
      }
    })
  },

  handleSavePosterFail(err) {
    const message = (err && err.errMsg) || ''
    const isAuthDenied = /auth deny|auth denied|authorize|privacy/i.test(message)
    if (isAuthDenied) {
      wx.showModal({
        title: '提示',
        content: '需要授权保存图片到相册',
        success: (modalRes) => {
          if (modalRes.confirm) wx.openSetting()
        }
      })
      return
    }
    wx.showToast({ title: '保存失败，请重试', icon: 'none' })
  },

  onClosePoster() {
    this.clearPosterTimer()
    wx.hideLoading()
    this.setData({
      showPoster: false,
      posterReady: false,
      weeklyData: null,
      posterTempPath: ''
    })
  },

  onClearData() {
    wx.showModal({
      title: '确认清除',
      content: '清除所有记录后无法恢复，确定要清除吗？',
      confirmColor: '#e67e56',
      success: (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '清除中...', mask: true })
          challenge.clearAllData()
          this.loadRecords()
          challenge.flushCloudSync().then(() => {
            wx.hideLoading()
            wx.showToast({ title: '已清除', icon: 'success' })
          })
        }
      }
    })
  }
})
