import { courts, slotCount, type StoredBooking } from '../../shared/schedule'
import { validDate } from '../utils/venue-time'
const key = 'pp:booking:v1:all'
export const device = {
  put: (snapshot: unknown) => wx.setStorageSync(key, snapshot),
  has: () => wx.getStorageInfoSync().keys.includes(key),
  get: (): unknown => wx.getStorageSync(key),
}
function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object'
}
function valid(value: unknown): value is StoredBooking {
  if (!object(value)) return false
  const { bookingId, date, courtId, startSlot, endSlotExclusive, state } = value
  return (
    typeof bookingId === 'string' &&
    bookingId.trim().length > 0 &&
    validDate(date) &&
    typeof courtId === 'number' &&
    courts.includes(courtId) &&
    typeof startSlot === 'number' &&
    typeof endSlotExclusive === 'number' &&
    Number.isInteger(startSlot) &&
    Number.isInteger(endSlotExclusive) &&
    startSlot >= 0 &&
    endSlotExclusive <= slotCount &&
    endSlotExclusive - startSlot >= 2 &&
    (state === 'ACTIVE' || state === 'CANCELLED')
  )
}
export function readSnapshot(storage: Pick<typeof device, 'has' | 'get'> = device) {
  if (!storage.has()) return { version: 1, bookings: [] as StoredBooking[] }
  const snapshot = storage.get()
  if (!object(snapshot) || snapshot.version !== 1 || !Array.isArray(snapshot.bookings))
    throw Error('无效的日程快照')
  const ids = new Set<string>(),
    occupied = new Set<string>(),
    bookings: StoredBooking[] = []
  for (const row of snapshot.bookings) {
    if (!valid(row) || ids.has(row.bookingId)) throw Error('无效的预约记录')
    if (['submissionId', 'ownerId', 'createdAt'].some((field) => field in row)) {
      if (
        typeof row.submissionId !== 'string' ||
        !row.submissionId.trim() ||
        typeof row.ownerId !== 'string' ||
        !row.ownerId.trim() ||
        typeof row.createdAt !== 'number' ||
        !Number.isFinite(row.createdAt)
      )
        throw Error('预约组信息损坏')
    }
    ids.add(row.bookingId)
    if (row.state === 'ACTIVE')
      for (let i = row.startSlot; i < row.endSlotExclusive; i++) {
        const cell = row.date + '/' + row.courtId + '/' + i
        if (occupied.has(cell)) throw Error('时段重复')
        occupied.add(cell)
      }
    bookings.push(row)
  }
  const groups = new Map<string, StoredBooking[]>()
  for (const row of bookings) {
    if (!row.submissionId) continue
    const group = groups.get(row.submissionId) ?? []
    if (
      group.some(
        (b) =>
          b.courtId === row.courtId ||
          b.state !== row.state ||
          b.ownerId !== row.ownerId ||
          b.createdAt !== row.createdAt,
      ) ||
      group.length >= 2
    )
      throw Error('预约组不一致')
    group.push(row)
    if (group.reduce((n, b) => n + b.endSlotExclusive - b.startSlot, 0) > 8)
      throw Error('预约组超时')
    groups.set(row.submissionId, group)
  }
  return { ...snapshot, version: 1, bookings }
}

export function readBookings(storage: Pick<typeof device, 'has' | 'get'> = device) {
  return readSnapshot(storage).bookings
}
