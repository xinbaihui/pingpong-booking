import { courts, slotCount, type Booking, type Segment } from '../../shared/schedule'
import { begins, slotTime, venueDays } from '../utils/venue-time'
export function count(parts: Segment[]) {
  return parts.reduce((n, p) => n + p.endSlotExclusive - p.startSlot, 0)
}
export function sorted(parts: Segment[]) {
  return [...parts].sort((a, b) => a.date.localeCompare(b.date) || a.courtId - b.courtId)
}
export function toggle(parts: Segment[], date: string, courtId: number, slot: number) {
  const previous = parts.find((p) => p.courtId === courtId)
  const rest = parts.filter((p) => p !== previous)
  let startSlot = slot,
    endSlotExclusive = slot + 1
  if (previous) {
    startSlot = previous.startSlot
    endSlotExclusive = previous.endSlotExclusive
    if (previous.date !== date || slot < startSlot - 1 || slot > endSlotExclusive)
      throw Error('同一张球台请选择连续时段')
    if (slot === startSlot - 1) startSlot--
    else if (slot === endSlotExclusive) endSlotExclusive++
    else if (slot === startSlot) startSlot++
    else if (slot === endSlotExclusive - 1) endSlotExclusive--
    else throw Error('请从两端缩短时段')
  } else if (parts.length >= 2) throw Error('每次最多选择2张球台')
  if (startSlot !== endSlotExclusive) rest.push({ date, courtId, startSlot, endSlotExclusive })
  if (count(rest) > 8) throw Error('每次最多预约4小时')
  return sorted(rest)
}
export function validate(parts: Segment[], bookings: Booking[], now: number): string {
  if (!parts.length) return '请选择时段'
  if (parts.length > 2 || new Set(parts.map((p) => p.courtId)).size !== parts.length)
    return '每张球台限一段，最多2张'
  if (count(parts) > 8) return '每次最多预约4小时'
  const days = venueDays(now)
  for (const p of parts) {
    const label = p.date + ' ' + p.courtId + '号台 ' + slotTime(p.startSlot)
    if (
      !courts.includes(p.courtId) ||
      !Number.isInteger(p.startSlot) ||
      !Number.isInteger(p.endSlotExclusive) ||
      p.startSlot < 0 ||
      p.endSlotExclusive > slotCount ||
      p.endSlotExclusive <= p.startSlot
    )
      return '无效时段'
    if (!days.some((d) => d.date === p.date) || begins(p) <= now) return label + ' 已过期'
    const occupied = bookings.find(
      (b) =>
        b.state === 'ACTIVE' &&
        b.date === p.date &&
        b.courtId === p.courtId &&
        p.startSlot < b.endSlotExclusive &&
        b.startSlot < p.endSlotExclusive,
    )
    if (occupied)
      return (
        p.date +
        ' ' +
        p.courtId +
        '号台 ' +
        slotTime(Math.max(p.startSlot, occupied.startSlot)) +
        ' 已被预约，请重新选择'
      )
  }
  const short = parts.find((p) => p.endSlotExclusive - p.startSlot < 2)
  return short ? short.courtId + '号台至少预约1小时' : ''
}
