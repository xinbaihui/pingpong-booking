const { projectDetail } = require('./detail')
async function cancelBooking(store, id, sessionKey, clock) {
  return store.transaction(async (tx) => {
    const session = await tx.get('admin_sessions', sessionKey)
    if (!session || session.revoked) throw Error('UNAUTHENTICATED')
    const order = await tx.get('bookings', id)
    const now = clock()
    if (now >= session.expiresAt) throw Error('EXPIRED')
    if (!order) throw Error('NOT_FOUND')
    const detail = projectDetail(order, now)
    if (order.state === 'CANCELLED') return detail
    if (order.state !== 'ACTIVE' || order.bookingId !== id || !Number.isFinite(detail.firstStart))
      throw Error('Invalid order')
    if (now >= detail.firstStart) throw Error('STARTED')
    const boards = new Map()
    for (const s of detail.segments) {
      if (!boards.has(s.date)) {
        const board = await tx.get('booking_days', s.date)
        if (board?.cells?.length !== 110) throw Error('Invalid board')
        boards.set(s.date, [...board.cells])
      }
      const cells = boards.get(s.date)
      if (
        ![s.courtId, s.startSlot, s.endSlotExclusive].every(Number.isInteger) ||
        s.courtId < 1 ||
        s.courtId > 5 ||
        s.startSlot < 0 ||
        s.endSlotExclusive > 22 ||
        s.startSlot >= s.endSlotExclusive
      )
        throw Error('Invalid segment')
      for (let slot = s.startSlot; slot < s.endSlotExclusive; slot++) {
        const index = (s.courtId - 1) * 22 + slot
        if (cells[index] !== id) throw Error('Inconsistent occupancy')
        cells[index] = ''
      }
    }
    const at = clock()
    if (at >= session.expiresAt) throw Error('EXPIRED')
    if (at >= detail.firstStart) throw Error('STARTED')
    for (const [date, cells] of boards) await tx.put('booking_days', date, { cells })
    const cancelled = { ...order, state: 'CANCELLED' }
    delete cancelled._id
    await tx.put('bookings', id, cancelled)
    return projectDetail(cancelled, at)
  })
}
module.exports = { cancelBooking }
