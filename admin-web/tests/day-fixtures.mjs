export function shiftDay(date, days) {
  return new Date(Date.parse(date) + days * 86400000).toISOString().slice(0, 10)
}

export function seedDays(rows, today, variant = 'original') {
  function order(id, name, parts) {
    const segments = parts.map(([date, courtId, startSlot, endSlotExclusive]) => {
      const key = 'booking_days' + date
      const board = rows.get(key) ?? { cells: Array(110).fill('') }
      board.cells.fill(id, (courtId - 1) * 22 + startSlot, (courtId - 1) * 22 + endSlotExclusive)
      rows.set(key, board)
      return { date, courtId, startSlot, endSlotExclusive }
    })
    rows.set('bookings' + id, {
      bookingId: id,
      state: 'ACTIVE',
      createdAt: Date.parse(today + 'T09:24:00+08:00'),
      displayNameSnapshot: name,
      segments,
    })
  }
  for (const key of rows.keys()) if (key.startsWith('booking')) rows.delete(key)
  if (variant !== 'cancelled') {
    const replaced = variant === 'rebooked'
    order(replaced ? 'new' : 'zhou', replaced ? '王先生' : '周女士', [[today, 2, 0, 2]])
  }
  if (variant === 'cancelled')
    rows.set('bookingszhou', {
      bookingId: 'zhou',
      state: 'CANCELLED',
      displayNameSnapshot: '周女士',
      createdAt: Date.parse(today + 'T09:24:00+08:00'),
      segments: [{ date: today, courtId: 2, startSlot: 0, endSlotExclusive: 2 }],
    })
  order('double', '陈先生', [
    [today, 1, 16, 18],
    [today, 3, 19, 21],
  ])
  order('lin', '小林', [[today, 4, 17, 19]])
  order('lin2', '小林', [[today, 4, 19, 22]])
  order('legacy', null, [
    [today, 5, 4, 6],
    [shiftDay(today, 1), 5, 4, 6],
  ])
  if (variant === 'nextUpdated') order('visitor', '新球友', [[shiftDay(today, 1), 1, 2, 4]])
  for (let court = 1; court <= 5; court++) {
    for (let slot = 0; slot < 22; slot += 2)
      order('full-' + court + '-' + slot, '球友', [[shiftDay(today, 2), court, slot, slot + 2]])
  }
}
