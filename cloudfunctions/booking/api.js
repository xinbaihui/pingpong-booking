const { createHash } = require('node:crypto')
const {
  begins,
  cutoff,
  slotTime,
  venueDays,
  validDate,
  slotMs,
  courts,
  slotCount,
} = require('./venue')
class BusinessError extends Error {
  constructor(code, message) {
    super(message)
    this.code = code
  }
}
function reject(code, message) {
  throw new BusinessError(code, message)
}
function segments(input) {
  if (!Array.isArray(input) || input.length < 1 || input.length > 2)
    reject('INVALID_ARGUMENT', '每笔限一至两张球台')
  const result = input
    .map((p) => {
      if (!p || !validDate(p.date) || !courts.includes(p.courtId))
        reject('INVALID_ARGUMENT', '日期或球台无效')
      const { date, courtId, startSlot, endSlotExclusive } = p
      if (
        !Number.isInteger(startSlot) ||
        !Number.isInteger(endSlotExclusive) ||
        startSlot < 0 ||
        endSlotExclusive > slotCount ||
        endSlotExclusive - startSlot < 2
      )
        reject('INVALID_TIME_RANGE', '每台至少连续预约1小时')
      return { date, courtId, startSlot, endSlotExclusive }
    })
    .sort((a, b) => begins(a) - begins(b) || a.courtId - b.courtId)
  if (
    new Set(result.map((p) => p.courtId)).size !== result.length ||
    result.reduce((n, p) => n + p.endSlotExclusive - p.startSlot, 0) > 8
  )
    reject('INVALID_TIME_RANGE', '每台仅一段，整笔最多4小时')
  return result
}
function end(p) {
  return begins(p) + (p.endSlotExclusive - p.startSlot) * slotMs
}
function detail(order, now) {
  const { bookingId, segments, state, lastEnd } = order
  let status = 'UPCOMING'
  if (state === 'CANCELLED') status = 'CANCELLED'
  else if (now >= lastEnd) status = 'ENDED'
  else if (segments.some((p) => begins(p) <= now && now < end(p))) status = 'IN_USE'
  const cancelDeadline = cutoff(segments)
  const lines = segments.map((p) => ({
    ...p,
    startTime: slotTime(p.startSlot),
    endTime: slotTime(p.endSlotExclusive),
    durationMinutes: (p.endSlotExclusive - p.startSlot) * 30,
  }))
  return {
    bookingId,
    status,
    segments: lines,
    durationMinutes: lines.reduce((n, p) => n + p.durationMinutes, 0),
    cancelDeadline,
    canCancel: state === 'ACTIVE' && now <= cancelDeadline,
    nextSegment: lines.find((p) => begins(p) > now) ?? null,
  }
}
function checkDay(date, now) {
  if (!venueDays(now).some((day) => day.date === date))
    reject('DATE_OUT_OF_RANGE', '日期超出可订范围')
}
async function board(store, date) {
  const record = await store.get('booking_days', date)
  if (!record) return Array(courts.length * slotCount).fill('')
  if (
    !Array.isArray(record.cells) ||
    record.cells.length !== courts.length * slotCount ||
    record.cells.some((v) => typeof v !== 'string')
  )
    throw Error('Invalid board')
  return record.cells
}
async function updateBoards(tx, order, cancelling) {
  const days = new Map()
  for (const p of order.segments) {
    if (!days.has(p.date)) days.set(p.date, await board(tx, p.date))
    const cells = days.get(p.date)
    for (let slot = p.startSlot; slot < p.endSlotExclusive; slot++) {
      const idx = (p.courtId - 1) * slotCount + slot
      if (cancelling && cells[idx] !== order.bookingId) throw Error('Inconsistent occupancy')
      if (!cancelling && cells[idx])
        reject('SLOT_CONFLICT', p.date + ' ' + p.courtId + '号台 ' + slotTime(slot) + ' 已被预约')
      cells[idx] = cancelling ? '' : order.bookingId
    }
  }
  for (const [day, cells] of days) await tx.put('booking_days', day, { cells })
}
function createApi(store, clock = Date.now) {
  return async function handle(e, owner) {
    const ok = (now, data) => ({ code: 'OK', message: '成功', serverNow: now, data })
    try {
      if (typeof owner !== 'string' || !owner) reject('UNAUTHENTICATED', '请通过微信小程序调用')
      if (!e || typeof e !== 'object') reject('INVALID_ARGUMENT', '请求无效')
      const now = clock()
      if (e.action === 'getSchedule') {
        const days = venueDays(now),
          date = e.date === undefined ? days[0].date : e.date
        checkDay(date, now)
        const cells = await board(store, date)
        const rows = Array.from({ length: slotCount }, (_, i) => ({
          time: slotTime(i),
          cells: courts.map((court) => ({
            court,
            status:
              begins({ date, startSlot: i }) <= now
                ? 'expired'
                : cells[(court - 1) * slotCount + i]
                  ? 'occupied'
                  : 'free',
          })),
        }))
        return ok(now, {
          days,
          selected: date,
          courts,
          opens: '10:00',
          closes: '21:00',
          slotMinutes: 30,
          rows,
        })
      }
      if (e.action === 'listMyBookings') {
        const tab = e.tab ?? 'upcoming',
          limit = e.limit ?? 20,
          cursor = e.cursor ?? ''
        if (
          !['upcoming', 'history'].includes(tab) ||
          !Number.isInteger(limit) ||
          limit < 1 ||
          limit > 50 ||
          typeof cursor !== 'string' ||
          (cursor && !/^\d{13}:[a-f0-9]{32}$/.test(cursor))
        )
          reject('INVALID_ARGUMENT', '列表参数无效')
        const docs = await store.list(owner, tab, now, cursor, limit + 1)
        return ok(now, {
          bookings: docs.slice(0, limit).map((d) => detail(d, now)),
          nextCursor: docs.length > limit ? docs[limit - 1].sortKey : null,
        })
      }
      if (e.action === 'createBooking') {
        if (
          typeof e.requestId !== 'string' ||
          !/^[a-zA-Z0-9_-]{1,96}$/.test(e.requestId) ||
          (e.acknowledgeNoCancel !== undefined && typeof e.acknowledgeNoCancel !== 'boolean')
        )
          reject('INVALID_ARGUMENT', '提交标识或确认参数无效')
        const parts = segments(e.segments)
        const bookingId = createHash('sha256')
          .update(JSON.stringify([owner, e.requestId]))
          .digest('hex')
          .slice(0, 32)
        return await store.transaction(async (tx) => {
          const previous = await tx.get('bookings', bookingId),
            at = clock()
          if (previous) {
            if (
              previous.owner !== owner ||
              !parts.every((p, i) => {
                const b = previous.segments[i]
                return b && Object.keys(p).every((k) => p[k] === b[k])
              }) ||
              parts.length !== previous.segments.length
            )
              reject('REQUEST_ID_MISMATCH', '同一请求内容发生变化')
            return ok(at, detail(previous, at))
          }
          for (const p of parts) {
            checkDay(p.date, at)
            if (begins(p) <= at) reject('SLOT_STARTED', '所选时段已开始')
          }
          if (at > cutoff(parts) && !e.acknowledgeNoCancel)
            reject('NO_CANCEL_CONFIRM_REQUIRED', '预约成功后整笔无法取消')
          let displayName
          let newProfile = false
          if (e.useWechatNickname === true) {
            const profile = await tx.get('booking_profiles', owner)
            displayName = profile?.displayName
            if (!displayName) {
              displayName = typeof e.nickname === 'string' ? e.nickname.trim() : ''
              if (!displayName) reject('NICKNAME_REQUIRED', '首次预订请选择微信昵称')
              if (Array.from(displayName).length > 32 || /[\u0000-\u001f\u007f]/u.test(displayName))
                reject('INVALID_NICKNAME', '请输入有效昵称，最多 32 个字符')
              newProfile = true
            }
          }
          const order = {
            ...(displayName ? { displayNameSnapshot: displayName } : {}),
            bookingId,
            owner,
            segments: parts,
            createdAt: at,
            state: 'ACTIVE',
            lastEnd: Math.max(...parts.map(end)),
            sortKey: begins(parts[0]) + ':' + bookingId,
          }
          await updateBoards(tx, order, false)
          if (newProfile) await tx.put('booking_profiles', owner, { displayName })
          await tx.put('bookings', bookingId, order)
          return ok(at, detail(order, at))
        })
      }
      if (e.action === 'cancelBooking') {
        if (typeof e.bookingId !== 'string' || !/^[a-f0-9]{32}$/.test(e.bookingId))
          reject('INVALID_ARGUMENT', '预约标识无效')
        return await store.transaction(async (tx) => {
          const order = await tx.get('bookings', e.bookingId),
            at = clock()
          if (!order || order.owner !== owner) reject('BOOKING_NOT_FOUND', '找不到该预约')
          if (order.state === 'CANCELLED') return ok(at, detail(order, at))
          if (at > cutoff(order.segments)) reject('CANCEL_DEADLINE_PASSED', '已超过取消截止时间')
          await updateBoards(tx, order, true)
          const cancelled = { ...order, state: 'CANCELLED' }
          await tx.put('bookings', order.bookingId, cancelled)
          return ok(at, detail(cancelled, at))
        })
      }
      reject('INVALID_ARGUMENT', '未知操作')
    } catch (error) {
      const known = error instanceof BusinessError
      return {
        code: known ? error.code : 'RETRYABLE_ERROR',
        message: known ? error.message : '服务暂不可用，请重试',
        data: null,
        serverNow: clock(),
      }
    }
  }
}
module.exports = { createApi, BusinessError }
