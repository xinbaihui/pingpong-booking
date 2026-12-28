const { test } = require('node:test')
const assert = require('node:assert/strict')
const { cancelBooking } = require('../cloudfunctions/adminBooking/cancel')
const { seedDays } = require('../admin-web/tests/day-fixtures.mjs')
const day = '2030-01-02'
const start = Date.parse(day + 'T12:00:00+08:00')
function fixture() {
  let rows = new Map()
  seedDays(rows, day)
  rows.set('admin_sessionssession', { expiresAt: start + 86400000 })
  const store = {
    transaction: async (fn) => {
      const draft = structuredClone(rows)
      const result = await fn({
        get: (c, k) => draft.get(c + k),
        put: (c, k, data) => draft.set(c + k, data),
      })
      rows = draft
      return result
    },
  }
  return {
    get rows() {
      return rows
    },
    run: (at) => cancelBooking(store, 'legacy', 'session', () => at),
  }
}
test('exact start denied; cross-day cancellation one millisecond before, replay after rebooking', async () => {
  const f = fixture()
  await assert.rejects(f.run(start), { message: 'STARTED' })
  const detail = await f.run(start - 1)
  assert.equal(detail.status, 'CANCELLED')
  for (const d of [day, '2030-01-03'])
    assert.ok(!f.rows.get('booking_days' + d).cells.includes('legacy'))
  f.rows.get('booking_days' + day).cells[92] = 'replacement'
  await f.run(start)
  assert.equal(f.rows.get('booking_days' + day).cells[92], 'replacement')
})
test('inconsistent second day or expired session preserves first day and order', async () => {
  const f = fixture()
  f.rows.get('booking_days2030-01-03').cells[92] = 'other'
  await assert.rejects(f.run(start - 1))
  assert.equal(f.rows.get('booking_days' + day).cells[92], 'legacy')
  assert.equal(f.rows.get('bookingslegacy').state, 'ACTIVE')
  await assert.rejects(f.run(start + 86400000), { message: 'EXPIRED' })
})
