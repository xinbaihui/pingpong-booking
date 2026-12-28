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
