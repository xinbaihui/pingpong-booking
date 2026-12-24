import { expect, it, vi } from 'vitest'
import { submitBooking } from '../miniprogram/services/submit-booking'
const part = { courtId: 2, date: '2026-12-23', startSlot: 0, endSlotExclusive: 2 }
const now = Date.parse('2026-12-22T10:00:00+08:00')
const old = { ...part, bookingId: 'new', state: 'CANCELLED', endSlotExclusive: 12, note: '原备注' }
it('追加保留旧长区间与扩展字段，旧 ID 与整笔 ID 独立', () => {
  const store = {
    has: () => true,
    get: () => ({ version: 1, bookings: [old], note: '旧数据' }),
    put: vi.fn(),
  }
  submitBooking([part], 'new', false, now, store)
  expect(store.put.mock.calls[0][0].note).toBe('旧数据')
  expect(store.put.mock.calls[0][0].bookings[0]).toEqual(old)
})
it('未知版本及残缺新组拒写', () => {
  for (const value of [
    { version: 3, bookings: [] },
    { version: 1, bookings: [{ ...old, submissionId: 'partial' }] },
  ]) {
    const store = { has: () => true, get: () => value, put: vi.fn() }
    expect(() => submitBooking([part], 'new', false, now, store)).toThrow()
    expect(store.put).not.toHaveBeenCalled()
  }
})
