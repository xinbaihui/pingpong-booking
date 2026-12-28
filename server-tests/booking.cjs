const { test } = require('node:test')
const assert = require('node:assert/strict')
const { createApi } = require('../cloudfunctions/booking/api')
const { cloudStore } = require('../cloudfunctions/booking/store')

const initial = Date.parse('2026-12-22T17:00:00+08:00')
const first = { date: '2026-12-22', courtId: 1, startSlot: 16, endSlotExclusive: 18 }
const second = { date: '2026-12-23', courtId: 2, startSlot: 0, endSlotExclusive: 3 }
const create = (requestId, segments = [first, second]) => ({
  action: 'createBooking',
  requestId,
  segments,
})
// Emulate the SDK document and transaction surface, including commit conflicts.
function fixture() {
  let docs = new Map(),
    revision = 0,
    failWrites = false,
    now = initial
  function documents(map) {
    return {
      collection(collection) {
        return {
          doc(id) {
            const key = collection + '/' + id
            return {
              async get() {
                return { data: structuredClone(map.get(key) ?? null) }
              },
              async set({ data }) {
                if (failWrites && collection === 'bookings') throw Error('write failed')
                map.set(key, structuredClone(data))
              },
            }
          },
        }
      },
    }
  }
  const db = {
    collection(name) {
      return documents(docs).collection(name)
    },
    async startTransaction() {
      const snapshot = structuredClone(docs),
        base = revision
      return {
        ...documents(snapshot),
        async commit() {
          if (base !== revision) throw Error('write conflict')
          docs = snapshot
          revision++
        },
        async rollback() {},
      }
    },
  }
  const storage = cloudStore(db)
  storage.list = async (owner, tab, at, cursor, limit) =>
    Array.from(docs.values())
      .filter(
        (d) =>
          d.owner === owner &&
          (d.state === 'ACTIVE' && d.lastEnd > at) === (tab === 'upcoming') &&
          (!cursor || (tab === 'upcoming' ? d.sortKey > cursor : d.sortKey < cursor)),
      )
      .sort((a, b) => (tab === 'upcoming' ? 1 : -1) * a.sortKey.localeCompare(b.sortKey))
      .slice(0, limit)
  return {
    call: createApi(storage, () => now),
    read: storage.get,
    time(t) {
      now = t
    },
    fail(v) {
      failWrites = v
    },
  }
}
test('竞争同一格：整笔成功或整笔失败，两个用户看到相同公开日程', async () => {
  const f = fixture()
  const results = await Promise.all(
    ['A', 'B'].map((owner) =>
      f.call(create('one', [first, { ...second, courtId: owner === 'A' ? 2 : 3 }]), owner),
    ),
  )
  assert.deepEqual(results.map((r) => r.code).sort(), ['OK', 'SLOT_CONFLICT'])
  const view = await f.call({ action: 'getSchedule', date: second.date }, 'A')
  assert.deepEqual(view, await f.call({ action: 'getSchedule', date: second.date }, 'B'))
  assert.equal(
    view.data.rows.flatMap((r) => r.cells).filter((c) => c.status === 'occupied').length,
    3,
  )
  assert.deepEqual(Object.keys(view.data.rows[0].cells[0]).sort(), ['court', 'status'])
})
test('身份隔离、幂等、截止整取消及重订后重放', async () => {
  const f = fixture(),
    request = create('one')
  assert.equal((await f.call({ ...request, owner: 'A' }, null)).code, 'UNAUTHENTICATED')
  const saved = await f.call(request, 'A'),
    cancel = { action: 'cancelBooking', bookingId: saved.data.bookingId }
  assert.equal(
    (await f.call({ ...request, segments: [second, first] }, 'A')).data.bookingId,
    saved.data.bookingId,
  )
  assert.equal((await f.call(create('one', [first]), 'A')).code, 'REQUEST_ID_MISMATCH')
  assert.equal(
    (await f.call({ action: 'listMyBookings', owner: 'A' }, 'B')).data.bookings.length,
    0,
  )
  assert.equal((await f.call(cancel, 'B')).code, 'BOOKING_NOT_FOUND')
  f.time(initial + 1)
  assert.equal((await f.call(cancel, 'A')).code, 'CANCEL_DEADLINE_PASSED')
  f.time(initial)
  assert.equal((await f.call(cancel, 'A')).data.status, 'CANCELLED')
  await f.call(request, 'B')
  await f.call(cancel, 'A')
  assert.equal((await f.call(create('other'), 'A')).code, 'SLOT_CONFLICT')
})
test('最早开始、临界确认及跨日间隔、历史列表', async () => {
  const f = fixture(),
    request = create('late')
  f.time(initial + 1)
  assert.equal((await f.call(request, 'A')).code, 'NO_CANCEL_CONFIRM_REQUIRED')
  assert.equal((await f.call({ ...request, acknowledgeNoCancel: true }, 'A')).data.canCancel, false)
  f.time(initial + 3600000)
  assert.equal((await f.call(create('started', [first]), 'B')).code, 'SLOT_STARTED')
  const list = () => f.call({ action: 'listMyBookings' }, 'A')
  assert.equal((await list()).data.bookings[0].status, 'IN_USE')
  f.time(initial + 7200000)
  assert.equal((await list()).data.bookings[0].nextSegment.date, second.date)
  f.time(initial + 86400000)
  assert.equal((await list()).data.bookings.length, 0)
  assert.equal(
    (await f.call({ action: 'listMyBookings', tab: 'history' }, 'A')).data.bookings[0].status,
    'ENDED',
  )
})
test('故障回滚、时间窗口、区间及分页', async () => {
  const f = fixture()
  f.fail(true)
  assert.equal((await f.call(create('x'), 'A')).code, 'RETRYABLE_ERROR')
  f.fail(false)
  assert.equal((await f.call(create('x'), 'B')).code, 'OK')
  for (const [parts, code] of [
    [[first, first], 'INVALID_TIME_RANGE'],
    [[{ ...first, endSlotExclusive: 17 }], 'INVALID_TIME_RANGE'],
    [[{ ...first, date: '2026-12-26' }], 'DATE_OUT_OF_RANGE'],
    [[{ ...first, startSlot: 0, endSlotExclusive: 9 }], 'INVALID_TIME_RANGE'],
  ]) {
    assert.equal((await f.call(create('bad', parts), 'A')).code, code)
  }
  assert.equal(
    (
      await f.call(
        create('y', [{ ...first, date: '2026-12-25', startSlot: 20, endSlotExclusive: 22 }]),
        'B',
      )
    ).code,
    'OK',
  )
  const list = { action: 'listMyBookings', limit: 1 }
  const page = (await f.call(list, 'B')).data
  assert.ok(page.nextCursor)
  const next = (await f.call({ ...list, cursor: page.nextCursor }, 'B')).data
  assert.equal(next.nextCursor, null)
  assert.notEqual(page.bookings[0].bookingId, next.bookings[0].bookingId)
})
test('首次选用微信昵称，按用户复用，订单保留称呼快照',async()=>{
  const f=fixture()
  const firstOrder={...create('nick',[first]),useWechatNickname:true}
  assert.equal((await f.call(firstOrder,'A')).code,'NICKNAME_REQUIRED')
  const placed=await f.call({...firstOrder,nickname:'  小林  '},'A')
  assert.equal(placed.code,'OK')
  assert.equal((await f.read('bookings',placed.data.bookingId)).displayNameSnapshot,'小林')
  const again=await f.call({...create('again',[second]),useWechatNickname:true},'A')
  assert.equal((await f.read('bookings',again.data.bookingId)).displayNameSnapshot,'小林')
  assert.equal((await f.call(firstOrder,'B')).code,'NICKNAME_REQUIRED')
})
