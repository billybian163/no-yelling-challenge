const challenge = require('../../utils/challenge.js')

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
      title: '我正在挑战21天不吼孩子，一起来吧！',
      path: '/pages/index/index'
    }
    if (data.posterTempPath) {
      shareObj.imageUrl = data.posterTempPath
    }
    return shareObj
  },

  // ========== 分享到朋友圈 ==========
  onShareTimeline() {
    return {
      title: '不吼孩子 · 21天温柔育儿挑战',
      query: 'from=timeline',
      imageUrl: this.data.posterTempPath || ''
    }
  },

  loadRecords() {
    const data = challenge.refreshData()
    const calmRate = challenge.getCalmRate()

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
    const data = challenge.loadData()
    const weeklyData = this.getWeeklyStats(data.records)

    if (weeklyData.totalDays === 0) {
      wx.showToast({ title: '本周暂无记录', icon: 'none' })
      return
    }

    wx.showLoading({ title: '生成中...' })
    this.setData({ showPoster: true, posterReady: false, weeklyData })

    setTimeout(() => {
      this.drawPoster(weeklyData)
    }, 300)
  },

  getWeeklyStats(records) {
    const today = new Date()
    const weekAgo = new Date(today)
    weekAgo.setDate(weekAgo.getDate() - 6)

    const weekRecords = []
    for (let i = 0; i < 7; i++) {
      const d = new Date(weekAgo)
      d.setDate(d.getDate() + i)
      const dateStr = this.formatDateStr(d)
      const record = records.find(r => r.date === dateStr)
      weekRecords.push({
        date: dateStr,
        weekday: ['日', '一', '二', '三', '四', '五', '六'][d.getDay()],
        dayNum: d.getDate(),
        hasRecord: !!record,
        yelled: record ? record.yelled : null
      })
    }

    const recorded = weekRecords.filter(r => r.hasRecord)
    const calmDays = recorded.filter(r => !r.yelled).length
    const yelledDays = recorded.filter(r => r.yelled).length
    const totalDays = recorded.length
    const calmRate = totalDays > 0 ? Math.round((calmDays / totalDays) * 100) : 0

    let encouragement = ''
    if (calmRate === 100) encouragement = '完美的一周！你是孩子最温柔的港湾'
    else if (calmRate >= 80) encouragement = '非常棒！温柔已经成为你的习惯'
    else if (calmRate >= 60) encouragement = '继续加油！每一次克制都是成长'
    else if (calmRate >= 40) encouragement = '不要气馁，改变需要时间和勇气'
    else encouragement = '新的一周，新的开始！你可以的'

    const startStr = `${weekAgo.getMonth() + 1}月${weekAgo.getDate()}日`
    const endStr = `${today.getMonth() + 1}月${today.getDate()}日`
    const dateRange = `${startStr} - ${endStr}`

    return { weekRecords, calmDays, yelledDays, totalDays, calmRate, encouragement, dateRange }
  },

  formatDateStr(date) {
    const y = date.getFullYear()
    const m = String(date.getMonth() + 1).padStart(2, '0')
    const d = String(date.getDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
  },

  drawPoster(weeklyData) {
    const query = wx.createSelectorQuery()
    query.select('#posterCanvas')
      .fields({ node: true, size: true })
      .exec((res) => {
        if (!res[0]) {
          wx.hideLoading()
          return
        }

        const canvas = res[0].node
        const ctx = canvas.getContext('2d')
        const dpr = wx.getSystemInfoSync().pixelRatio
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
        ctx.fillText('不吼孩子 · 情绪周报', width / 2, 70)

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
        ctx.fillText('温柔率', 40 + colWidth * 1.5, cardY + 65)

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
        ctx.fillText('本周记录', 50, calY)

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
        ctx.fillText('温柔率进度', 50, barY)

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
              this.setData({
                posterReady: true,
                posterTempPath: tmpRes.tempFilePath
              })
              wx.hideLoading()
            },
            fail: () => {
              this.setData({ posterReady: true })
              wx.hideLoading()
            }
          })
          this.canvas = canvas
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
    if (!path) return

    wx.saveImageToPhotosAlbum({
      filePath: path,
      success: () => {
        wx.showToast({ title: '已保存到相册', icon: 'success' })
      },
      fail: (err) => {
        if (err.errMsg.indexOf('auth deny') >= 0 || err.errMsg.indexOf('authorize') >= 0) {
          wx.showModal({
            title: '提示',
            content: '需要授权保存图片到相册',
            success: (modalRes) => {
              if (modalRes.confirm) wx.openSetting()
            }
          })
        }
      }
    })
  },

  // ========== 分享到朋友圈（保存图片+引导） ==========
  onShareToTimeline() {
    const path = this.data.posterTempPath
    if (!path) return

    wx.saveImageToPhotosAlbum({
      filePath: path,
      success: () => {
        wx.showToast({ title: '已保存到相册', icon: 'success', duration: 1500 })
        setTimeout(() => {
          wx.showModal({
            title: '分享到朋友圈',
            content: '海报已保存到相册，打开微信朋友圈即可选择图片分享',
            confirmText: '我知道了',
            showCancel: false
          })
        }, 1500)
      },
      fail: (err) => {
        if (err.errMsg.indexOf('auth deny') >= 0 || err.errMsg.indexOf('authorize') >= 0) {
          wx.showModal({
            title: '提示',
            content: '需要授权保存图片到相册',
            success: (modalRes) => {
              if (modalRes.confirm) wx.openSetting()
            }
          })
        }
      }
    })
  },

  onClosePoster() {
    this.setData({ showPoster: false, posterReady: false })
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
          wx.showToast({ title: '已清除', icon: 'success' })
        }
      }
    })
  }
})
