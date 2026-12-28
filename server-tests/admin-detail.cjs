const test = require('node:test')
const assert = require('node:assert/strict')
const { projectDetail } = require('../cloudfunctions/adminBooking/detail')
test('detail uses Beijing slot boundaries and sums booked court time', () => {
  const segments = [3, 1].map((courtId, i) => ({
    date: '2030-01-02',
    courtId,
    startSlot: 4 - i * 3,
    endSlotExclusive: 6 - i * 3,
  }))
  const row = { bookingId: 'a', createdAt: 1, state: 'ACTIVE', segments, owner: 'private' }
  for (const [time, status] of [
    ['10:00', 'UPCOMING'],
    ['10:30', 'IN_USE'],
    ['11:30', 'UPCOMING'],
    ['12:00', 'IN_USE'],
    ['13:00', 'ENDED'],
  ]) {
    const detail = projectDetail(row, Date.parse('2030-01-02T' + time + ':00+08:00'))
    assert.equal(detail.status, status)
    assert.equal(detail.durationMinutes, 120)
    assert.equal(detail.courtCount, 2)
    assert.equal(detail.segments[0].courtId, 1)
    assert.equal(detail.displayName, '未留称呼')
    assert.ok(!('owner' in detail))
  }
  assert.equal(projectDetail({ ...row, state: 'CANCELLED' }, 0).status, 'CANCELLED')
})
