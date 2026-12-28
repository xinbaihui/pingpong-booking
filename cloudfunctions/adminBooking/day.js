const count = 110
const empty = () => Array(count).fill('')
async function cells(store, date) {
  const doc = await store.get('booking_days', date)
  if (doc == null) return empty()
  if (
    !Array.isArray(doc.cells) ||
    doc.cells.length !== count ||
    doc.cells.some((id) => typeof id !== 'string')
  )
    throw Error('Invalid day')
  return [...doc.cells]
}
function project(orders, date, occupied) {
  const expected = empty()
  const result = []
  for (const order of orders) {
    if (order.state !== 'ACTIVE') return null
    for (const { date: day, courtId, startSlot, endSlotExclusive } of order.segments) {
      if (day !== date) continue
      if (
        ![courtId, startSlot, endSlotExclusive].every(Number.isInteger) ||
        courtId < 1 ||
        courtId > 5 ||
        startSlot < 0 ||
        endSlotExclusive > 22 ||
        endSlotExclusive <= startSlot
      )
        return null
      for (let slot = startSlot; slot < endSlotExclusive; slot++) {
        const index = (courtId - 1) * 22 + slot
        if (expected[index]) return null
        expected[index] = order.bookingId
      }
      result.push({
        bookingId: order.bookingId,
        courtId,
        startSlot,
        endSlotExclusive,
        state: order.state,
        displayName: order.displayNameSnapshot?.trim() || '未留称呼',
      })
    }
  }
  return expected.every((id, i) => id === occupied[i])
    ? result.sort((a, b) => a.courtId - b.courtId || a.startSlot - b.startSlot)
    : null
}
async function readDay(store, date, serverTime) {
  if (date === undefined) date = new Date(serverTime + 8 * 3600000).toISOString().slice(0, 10)
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date
  )
    throw Error('INVALID_DATE')
  for (let attempt = 0; attempt < 2; attempt++) {
    const board = await cells(store, date)
    const ids = [...new Set(board.filter(Boolean))]
    const orders = []
    for (let offset = 0; offset < ids.length; offset += 20)
      orders.push(...(await store.orders(ids.slice(offset, offset + 20))))
    const segments = project(orders, date, board)
    const after = await cells(store, date)
    if (segments && after.every((id, i) => id === board[i]))
      return { date, serverTime, openTime: '10:00', closeTime: '21:00', slotMinutes: 30, segments }
  }
  throw Error('Inconsistent occupancy')
}
module.exports = { readDay }
