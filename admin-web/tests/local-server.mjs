import { createServer, preview } from 'vite'
import { fileURLToPath } from 'node:url'
import { randomBytes, scryptSync } from 'node:crypto'
import { seedDays } from './day-fixtures.mjs'
import auth from '../../cloudfunctions/adminBooking/auth.js'

// Standalone local preview. The isolated in-memory store is reset at shutdown.
const username = 'admin'
const password = 'admin'
const salt = randomBytes(16)
const rows = new Map()
const testMode = process.env.DAY_ACCEPTANCE === '1'
let timestamp = Date.now()
const now = () => (testMode ? timestamp : Date.now())
const today = () => new Date(now() + 8 * 3600000).toISOString().slice(0, 10)
seedDays(rows, today())
let pendingTransaction = Promise.resolve()
const store = {
  get: (collection, id) => rows.get(collection + id),
  orders: (ids) => ids.map((id) => rows.get('bookings' + id)).filter(Boolean),
  transaction(fn) {
    const run = pendingTransaction.then(async () => {
      const writes = new Map()
      const result = await fn({
        get: (c, id) => structuredClone(rows.get(c + id)),
        put: (c, id, data) => writes.set(c + id, data),
      })
      for (const [key, value] of writes) rows.set(key, value)
      return result
    })
    pendingTransaction = run.catch(() => {})
    return run
  },
  change(collection, id, update) {
    const change = update(rows.get(collection + id))
    if (change.data) rows.set(collection + id, change.data)
    return change.result
  },
}
const passwordHash = salt.toString('hex') + ':' + scryptSync(password, salt, 64).toString('hex')
function attach(server) {
  server.middlewares.use(async (req, res, next) => {
    if (!req.url?.startsWith('/api/admin/')) return next()
    try {
      const origin = 'http://' + req.headers.host
      const handle = auth.createAuth({ store, origin, username, passwordHash, now })
      const chunks = []
      for await (const chunk of req) chunks.push(chunk)
      const url = new URL(req.url, origin)
      if (
        testMode &&
        url.pathname === '/api/admin/fixture' &&
        req.method === 'POST' &&
        !req.headers.origin
      ) {
        const input = JSON.parse(Buffer.concat(chunks).toString())
        if (input.time) timestamp = Date.parse(input.time)
        if (input.variant) seedDays(rows, today(), input.variant)
        if (input.rebook) {
          const { createApi } = await import('../../cloudfunctions/booking/api.js')
          const result = await createApi(store, now)(
            {
              action: 'createBooking',
              requestId: 'rebook',
              acknowledgeNoCancel: true,
              segments: input.rebook,
            },
            'fixture-player',
          )
          res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(result))
          return
        }
        res.writeHead(204).end()
        return
      }
      const result = await handle({
        path: url.pathname,
        bookingId: url.searchParams.get('bookingId'),
        date: url.searchParams.get('date') ?? undefined,
        method: req.method,
        headers: req.headers,
        source: req.socket.remoteAddress,
        body: JSON.parse(Buffer.concat(chunks).toString() || '{}'),
      })
      res.writeHead(result.statusCode, result.headers).end(result.body)
    } catch {
      res.writeHead(400).end()
    }
  })
}
const options = {
  root: fileURLToPath(new URL('../', import.meta.url)),
  plugins: [
    { name: 'local-admin-session', configureServer: attach, configurePreviewServer: attach },
  ],
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1', port: 4174 },
}
const dev = process.argv.includes('--dev')
const server = dev ? await createServer(options) : await preview(options)
if (dev) await server.listen()
server.printUrls()
console.log('本地预览：账号 admin，密码 admin')
