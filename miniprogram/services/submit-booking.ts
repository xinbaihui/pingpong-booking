import { localOwnerId, type Segment } from '../../shared/schedule'
import { device, readSnapshot } from '../repositories/booking-repository'
import { cutoff } from '../utils/venue-time'
import { sorted, validate } from './booking-selection'
export function submitBooking(
  parts: Segment[],
  id: string,
  acknowledged: boolean,
  now = Date.now(),
  storage = device,
) {
  const snapshot = readSnapshot(storage)
  const prior = sorted(
    snapshot.bookings.filter((b) => b.submissionId === id && b.ownerId === localOwnerId),
  )
  const segments = sorted(parts)
  if (prior.length) {
    if (
      prior.length === segments.length &&
      prior.every(
        (p, i) =>
          p.date === segments[i].date &&
          p.courtId === segments[i].courtId &&
          p.startSlot === segments[i].startSlot &&
          p.endSlotExclusive === segments[i].endSlotExclusive,
      )
    )
      return 'saved'
    throw Error('提交内容发生变化，请重新选择')
  }
  const problem = validate(segments, snapshot.bookings, now)
  if (problem) throw Error(problem)
  if (now > cutoff(parts) && !acknowledged) return 'confirm'
  const rows = segments.map((p, i) => ({
    ...p,
    bookingId: id + '/' + i,
    submissionId: id,
    ownerId: localOwnerId,
    createdAt: now,
    state: 'ACTIVE' as const,
  }))
  if (rows.some((r) => snapshot.bookings.some((b) => b.bookingId === r.bookingId)))
    throw Error('预约标识重复，请重新选择')
  storage.put({ ...snapshot, bookings: [...snapshot.bookings, ...rows] })
  return 'saved'
}
