const test = require('node:test')
const assert = require('node:assert/strict')

function createFakeClock() {
  let now = 0
  let nextId = 1
  const tasks = new Map()
  const originalSetTimeout = global.setTimeout
  const originalClearTimeout = global.clearTimeout

  global.setTimeout = (fn, delay) => {
    const id = nextId++
    tasks.set(id, { fn, at: now + delay })
    return id
  }
  global.clearTimeout = id => {
    tasks.delete(id)
  }

  return {
    advance(ms) {
      const target = now + ms
      while (true) {
        let next = null
        for (const [id, task] of tasks) {
          if (task.at <= target && (!next || task.at < next.task.at)) {
            next = { id, task }
          }
        }
        if (!next) break
        tasks.delete(next.id)
        now = next.task.at
        next.task.fn()
      }
      now = target
    },
    restore() {
      global.setTimeout = originalSetTimeout
      global.clearTimeout = originalClearTimeout
    },
    pendingCount() {
      return tasks.size
    }
  }
}

function loadBreathePage(t) {
  let pageConfig = null
  const switchTabCalls = []
  global.Page = config => {
    pageConfig = config
  }
  global.wx = {
    vibrateShort() {},
    switchTab(options) {
      switchTabCalls.push(options)
    }
  }
  delete require.cache[require.resolve('../pages/breathe/breathe.js')]
  require('../pages/breathe/breathe.js')

  const page = {
    ...pageConfig,
    data: JSON.parse(JSON.stringify(pageConfig.data)),
    setData(patch) {
      Object.assign(this.data, patch)
    }
  }
  t.after(() => {
    delete global.Page
    delete global.wx
  })
  return { page, switchTabCalls }
}

test('呼吸页完整运行 3 轮后进入完成状态', t => {
  const clock = createFakeClock()
  t.after(() => clock.restore())
  const { page } = loadBreathePage(t)
  page.onLoad()
  page.onStartBreathing()
  assert.equal(page.data.phase, 'inhale')
  assert.equal(page.data.isRunning, true)

  clock.advance(4000)
  assert.equal(page.data.phase, 'hold')
  clock.advance(7000)
  assert.equal(page.data.phase, 'exhale')
  clock.advance(8000)
  assert.equal(page.data.roundCount, 1)
  assert.equal(page.data.phase, 'inhale')

  clock.advance(2 * 19000)
  assert.equal(page.data.phase, 'done')
  assert.equal(page.data.isRunning, false)
  assert.equal(page.data.showTips, true)
  assert.equal(page.data.roundCount, 3)
  assert.equal(clock.pendingCount(), 0)
})

test('停止和切到后台都会清理定时器，不会在后台继续运行', t => {
  const clock = createFakeClock()
  t.after(() => clock.restore())
  const { page } = loadBreathePage(t)
  page.onStartBreathing()
  assert.equal(clock.pendingCount(), 1)

  page.onHide()
  assert.equal(page.data.isRunning, false)
  assert.equal(page.data.phase, 'idle')
  assert.equal(clock.pendingCount(), 0)
  clock.advance(60000)
  assert.equal(page.data.phase, 'idle')
})

test('呼吸完成后可以跳转去打卡', t => {
  const { page, switchTabCalls } = loadBreathePage(t)
  page.onGoCheckIn()
  assert.deepEqual(switchTabCalls, [{ url: '/pages/index/index' }])
})
