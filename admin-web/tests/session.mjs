import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { randomBytes, scryptSync } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import auth from '../../cloudfunctions/adminBooking/auth.js'

const rows = new Map()
const store = {
  get: async (c, k) => rows.get(c + k),
  change: async (c, k, update) => {
    const change = update(rows.get(c + k))
    if (change.data) rows.set(c + k, change.data)
    return change.result
  },
}
let now = Date.now(),
  submissions = 0
const password = randomBytes(24).toString('hex'),
  salt = randomBytes(16)
const hash = salt.toString('hex') + ':' + scryptSync(password, salt, 64).toString('hex')
const server = createServer(async (req, res) => {
  if (req.url.startsWith('/api/')) {
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    if (req.url.endsWith('/login')) submissions++
    const result = await handle({
      path: req.url,
      method: req.method,
      headers: req.headers,
      source: 'loopback',
      body: JSON.parse(Buffer.concat(chunks).toString() || '{}'),
    })
    res.writeHead(result.statusCode, result.headers).end(result.body)
  } else {
    const name = req.url === '/' ? 'index.html' : req.url.slice(1)
    if (!/^(index\.html|assets\/[\w.-]+)$/.test(name)) return res.writeHead(404).end()
    const type = name.endsWith('.js')
      ? 'application/javascript'
      : name.endsWith('.css')
        ? 'text/css'
        : 'text/html'
    res
      .writeHead(200, { 'content-type': type })
      .end(await readFile(new URL('../dist/' + name, import.meta.url)))
  }
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const origin = 'http://127.0.0.1:' + server.address().port
const handle = auth.createAuth({
  store,
  origin,
  username: 'admin',
  passwordHash: hash,
  now: () => now,
})
let browser
try {
  browser = await chromium.launch({ channel: 'chrome', headless: true })
  const context = await browser.newContext()
  const page = await context.newPage()
  const field = page.getByLabel('密码', { exact: true })
  const submit = page.getByRole('button', { name: '登录', exact: true })
  const schedule = page.getByRole('heading', { name: '当日日程' })
  const notice = page.getByText('登录已过期，请重新登录')
  await page.goto(origin + '/#/schedule')
  await field.waitFor()
  assert.equal(await notice.count(), 0)
  assert.equal((await context.request.get(origin + '/api/admin/session')).status(), 401)
  await submit.click()
  assert.equal(submissions, 0)
  assert.equal(await page.locator('#account').inputValue(), 'admin')
  assert.equal(await field.getAttribute('type'), 'password')
  assert.equal(await field.inputValue(), '')
  await field.fill('wrong')
  await page.getByText('显示', { exact: true }).click()
  assert.equal(await field.getAttribute('type'), 'text')
  await page.getByText('隐藏', { exact: true }).click()
  assert.equal(await field.inputValue(), 'wrong')
  console.log('PASS A01 B02')
  for (const name of ['wrong', 'admin']) {
    await page.getByLabel('管理员账号').fill(name)
    await field.press('Enter')
    await page.getByRole('alert').filter({ hasText: '账号或密码错误' }).waitFor()
  }
  assert.equal((await context.request.get(origin + '/api/admin/session')).status(), 401)
  console.log('PASS A03')
  await page.route('**/api/admin/login', (r) => r.abort())
  await submit.click()
  await page.getByText('网络异常，请重试').waitFor()
  await page.unroute('**/api/admin/login')
  console.log('PASS A04')
  await field.fill(password)
  const before = submissions
  let releaseLogin
  const loginGate = new Promise((resolve) => {
    releaseLogin = resolve
  })
  await page.route('**/api/admin/login', async (route) => {
    await loginGate
    await route.continue()
  })
  await submit.click()
  const waiting = page.getByRole('button', { name: '登录中…' })
  await waiting.waitFor()
  assert.ok(await waiting.isDisabled())
  await field.press('Enter')
  releaseLogin()
  await schedule.waitFor()
  assert.equal(submissions, before + 1)
  await page.reload()
  await schedule.waitFor()
  await page.goto(origin + '/#/login')
  await schedule.waitFor()
  console.log('PASS B01')
  now += 8 * 3600_000 - 1
  assert.equal((await context.request.get(origin + '/api/admin/session')).status(), 200)
  now++
  await page.reload()
  await notice.waitFor()
  assert.equal((await context.request.get(origin + '/api/admin/session')).status(), 401)
  now = Date.now()
  await field.fill(password)
  await field.press('Enter')
  await schedule.waitFor()
  assert.equal(await notice.count(), 0)
  console.log('PASS B03 A02')
  const old = await context.cookies()
  const second = await context.newPage()
  await second.goto(origin + '/#/schedule')
  await second.getByRole('heading', { name: '当日日程' }).waitFor()
  const replay = await browser.newContext()
  await replay.addCookies(old)
  assert.equal((await replay.request.get(origin + '/api/admin/session')).status(), 200)
  let releaseOldResponse, captured
  const oldResponseGate = new Promise((resolve) => {
    releaseOldResponse = resolve
  })
  const oldResponseCaptured = new Promise((resolve) => {
    captured = resolve
  })
  await second.route(
    '**/api/admin/session',
    async (route) => {
      const response = await route.fetch()
      captured()
      await oldResponseGate
      await route.fulfill({ response })
    },
    { times: 1 },
  )
  await second.evaluate(() => window.dispatchEvent(new Event('focus')))
  await oldResponseCaptured
  await page.route('**/api/admin/logout', (r) => r.abort())
  await page.locator('summary').click()
  await page.getByRole('button', { name: '退出', exact: true }).click()
  await page.getByText('重试退出').waitFor()
  assert.equal(await schedule.count(), 0)
  assert.equal((await replay.request.get(origin + '/api/admin/session')).status(), 200)
  await page.unroute('**/api/admin/logout')
  await page.getByText('重试退出').click()
  await field.waitFor()
  await second.getByLabel('密码', { exact: true }).waitFor()
  const late = second.waitForResponse((r) => r.url().endsWith('/session') && r.status() === 200)
  releaseOldResponse()
  await late
  await second.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  )
  assert.equal(await second.getByRole('heading', { name: '当日日程' }).count(), 0)
  console.log('PASS C03; stale response discarded')
  await page.goBack()
  await field.waitFor()
  await page.goto(origin + '/#/schedule')
  await page.reload()
  await field.waitFor()
  assert.equal(await notice.count(), 0)
  assert.equal((await replay.request.get(origin + '/api/admin/session')).status(), 401)
  console.log('PASS C01 C02')
  const attempt = (pass) =>
    context.request.post(origin + '/api/admin/login', {
      headers: { origin },
      data: { username: 'admin', password: pass },
    })
  for (let i = 0; i < 5; i++) assert.equal((await attempt('wrong')).status(), 401)
  assert.equal((await attempt(password)).status(), 429)
  now += 600_000
  assert.equal((await attempt(password)).status(), 200)
  console.log('PASS A01–A04 B01–B03 C01–C03; expiry and rate-limit boundaries')
} finally {
  await browser?.close()
  server.closeAllConnections()
  server.close()
}
