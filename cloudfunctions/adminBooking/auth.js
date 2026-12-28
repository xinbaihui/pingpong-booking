const { randomBytes, createHash, timingSafeEqual, scrypt } = require('node:crypto')
const { projectDetail } = require('./detail')
const { readDay } = require('./day')
const {cancelBooking}=require('./cancel')
const derive = require('node:util').promisify(scrypt)
const digest = value => createHash('sha256').update(value).digest('hex')
const windowMs = 10 * 60_000
const lifetime = 8 * 60 * 60_000
const cookie = '__Host-admin_session'
const attributes = '; Path=/; HttpOnly; Secure; SameSite=Strict'

function createAuth({ store, origin, username, passwordHash, now = Date.now }) {
  return async function handle({ path, method, headers, source, body, date, bookingId }) {
    const reply = (status, code, extra = {}, setCookie) => ({
      statusCode: status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store',
        ...(setCookie ? { 'Set-Cookie': setCookie } : {}) },
      body: JSON.stringify({ code, ...extra }),
    })
    if (!origin || !username || !/^[a-f0-9]{32}:[a-f0-9]{128}$/.test(passwordHash || ''))
      return reply(503, 'UNAVAILABLE')
    if (method === 'POST' && headers.origin !== origin) return reply(403, 'ORIGIN')
    if (path === '/api/admin/login' && method === 'POST') {
      if (!source) return reply(503, 'UNAVAILABLE')
      if (typeof body?.username !== 'string' || typeof body?.password !== 'string' ||
          !body.username || !body.password || body.password.length > 1024) return reply(400, 'INVALID')
      const key = digest(source)
      const limited = row => row && now() < row.until && row.count >= 5
      if (limited(await store.get('admin_limits', key))) return reply(429, 'LIMITED')
      const [salt, hash] = passwordHash.split(':')
      const actual = await derive(body.password, Buffer.from(salt, 'hex'), 64)
      const valid = timingSafeEqual(actual, Buffer.from(hash, 'hex')) && username === body.username
      const allowed = await store.change('admin_limits', key, row => {
        if (limited(row)) return { result: false }
        const current = row && now() < row.until ? row : { count: 0, until: now() + windowMs }
        return { data: { count: valid ? 0 : current.count + 1, until: valid ? 0 : current.until }, result: true }
      })
      if (!allowed) return reply(429, 'LIMITED')
      if (!valid) return reply(401, 'INVALID_CREDENTIALS')
      const token = randomBytes(32).toString('hex')
      const expiresAt = now() + lifetime
      await store.change('admin_sessions', digest(token), () => ({ data: { expiresAt, revoked: false } }))
      return reply(200, 'OK', { expiresAt }, cookie + '=' + token + attributes + '; Max-Age=28800')
    }
    const token = (headers.cookie || '').split(';').map(part => part.trim())
      .find(part => part.startsWith(cookie + '='))?.slice(cookie.length + 1)
    const key = /^[a-f0-9]{64}$/.test(token || '') ? digest(token) : null
    if (path === '/api/admin/logout' && method === 'POST') {
      if (key) await store.change('admin_sessions', key, row => row ? { data: { ...row, revoked: true } } : {})
      return { ...reply(204, 'OK', {}, cookie + '=' + attributes + '; Max-Age=0'), body: '' }
    }
    if(path==='/api/admin/booking/cancel' && method==='POST'){
      if(!key) return reply(401,'UNAUTHENTICATED')
      if(!body || Object.keys(body).length!==1 || typeof body.bookingId!=='string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(body.bookingId)) return reply(400,'INVALID')
      try { return reply(200,'OK',await cancelBooking(store,body.bookingId,key,now)) }
      catch(error){
        const statuses={UNAUTHENTICATED:401,EXPIRED:401,NOT_FOUND:404,STARTED:409}
        if(Object.hasOwn(statuses,error.message)) return reply(statuses[error.message],error.message)
        return reply(503,'UNAVAILABLE')
      }
    }
    if (!['/api/admin/session','/api/admin/day','/api/admin/booking'].includes(path) || method !== 'GET') return reply(404, 'NOT_FOUND')
    const row = key && await store.get('admin_sessions', key)
    if (!row || row.revoked) return reply(401, 'UNAUTHENTICATED')
    if (now() >= row.expiresAt) return reply(401, 'EXPIRED')
    if (path === '/api/admin/booking') {
      if (typeof bookingId !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(bookingId)) return reply(400,'INVALID_ID')
      try {
        const order = await store.get('bookings',bookingId)
        return order ? reply(200,'OK',projectDetail(order,now())) : reply(404,'NOT_FOUND')
      } catch { return reply(503,'UNAVAILABLE') }
    }
    if (path === '/api/admin/day') {
      try { return reply(200, 'OK', await readDay(store, date, now())) }
      catch (error) {
        if (error.message === 'INVALID_DATE') return reply(400, 'INVALID_DATE')
        return reply(503, 'UNAVAILABLE')
      }
    }
    return reply(200, 'OK', { expiresAt: row.expiresAt })
  }
}
module.exports = { createAuth }
