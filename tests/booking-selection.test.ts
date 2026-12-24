import { expect, it } from 'vitest'
import { toggle, validate } from '../miniprogram/services/booking-selection'
const day = '2026-12-23'
it('保留连续区间，允许从端点缩短', () => {
  const one = toggle([], day, 1, 3)
  const two = toggle(one, day, 1, 2)
  const three = toggle(two, day, 1, 4)
  expect(() => toggle(three, day, 1, 3)).toThrow('两端')
  expect(() => toggle(two, day, 1, 0)).toThrow('连续')
  expect(() => toggle(two, '2026-12-24', 1, 4)).toThrow('连续')
  expect(toggle(two, day, 1, 2)).toEqual(one)
  expect(toggle(one, day, 1, 3)).toEqual([])
})
it('每台独立连续一小时，两台最多八格', () => {
  const four = [
    { date: day, courtId: 1, startSlot: 0, endSlotExclusive: 4 },
    { date: day, courtId: 2, startSlot: 0, endSlotExclusive: 4 },
  ]
  expect(validate(four, [], Date.parse('2026-12-22'))).toBe('')
  expect(() => toggle(four, day, 2, 4)).toThrow('4小时')
  expect(() => toggle(four, day, 3, 0)).toThrow('2张')
})
