import { expect, it } from 'vitest'
import { cutoff } from '../miniprogram/utils/venue-time'
it('整笔按较早日期的球台计算取消截止', () => {
  expect(
    cutoff([
      { date: '2027-01-01', startSlot: 0 },
      { date: '2026-12-31', startSlot: 16 },
    ]),
  ).toBe(Date.parse('2026-12-31T17:00:00+08:00'))
})
