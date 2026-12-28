export interface Segment {
  bookingId: string
  courtId: number
  startSlot: number
  endSlotExclusive: number
  displayName: string
}
export interface Day {
  date: string
  serverTime: number
  segments: Segment[]
}
export async function fetchDay(date?: string) {
  return fetch('/api/admin/day' + (date ? '?date=' + encodeURIComponent(date) : ''), {
    credentials: 'same-origin',
    cache: 'no-store',
  })
}
