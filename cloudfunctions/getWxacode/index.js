const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

exports.main = async (event) => {
  try {
    // 生成小程序码（无数量限制）
    const result = await cloud.openapi.wxacode.getUnlimited({
      scene: event.scene || 'weekly',
      page: event.page || 'pages/index/index',
      width: 280,
      autoColor: false,
      lineColor: { r: 74, g: 140, b: 111 },
      isHyaline: false
    })

    // 将图片上传到云存储
    const uploadResult = await cloud.uploadFile({
      cloudPath: `wxacode/code_${Date.now()}.png`,
      fileContent: result.buffer
    })

    return {
      success: true,
      fileID: uploadResult.fileID
    }
  } catch (err) {
    console.error('生成小程序码失败', err)
    return {
      success: false,
      error: err.message
    }
  }
}
