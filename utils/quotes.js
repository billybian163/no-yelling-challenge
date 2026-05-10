const quotes = [
  { text: "温柔的力量，胜过一切怒吼。", author: "育儿智慧" },
  { text: "每一次忍住不吼，都是给孩子最好的礼物。", author: "家庭教育" },
  { text: "孩子不需要完美的父母，只需要愿意成长的父母。", author: "心理学" },
  { text: "深呼吸，你的平静就是孩子最大的安全感。", author: "正念育儿" },
  { text: "吼叫是短暂的发泄，温柔是长久的力量。", author: "教育心理" },
  { text: "当你想要吼的时候，试着蹲下来，看看孩子的眼睛。", author: "亲子沟通" },
  { text: "不是孩子需要改变，是我们需要学会更好的表达。", author: "育儿反思" },
  { text: "21天，足以让温柔成为习惯。", author: "习惯养成" },
  { text: "你的情绪稳定，就是孩子最好的起跑线。", author: "家庭教育" },
  { text: "每一天的坚持，都在编织更温暖的亲子关系。", author: "正念育儿" },
  { text: "孩子记住的不是你说了什么，而是你让他们感受到了什么。", author: "心理学" },
  { text: "管住嘴，迈开腿——管住吼叫，迈向温柔。", author: "育儿幽默" },
  { text: "今天的温柔，是明天亲密关系的种子。", author: "亲子关系" },
  { text: "吼完之后的愧疚说明你是个好父母，而控制住不吼说明你正在变得更好。", author: "成长日记" },
  { text: "孩子的行为是一面镜子，反映的是他们的需要，不是你的失败。", author: "教育心理" }
]

// 打卡成功后（没有吼）的专属鼓励名言
const calmCheckInQuotes = [
  { text: "你今天选择了温柔，孩子会记得这份安全感一辈子。", author: "亲子心理" },
  { text: "每一天的克制，都是在为孩子的内心种下一颗温暖的种子。", author: "正念育儿" },
  { text: "你正在用行动告诉孩子：爱，不需要大声说。", author: "家庭教育" },
  { text: "情绪管理不是压抑自己，而是选择一种更有力量的表达方式。", author: "心理学" },
  { text: "今天的你，是孩子未来处理情绪的榜样。", author: "成长教育" },
  { text: "平静的力量，正在悄悄改变你们之间的关系。", author: "亲子关系" },
  { text: "能在愤怒时选择停下来，这本身就是了不起的能力。", author: "情绪管理" },
  { text: "你的温柔，正在帮孩子建立一生的安全感。", author: "发展心理" },
  { text: "今天又是温柔的一天，你值得为自己骄傲。", author: "自我肯定" },
  { text: "坚持本身就是一种力量，你做到了！", author: "习惯养成" },
  { text: "温柔不是软弱，而是内心强大的表现。", author: "育儿哲学" },
  { text: "你选择不吼，孩子学会的是：冲突可以温柔地解决。", author: "沟通艺术" },
  { text: "每个不吼的日子，都在为亲子关系存入一笔爱的存款。", author: "情感银行" },
  { text: "你的改变，孩子看在眼里，暖在心里。", author: "亲子观察" },
  { text: "一天一天，温柔正在成为你的本能反应。", author: "行为科学" },
  { text: "控制情绪的你，比完美的你更值得孩子学习。", author: "家庭教育" },
  { text: "今天的温柔，是你送给自己和孩子最好的礼物。", author: "正念生活" },
  { text: "不是每天都容易，但你每天都在坚持，这很了不起。", author: "自我激励" },
  { text: "孩子未来回忆起童年，会感谢今天的你。", author: "长远教育" },
  { text: "你正在打破代际传递，用温柔重新书写家庭故事。", author: "家庭治疗" },
  { text: "第一天的温柔和第一百天的温柔一样珍贵。", author: "育儿坚持" }
]

// 打卡后（吼了）的专属安慰名言
const yelledCheckInQuotes = [
  { text: "承认错误的父母，是孩子学习担当的最好榜样。", author: "成长教育" },
  { text: "跌倒不可怕，可怕的是假装没有跌倒。你选择了诚实。", author: "自我觉察" },
  { text: "每一次反思，都是下一次做得更好的起点。", author: "心理成长" },
  { text: "给自己一个拥抱吧，育儿路上没有人是完美的。", author: "自我关怀" },
  { text: "今天的失误不会定义你，明天的选择才会。", author: "成长思维" },
  { text: "觉察到自己吼了，说明你的意识已经在觉醒。", author: "正念修行" },
  { text: "与其自责，不如想想下次遇到同样情况可以怎么做。", author: "行动计划" },
  { text: "你愿意面对自己的不完美，这份勇气本身就是爱。", author: "自我接纳" },
  { text: "摔倒了就拍拍土站起来，明天你会做得更好。", author: "乐观育儿" },
  { text: "改变是一个过程，不是一个开关。对自己多一点耐心。", author: "心理学" },
  { text: "真正的失败，是放弃改变。而你还在这里。", author: "坚持的力量" },
  { text: "今天记录下这一刻，就是为未来的进步埋下伏笔。", author: "记录的意义" },
  { text: "吼了之后，试着跟孩子道歉吧——道歉也是一种教育。", author: "亲子沟通" },
  { text: "不完美的父母加上愿意改变的心，等于足够好的父母。", author: "家庭教育" },
  { text: "情绪像天气，有风有雨很正常，关键是你愿意等待晴天。", author: "情绪比喻" }
]

function getDailyQuote() {
  const today = new Date()
  const dayOfYear = Math.floor(
    (today.getTime() - new Date(today.getFullYear(), 0, 0).getTime()) / 86400000
  )
  return quotes[dayOfYear % quotes.length]
}

function getEncouragementMessage(streak, yelled) {
  if (yelled) {
    const messages = [
      "没关系，每个人都有情绪的时候。重要的是你愿意记录和反思。",
      "承认自己吼了，这本身就是进步的开始。明天又是新的一天！",
      "别太自责，你已经在努力了。深呼吸，从现在开始重新出发。",
      "今天虽然吼了，但你选择了面对。这份勇气值得肯定。"
    ]
    return messages[Math.floor(Math.random() * messages.length)]
  }

  if (streak === 0) {
    return "新的开始！今天记录下你和孩子相处的温馨时刻吧。"
  }
  if (streak < 3) {
    return "太棒了！已经连续 " + streak + " 天没有吼孩子了，继续保持！"
  }
  if (streak < 7) {
    return "连续 " + streak + " 天！你正在养成好习惯，孩子一定感受到了变化。"
  }
  if (streak < 14) {
    return streak + " 天了！你已经过了最难的阶段，温柔正在成为你的习惯。"
  }
  if (streak < 21) {
    return streak + " 天！胜利在望！只差 " + (21 - streak) + " 天就完成21天挑战了！"
  }
  return "恭喜！" + streak + " 天不吼孩子！你已经成功养成了温柔育儿的好习惯！"
}

// 打卡后获取一条专属鼓励名言
function getCheckInQuote(yelled) {
  const pool = yelled ? yelledCheckInQuotes : calmCheckInQuotes
  // 基于当天日期 + 随机因子，确保同一天多次调用返回同一条
  const today = new Date()
  const seed = today.getFullYear() * 10000 + (today.getMonth() + 1) * 100 + today.getDate()
  const index = seed % pool.length
  return pool[index]
}

module.exports = {
  getDailyQuote,
  getEncouragementMessage,
  getCheckInQuote
}