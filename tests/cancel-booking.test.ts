import { expect, it, vi } from 'vitest'
import { cancelBooking } from '../miniprogram/services/cancel-booking'
import { submitBooking } from '../miniprogram/services/submit-booking'
import { schedule } from '../miniprogram/services/schedule'
import { readBookings } from '../miniprogram/repositories/booking-repository'
const a = { date: '2026-12-22', courtId: 1, startSlot: 16, endSlotExclusive: 18 }
const b = { ...a, date: '2026-12-23', courtId: 2, startSlot: 0, endSlotExclusive: 3 }
const deadline = Date.parse('2026-12-22T17:00:00+08:00')
function fixture() {
  let value: unknown = {
    version: 1,
    extra: '原数据',
    bookings: [
      { ...a, courtId: 3, bookingId: 'old', state: 'ACTIVE' },
      {
        ...a,
        courtId: 4,
        bookingId: 'foreign',
        submissionId: 'foreign',
        ownerId: 'other',
        createdAt: 1,
        state: 'ACTIVE',
      },
    ],
  }
  const store = {
    has: () => true,
    get: () => value,
    put: vi.fn((v: unknown) => {
      value = v
    }),
  }
  submitBooking([b, a], 'mine', false, deadline, store)
  return store
}
it('到截止整整笔取消，重订后重放不更改新占用', () => {
  const store = fixture()
  cancelBooking('mine', deadline, store)
  expect(store.get()).toMatchObject({ extra: '原数据' })
  for (const p of [a, b]) {
    const view = schedule(deadline, p.date, readBookings(store))
    expect(
      view.rows
        .slice(p.startSlot, p.endSlotExclusive)
        .every((r) => r.cells[p.courtId - 1].status === 'free'),
    ).toBe(true)
  }
  submitBooking([a, b], 'new', false, deadline, store)
  cancelBooking('mine', deadline + 1, store)
  expect(store.put).toHaveBeenCalledTimes(3)
  expect(readBookings(store).filter((r) => r.state === 'ACTIVE')).toHaveLength(4)
})
it('超时、他人、无归属及损坏拒绝，写失败可重试', () => {
  const store = fixture(),
    before = store.get()
  for (const id of ['old', 'foreign', 'missing'])
    expect(() => cancelBooking(id, deadline, store)).toThrow()
  expect(() => cancelBooking('mine', deadline + 1, store)).toThrow('截止')
  expect(() => cancelBooking('mine', deadline, { ...store, get: () => '' })).toThrow()
  store.put.mockImplementationOnce(() => {
    throw Error('写失败')
  })
  expect(() => cancelBooking('mine', deadline, store)).toThrow('写失败')
  expect(store.get()).toBe(before)
  cancelBooking('mine', deadline, store)
  expect(readBookings(store).filter((r) => r.state === 'CANCELLED')).toHaveLength(2)
})
