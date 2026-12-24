export const localOwnerId = 'local-user'
export const courts = [1, 2, 3, 4, 5]
export const slotCount = 22
export interface Booking {
  bookingId: string
  date: string
  courtId: number
  startSlot: number
  endSlotExclusive: number
  state: 'ACTIVE' | 'CANCELLED'
}
export type Segment = Pick<Booking, 'date' | 'courtId' | 'startSlot' | 'endSlotExclusive'>
export interface StoredBooking extends Booking {
  submissionId?: string
  ownerId?: string
  createdAt?: number
}
