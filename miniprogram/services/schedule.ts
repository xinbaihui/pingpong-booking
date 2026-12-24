import { courts, slotCount, type Booking } from '../../shared/schedule'
import { slotMs, venueDays } from '../utils/venue-time'
export function schedule(now: number, requested: string, bookings: Booking[]) {
  const days = venueDays(now)
  const selected = days.some((day) => day.date === requested) ? requested : days[0].date
  const opens = Date.parse(selected + 'T10:00:00+08:00')
  const active = bookings.filter((b) => b.date === selected && b.state === 'ACTIVE')
  const rows = Array.from({ length: slotCount }, (_, i) => ({
    time: 10 + Math.floor(i / 2) + ':' + (i % 2 ? '30' : '00'),
    cells: courts.map((court) => {
      const occupied = active.some(
        (b) => b.courtId === court && b.startSlot <= i && i < b.endSlotExclusive,
      )
      const status = opens + i * slotMs <= now ? 'expired' : occupied ? 'occupied' : 'free'
      return {
        court,
        status,
        label: { expired: '已过期', occupied: '已预约', free: '空闲' }[status],
      }
    }),
  }))
  return { days, selected, rows }
}
