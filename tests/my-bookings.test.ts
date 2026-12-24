import { expect, it } from 'vitest'
import { myBookings } from '../miniprogram/services/my-bookings'
import { localOwnerId, type StoredBooking } from '../shared/schedule'
const row: StoredBooking = {
  bookingId: 'a',
  submissionId: 'one',
  ownerId: localOwnerId,
  createdAt: 1,
  state: 'ACTIVE',
  courtId: 1,
  date: '2026-12-22',
  startSlot: 16,
  endSlotExclusive: 18,
}
const later = {
  ...row,
  bookingId: 'b',
  courtId: 2,
  date: '2026-12-23',
  startSlot: 0,
  endSlotExclusive: 3,
}
const ts = (date: string) => Date.parse(date + '+08:00')
it('仅展示本人整笔，两台合计时长，独立提交不合并', () => {
  const rows = [
    later,
    row,
    { ...row, bookingId: 'adj', submissionId: 'two', startSlot: 18, endSlotExclusive: 20 },
    { ...later, ownerId: 'other' },
    { ...row, submissionId: undefined, ownerId: undefined },
  ]
  const view = myBookings(rows, 'upcoming', ts('2026-12-22T16:00:00'))
  expect(view.groups[0].cards.map((c) => c.id)).toEqual(['one', 'two'])
  expect(view.groups[0].cards[0].total).toBe('2小时30分钟')
})
it('跨日间隔及边界', () => {
  const rows = [later, row]
  for (const [date, status] of [
    ['2026-12-22T18:00:00', '使用中'],
    ['2026-12-22T19:00:00', '待使用'],
    ['2026-12-23T10:00:00', '使用中'],
  ]) {
    const c = myBookings(rows, 'upcoming', ts(date)).groups[0].cards[0]
    expect(c.status).toBe(status)
    expect(c.canCancel).toBe(false)
    if (status === '待使用') expect(c.nextLabel).toBe('2026-12-23 10:00–11:30')
  }
  expect(myBookings(rows, 'history', ts('2026-12-23T11:30:00')).groups[0].cards[0].status).toBe(
    '已结束',
  )
  const overlap = { ...later, date: row.date, startSlot: 17, endSlotExclusive: 20 }
  expect(
    myBookings([row, overlap], 'upcoming', ts('2026-12-22T19:00:00')).groups[0].cards[0].status,
  ).toBe('使用中')
})
it('历史按预约日期降序，未来已取消也归入历史', () => {
  const rows = ['20', '24', '22'].map((d) => ({
    ...row,
    date: '2026-12-' + d,
    submissionId: d,
    state: 'CANCELLED' as const,
  }))
  expect(
    myBookings(rows, 'history', ts('2026-12-22T10:00:00')).groups.map((g) => g.date.slice(-2)),
  ).toEqual(['24', '22', '20'])
})
