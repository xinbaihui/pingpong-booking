const test = require('node:test')
const assert = require('node:assert/strict')
const { readDay } = require('../cloudfunctions/adminBooking/day')
const date = '2026-12-28'
const now = Date.parse(date + 'T17:45:00+08:00')
test('empty day, invalid calendar date and database failure stay distinct', async () => {
  const store = { get: async () => null }
  assert.deepEqual((await readDay(store, undefined, now)).segments, [])
  await assert.rejects(readDay(store, '2026-02-30', now), { message: 'INVALID_DATE' })
  await assert.rejects(
    readDay(
      {
        get() {
          throw Error('offline')
        },
      },
      date,
      now,
    ),
  )
})
test('all batches, stable occupancy and response whitelist', async () => {
  const rows = new Map()
  const { seedDays, shiftDay } = await import('../admin-web/tests/day-fixtures.mjs')
  seedDays(rows, date)
  let batches = 0
  const store = {
    get: (c, id) => rows.get(c + id),
    orders: (ids) => {
      batches++
      return ids.map((id) => ({ ...rows.get('bookings' + id), owner: 'private' }))
    },
  }
  const full = await readDay(store, shiftDay(date, 2), now)
  assert.equal(full.segments.length, 55)
  assert.ok(batches > 1)
  assert.deepEqual(Object.keys(full.segments[0]).sort(), [
    'bookingId',
    'courtId',
    'displayName',
    'endSlotExclusive',
    'startSlot',
    'state',
  ])
  let reads = 0
  store.get = (c, id) => {
    if (++reads === 2) seedDays(rows, date, 'rebooked')
    return rows.get(c + id)
  }
  assert.ok((await readDay(store, date, now)).segments.some((s) => s.displayName === '王先生'))
  rows.delete('bookingsnew')
  await assert.rejects(readDay(store, date, now))
})
test('missing and revoked sessions cannot query occupancy', async () => {
  const { createAuth } = require('../cloudfunctions/adminBooking/auth')
  const handle = createAuth({
    username: 'admin',
    origin: 'https://test.invalid',
    passwordHash: '0'.repeat(32) + ':' + '0'.repeat(128),
    store: {
      get(collection) {
        assert.equal(collection, 'admin_sessions')
        return { revoked: true }
      },
    },
  })
  for (const cookie of ['', '__Host-admin_session=' + 'a'.repeat(64)]) {
    const result = await handle({ path: '/api/admin/day', method: 'GET', headers: { cookie } })
    assert.equal(result.statusCode, 401)
  }
})
