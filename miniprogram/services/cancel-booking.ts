import { localOwnerId } from '../../shared/schedule'
import { device, readSnapshot } from '../repositories/booking-repository'
import { cutoff } from '../utils/venue-time'
export function cancelBooking(id: string, now = Date.now(), storage = device) {
  const snapshot = readSnapshot(storage)
  const owned = snapshot.bookings.filter(
    (row) => row.ownerId === localOwnerId && row.submissionId === id,
  )
  if (!id || !owned.length) throw Error('找不到可操作的预约')
  if (owned[0].state === 'CANCELLED') return
  if (now > cutoff(owned)) throw Error('已超过整笔预约的取消截止时间')
  const target = new Set(owned)
  storage.put({
    ...snapshot,
    bookings: snapshot.bookings.map((row) =>
      target.has(row) ? { ...row, state: 'CANCELLED' } : row,
    ),
  })
}
