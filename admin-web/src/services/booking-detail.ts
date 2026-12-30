export interface BookingDetail {
  bookingId: string
  displayName: string
  firstStart: number
  createdAt: number
  status: 'UPCOMING' | 'IN_USE' | 'ENDED' | 'CANCELLED'
  segments: { date: string; courtId: number; startSlot: number; endSlotExclusive: number }[]
  durationMinutes: number
  courtCount: number
}

export const labels = { UPCOMING: '待使用', IN_USE: '使用中', ENDED: '已结束', CANCELLED: '已取消' }

export function cancellationReason(
  detail: BookingDetail | null,
  clock: number,
  started: boolean,
  busy: boolean,
) {
  if (detail?.status === 'CANCELLED') return '预约已取消。'
  if (busy) return '正在取消，请稍候。'
  if (detail && (started || clock >= detail.firstStart)) return '最早一段已开始，无法取消。'
  return ''
}
