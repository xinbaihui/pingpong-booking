import { localOwnerId, type Segment, type StoredBooking } from '../../shared/schedule'
import type { schedule } from './schedule'
import { myBookings, type OrderTab } from './my-bookings'
export class BookingError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message)
  }
}
async function call<T>(action: string, params: Record<string, unknown> = {}) {
  const response = await wx.cloud.callFunction({ name: 'booking', data: { action, ...params } })
  const result = response.result as unknown as {
    code: string
    message: string
    serverNow: number
    data: T
  }
  if (!result || result.code !== 'OK')
    throw new BookingError(result?.code ?? 'NETWORK', result?.message ?? '云服务读取失败，请重试')
  return result
}
type Grid = ReturnType<typeof schedule>
export async function loadDay(date: string) {
  const fetch = (requested: string) =>
    call<
      Omit<Grid, 'rows'> & {
        rows: {
          time: string
          cells: { court: number; status: 'occupied' | 'expired' | 'free' }[]
        }[]
      }
    >('getSchedule', requested ? { date: requested } : {})
  let response
  try {
    response = await fetch(date)
  } catch (e) {
    if (!(e instanceof BookingError) || e.code !== 'DATE_OUT_OF_RANGE' || !date) throw e
    response = await fetch('')
  }
  const { data, serverNow } = response
  return {
    days: data.days,
    selected: data.selected,
    serverNow,
    rows: data.rows.map((row) => ({
      ...row,
      cells: row.cells.map((cell) => ({
        ...cell,
        label: { occupied: '已预约', expired: '已过期', free: '空闲' }[cell.status],
      })),
    })),
  }
}
export async function createOrder(
  segments: Segment[],
  requestId: string,
  acknowledgeNoCancel: boolean,
  nickname: string,
) {
  await call('createBooking', {
    segments,
    requestId,
    acknowledgeNoCancel,
    useWechatNickname: true,
    nickname,
  })
}
export async function cancelOrder(bookingId: string) {
  await call('cancelBooking', { bookingId })
}
export async function loadOrders(tab: OrderTab) {
  const rows: StoredBooking[] = []
  let cursor: string | null = null,
    now = 0
  do {
    const result: {
      serverNow: number
      data: {
        bookings: { bookingId: string; status: string; segments: Segment[] }[]
        nextCursor: string | null
      }
    } = await call('listMyBookings', { tab, cursor, limit: 50 })
    now = result.serverNow
    for (const order of result.data.bookings)
      for (const part of order.segments) {
        rows.push({
          ...part,
          bookingId: order.bookingId + '/' + part.courtId,
          submissionId: order.bookingId,
          ownerId: localOwnerId,
          state: order.status === 'CANCELLED' ? 'CANCELLED' : 'ACTIVE',
        })
      }
    cursor = result.data.nextCursor
  } while (cursor)
  return myBookings(rows, tab, now)
}
