const dayMs = 86400000
const offset = 8 * 3600000
export function venueDays(now: number) {
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
  return Array.from({ length: 4 }, (_, i) => {
    const date = new Date(now + offset + i * dayMs)
    const key = date.toISOString().slice(0, 10)
    return {
      date: key,
      label: i === 0 ? '今天' : weekdays[date.getUTCDay()],
      short: key.slice(5).replace('-', '/'),
    }
  })
}
export function validDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const timestamp = Date.parse(value + 'T00:00:00Z')
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().startsWith(value + 'T')
}
export const slotMs = 1800000
export function nextRefresh(now: number) {
  return slotMs - (now % slotMs)
}
export function slotTime(index: number) {
  return Math.floor(10 + index / 2) + ':' + (index % 2 ? '30' : '00')
}
export function begins(segment: { date: string; startSlot: number }) {
  return Date.parse(segment.date + 'T10:00:00+08:00') + segment.startSlot * slotMs
}
export function cutoff(segments: { date: string; startSlot: number }[]) {
  return Math.min(...segments.map(begins)) - 3600000
}
