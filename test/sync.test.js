const test = require('node:test')
const assert = require('node:assert/strict')

function createCloudMock() {
  const docs = []
  let idSeed = 1

  return {
    docs,
    database() {
      return {
        collection() {
          return {
            where() {
              return {
                limit() {
                  return {
                    get() {
                      return Promise.resolve({ data: docs.map(doc => ({ ...doc })) })
                    }
                  }
                }
              }
            },
            doc(id) {
              return {
                update({ data }) {
                  const target = docs.find(doc => doc._id === id)
                  if (target) Object.assign(target, data)
                  return Promise.resolve({ stats: { updated: target ? 1 : 0 } })
                }
              }
            },
            add({ data }) {
              const doc = { _id: `doc-${idSeed++}`, _openid: 'mock-openid', ...data }
              docs.push(doc)
              return Promise.resolve({ _id: doc._id })
            }
          }
        }
      }
    }
  }
}

function loadChallengeWithCloud(initialRecords, cloudRecords) {
  const store = {
    challengeData: initialRecords
      ? {
          records: initialRecords,
          challengeStartDate: null,
          clearedAt: 0,
          updatedAt: 0
        }
      : undefined
  }
  const cloud = createCloudMock()
  for (const record of cloudRecords || []) {
    cloud.docs.push({
      _id: `seed-${cloud.docs.length + 1}`,
      records: [record],
      challengeStartDate: null,
      clearedAt: 0,
      updatedAt: record.timestamp
    })
  }

  global.wx = {
    getStorageSync(key) {
      return store[key]
    },
    setStorageSync(key, value) {
      store[key] = JSON.parse(JSON.stringify(value))
    },
    cloud: {
      database: () => cloud.database()
    }
  }
  global.getApp = () => ({ globalData: { cloudReady: true } })

  delete require.cache[require.resolve('../utils/challenge.js')]
  const challenge = require('../utils/challenge.js')
  return { challenge, store, cloud }
}

test('mergeData 同一天记录保留时间较新的那个', () => {
  const { challenge } = loadChallengeWithCloud()
  const local = challenge.normalizeData({
    records: [{ date: '2025-01-01', yelled: false, note: '本地新', timestamp: 200 }],
    updatedAt: 200
  })
  const cloud = challenge.normalizeData({
    records: [{ date: '2025-01-01', yelled: true, note: '云端旧', timestamp: 100 }],
    updatedAt: 100
  })
  const merged = challenge.mergeData(local, cloud)
  assert.equal(merged.records.length, 1)
  assert.equal(merged.records[0].yelled, false)
  assert.equal(merged.records[0].note, '本地新')
})

test('mergeData 保留双方不同日期的记录并重新计算统计', () => {
  const { challenge } = loadChallengeWithCloud()
  const local = challenge.normalizeData({
    records: [
      { date: '2025-01-01', yelled: false, timestamp: 100 },
      { date: '2025-01-02', yelled: false, timestamp: 200 }
    ],
    updatedAt: 200
  })
  const cloud = challenge.normalizeData({
    records: [
      { date: '2025-01-02', yelled: true, timestamp: 150 },
      { date: '2025-01-03', yelled: false, timestamp: 300 }
    ],
    updatedAt: 300
  })
  const merged = challenge.mergeData(local, cloud)
  assert.deepEqual(merged.records.map(record => record.date), ['2025-01-01', '2025-01-02', '2025-01-03'])
  assert.equal(merged.records.find(record => record.date === '2025-01-02').yelled, false)
  assert.equal(merged.totalCalmDays, 3)
  assert.equal(merged.longestStreak, 3)
  assert.equal(merged.updatedAt, 300)
})

test('mergeData 使用 clearedAt 过滤清空前的旧记录', () => {
  const { challenge } = loadChallengeWithCloud()
  const local = challenge.normalizeData({
    records: [],
    clearedAt: 500,
    updatedAt: 500
  })
  const cloud = challenge.normalizeData({
    records: [
      { date: '2025-01-01', yelled: false, timestamp: 100 },
      { date: '2025-01-02', yelled: false, timestamp: 600 }
    ],
    updatedAt: 600
  })
  const merged = challenge.mergeData(local, cloud)
  assert.deepEqual(merged.records.map(record => record.date), ['2025-01-02'])
  assert.equal(merged.clearedAt, 500)
})

test('normalizeData 不信任存储中的派生统计，始终按 records 重算', () => {
  const { challenge } = loadChallengeWithCloud()
  const normalized = challenge.normalizeData({
    records: [
      { date: '2025-01-01', yelled: false, timestamp: 1 },
      { date: '2025-01-03', yelled: false, timestamp: 2 }
    ],
    currentStreak: 99,
    longestStreak: 99,
    totalCalmDays: 99,
    challengeCompleted: true
  })
  assert.equal(normalized.longestStreak, 1)
  assert.equal(normalized.totalCalmDays, 2)
  assert.equal(normalized.challengeCompleted, false)
})

test('saveData 通过串行云端队列写入，随后 syncFromCloud 可合并云端新记录', async () => {
  const { challenge, cloud } = loadChallengeWithCloud([
    { date: '2025-01-01', yelled: false, timestamp: 100 }
  ])
  await challenge.syncFromCloud()
  await challenge.flushCloudSync()
  assert.equal(cloud.docs.length, 1)

  // 云端出现另一台设备的较新记录
  cloud.docs[0].records.push({ date: '2025-01-02', yelled: false, timestamp: 200 })
  cloud.docs[0].updatedAt = 200
  const changed = await challenge.syncFromCloud()
  assert.equal(changed, true)

  const data = challenge.loadData()
  assert.deepEqual(data.records.map(record => record.date), ['2025-01-01', '2025-01-02'])
  assert.equal(data.longestStreak, 2)
})

test('clearAllData 后同步不会把清空前的云端记录重新恢复', async () => {
  const { challenge, cloud } = loadChallengeWithCloud([
    { date: '2025-01-01', yelled: false, timestamp: 100 }
  ])
  await challenge.syncFromCloud()
  await challenge.flushCloudSync()
  assert.equal(cloud.docs[0].records.length, 1)

  challenge.clearAllData()
  await challenge.flushCloudSync()
  assert.equal(challenge.loadData().records.length, 0)

  const changed = await challenge.syncFromCloud()
  assert.equal(changed, false)
  assert.equal(challenge.loadData().records.length, 0)
})
