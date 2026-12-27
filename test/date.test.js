const test = require('node:test')
const assert = require('node:assert/strict')
const date = require('../utils/date.js')

test('toDateKey 使用本地日期而非 UTC 日期', () => {
  const local = new Date(2025, 0, 1, 0, 30)
  assert.equal(date.toDateKey(local), '2025-01-01')
})

test('parseDateKey 拒绝自动进位的非法日期', () => {
  assert.equal(date.parseDateKey('2025-02-31'), null)
  assert.equal(date.parseDateKey('2025-13-01'), null)
  assert.equal(date.parseDateKey('not-a-date'), null)
})

test('diffDays / addDays 跨月和跨年正确', () => {
  assert.equal(date.diffDays('2025-01-31', '2025-02-01'), 1)
  assert.equal(date.diffDays('2024-12-31', '2025-01-01'), 1)
  assert.equal(date.addDays('2025-01-31', 1), '2025-02-01')
  assert.equal(date.addDays('2025-01-01', -1), '2024-12-31')
})

test('formatDate 正确处理今天、昨天和普通日期', () => {
  assert.equal(date.formatDate('2025-02-02', '2025-02-02'), '今天')
  assert.equal(date.formatDate('2025-02-01', '2025-02-02'), '昨天')
  assert.equal(date.formatDate('2025-01-31', '2025-02-02'), '1月31日 周五')
})
