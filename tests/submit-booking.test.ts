import { expect, it, vi } from 'vitest'
import { submitBooking } from '../miniprogram/services/submit-booking'
const now = Date.parse('2026-12-22T17:00:00+08:00')
const a = { date: '2026-12-22', courtId: 1, startSlot: 16, endSlotExclusive: 18 }
const b = { ...a, date: '2026-12-23', courtId: 2 }
function memory() {
  let value: unknown
  return {
    has: () => value !== undefined,
    get: () => value,
    put: vi.fn((next: unknown) => {
      value = next
    }),
  }
}
it('跨日整笔保存，重试返回原结果，同号异参拒绝', () => {
  const store = memory()
  expect(submitBooking([a, b], 'a', false, now, store)).toBe('saved')
  expect(submitBooking([b, a], 'a', false, now + 3600000, store)).toBe('saved')
  expect(() => submitBooking([b], 'a', true, now, store)).toThrow('变化')
  expect(store.put).toHaveBeenCalledTimes(1)
  expect(() => submitBooking([a, { ...b, courtId: 3 }], 'new', false, now, store)).toThrow(
    '已被预约',
  )
  expect(store.put).toHaveBeenCalledTimes(1)
})
it('越过截止点需确认，已开始则整笔拒绝', () => {
  const store = memory()
  expect(submitBooking([b, a], 'one', false, now + 1, store)).toBe('confirm')
  expect(store.put).not.toHaveBeenCalled()
  expect(() => submitBooking([a, b], 'one', true, now + 3600000, store)).toThrow('已过期')
  expect(submitBooking([a, b], 'one', true, now + 1, store)).toBe('saved')
})
it('写失败后可重试，相邻和不同球台可分别提交', () => {
  const store = memory()
  store.put.mockImplementationOnce(() => {
    throw Error('写失败')
  })
  expect(() => submitBooking([a], 'one', false, now, store)).toThrow('写失败')
  expect(store.has()).toBe(false)
  submitBooking([a], 'one', false, now, store)
  submitBooking([{ ...a, startSlot: 18, endSlotExclusive: 20 }], 'two', false, now, store)
  submitBooking([{ ...a, courtId: 2 }], 'three', false, now, store)
  expect(store.put).toHaveBeenCalledTimes(4)
})
