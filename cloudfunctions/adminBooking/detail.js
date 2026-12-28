function projectDetail(order, now) {
  const segments = order.segments
    .map(({ date, courtId, startSlot, endSlotExclusive }) => ({
      date,
      courtId,
      startSlot,
      endSlotExclusive,
    }))
    .sort(
      (a, b) => a.date.localeCompare(b.date) || a.startSlot - b.startSlot || a.courtId - b.courtId,
    )
  const ranges = segments.map((s) => {
    const open = Date.parse(s.date + 'T10:00:00+08:00')
    return { start: open + s.startSlot * 1800000, end: open + s.endSlotExclusive * 1800000 }
  })
  let status = 'UPCOMING'
  if (order.state === 'CANCELLED') status = 'CANCELLED'
  else if (ranges.every((r) => now >= r.end)) status = 'ENDED'
  else if (ranges.some((r) => now >= r.start && now < r.end)) status = 'IN_USE'
  return {
    firstStart: Math.min(...ranges.map(r=>r.start)),
    bookingId: order.bookingId,
    displayName: order.displayNameSnapshot?.trim() || '未留称呼',
    createdAt: order.createdAt,
    segments,
    status,
    courtCount: new Set(segments.map((s) => s.courtId)).size,
    durationMinutes: segments.reduce((n, s) => n + (s.endSlotExclusive - s.startSlot) * 30, 0),
  }
}
module.exports = { projectDetail }
