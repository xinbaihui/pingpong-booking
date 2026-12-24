import { describe, it, expect } from 'vitest'
import { schedule } from '../miniprogram/services/schedule'
import { readBookings } from '../miniprogram/repositories/booking-repository'
const now = Date.parse('2026-12-22T18:10:00+08:00')
const booking = {
  bookingId: 'one',
  date: '2026-12-22',
  courtId: 1,
  startSlot: 17,
  endSlotExclusive: 19,
  state: 'ACTIVE' as const,
}
const parse = (bookings: unknown[]) =>
  readBookings({ has: () => true, get: () => ({ version: 1, bookings }) })
describe('本地只读日程', () => {
  it('半开区间与球台隔离', () => {
    const { rows } = schedule(now, '', parse([booking]))
    expect(rows).toHaveLength(22)
    expect(rows.every((r) => r.cells.length === 5)).toBe(true)
    expect(rows.slice(16, 20).map((r) => r.cells[0].status)).toEqual([
      'expired',
      'occupied',
      'occupied',
      'free',
    ])
    expect(rows[17].cells[1].status).toBe('free')
  })
  it('取消不占用；同时段不同日期不占用', () => {
    expect(
      schedule(now, '', parse([{ ...booking, state: 'CANCELLED' }])).rows[17].cells[0].status,
    ).toBe('free')
    expect(schedule(now, '2026-12-23', [booking]).rows[17].cells[0].status).toBe('free')
  })
  it('区分不存在和损坏', () => {
    expect(
      readBookings({
        has: () => false,
        get: () => {
          throw Error()
        },
      }),
    ).toEqual([])
    for (const invalid of ['', null, { version: 2, bookings: [] }]) {
      expect(() => readBookings({ has: () => true, get: () => invalid })).toThrow()
    }
    expect(() =>
      readBookings({
        has: () => true,
        get: () => {
          throw new Error('读取失败')
        },
      }),
    ).toThrow()
    expect(() => parse([booking, booking])).toThrow()
    expect(() => parse([booking, { ...booking, bookingId: 'two' }])).toThrow()
    expect(
      parse([booking, { ...booking, bookingId: 'two', startSlot: 19, endSlotExclusive: 21 }]),
    ).toHaveLength(2)
  })
  it('开门、闭馆和跨年', () => {
    expect(schedule(Date.parse('2026-12-22T10:00:00+08:00'), '', []).rows[0].cells[0].status).toBe(
      'expired',
    )
    expect(
      schedule(Date.parse('2026-12-22T21:00:00+08:00'), '', []).rows.every((r) =>
        r.cells.every((c) => c.status === 'expired'),
      ),
    ).toBe(true)
    const view = schedule(Date.parse('2026-12-31T16:00:00Z'), '2026-12-31', [])
    expect(view.selected).toBe('2027-01-01')
    expect(view.days[3].date).toBe('2027-01-04')
  })
})
