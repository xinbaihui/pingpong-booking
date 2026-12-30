import { expect, test } from 'vitest'
import { beijingDate, shiftDay, timelinePosition, time } from '../src/services/day-clock'
import { cancellationReason, labels, type BookingDetail } from '../src/services/booking-detail'

test('按北京时间跨年', () => {
  const midnight = Date.parse('2030-12-31T16:00:00Z')
  expect(beijingDate(midnight - 1)).toBe('2030-12-31')
  expect(beijingDate(midnight)).toBe('2031-01-01')
})
test('闰日可以前后翻日', () => {
  expect(shiftDay('2028-03-01', -1)).toBe('2028-02-29')
  expect(shiftDay('2028-02-29', 1)).toBe('2028-03-01')
})
const date = '2030-01-02'
const at = (hour: string) => Date.parse(date + 'T' + hour + ':00+08:00')
test.each([
  ['09:59', null],
  ['10:00', 0],
  ['15:30', 50],
  ['21:00', null],
] as const)('营业时间线 %s', (hour, expected) => {
  expect(timelinePosition(date, at(hour))).toBe(expected)
})
test('非今天隐藏时间线', () => expect(timelinePosition('2030-01-03', at('12:00'))).toBeNull())
test('分钟补零', () => expect(time(605)).toBe('10:05'))
const detail: BookingDetail = {
  bookingId: 'one',
  displayName: '小林',
  createdAt: at('10:00'),
  firstStart: at('18:00'),
  status: 'UPCOMING',
  segments: [],
  durationMinutes: 120,
  courtCount: 2,
}
test('开场前一毫秒可取消，开场瞬间禁用', () => {
  expect(cancellationReason(detail, detail.firstStart - 1, false, false)).toBe('')
  expect(cancellationReason(detail, detail.firstStart, false, false)).toMatch(/已开始/)
})
test('两段之间仍待使用，整单已无法取消', () => {
  expect(labels[detail.status]).toBe('待使用')
  expect(cancellationReason(detail, at('19:15'), false, false)).toMatch(/已开始/)
})
test('服务器判定已开始优先于本地时钟', () =>
  expect(cancellationReason(detail, at('17:59'), true, false)).toMatch(/已开始/))
test('已取消及提交中不能重复取消', () => {
  expect(cancellationReason({ ...detail, status: 'CANCELLED' }, at('17:00'), false, false)).toMatch(
    /已取消/,
  )
  expect(cancellationReason(detail, at('17:00'), false, true)).toMatch(/正在取消/)
})
