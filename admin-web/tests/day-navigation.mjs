import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { verifyRefresh } from './day-refresh.mjs'

const origin = process.env.DAY_TEST_ORIGIN || 'http://127.0.0.1:4174'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  console.log('Chrome', browser.version())
  const context = await browser.newContext({
    timezoneId: 'America/Los_Angeles',
    viewport: { width: 1440, height: 960 },
  })
  const page = await context.newPage()
  page.setDefaultTimeout(5000)
  const fixture = async (data) =>
    assert.equal(
      (await context.request.post(origin + '/api/admin/fixture', { data })).status(),
      204,
    )
  const date = '2030-01-02'
  const timestamp = (t) => date + 'T' + t + ':00+08:00'
  await fixture({ time: timestamp('00:15'), variant: 'original' })
  await page.clock.install({ time: new Date(timestamp('00:15')) })
  const dayUrl = '**/api/admin/day*'
  const board = page.locator('.board')
  const waitDay = async (d) => {
    await page.locator('time[datetime="' + d + '"]').waitFor()
    await board.waitFor()
  }
  const openToday = async () => {
    const response = page.waitForResponse((r) => r.url().endsWith('/api/admin/day'))
    await page.getByText('今天', { exact: true }).click()
    await response
    await waitDay(date)
  }
  const next = page.getByLabel('后一天'),
    prev = page.getByLabel('前一天')
  const blocks = page.locator('.booking')
  assert.equal((await context.request.get(origin + '/api/admin/day')).status(), 401)
  await page.goto(origin + '/#/schedule')
  const field = page.getByLabel('密码', { exact: true })
  await field.fill('admin')
  await field.press('Enter')
  await waitDay(date)
  assert.equal(await page.locator('.court').count(), 5)
  console.log('PASS A01 Beijing today, five courts')
  const court = (n) => page.locator('.court').nth(n - 1)
  await fixture({ time: timestamp('07:00') })
  await openToday()
  assert.match(await court(2).innerText(), /周女士[\s\S]*10:00 – 11:00/)
  assert.equal(await court(2).locator('.booking').count(), 1)
  assert.deepEqual(await court(4).locator('.booking span').allTextContents(), [
    '18:30 – 19:30',
    '19:30 – 21:00',
  ])
  assert.match(await court(5).innerText(), /未留称呼/)
  for (const n of [1, 3]) assert.match(await court(n).innerText(), /陈先生/)
  console.log('PASS A03 A04 adjacent, double and legacy')
  const baseline = await (await context.request.get(origin + '/api/admin/day')).json()
  await prev.click()
  await waitDay('2030-01-01')
  assert.equal(await blocks.count(), 0)
  await next.click()
  await waitDay(date)
  await next.click()
  await waitDay('2030-01-03')
  assert.equal(await blocks.count(), 1)
  assert.match(await court(5).innerText(), /未留称呼/)
  await next.click()
  await waitDay('2030-01-04')
  assert.equal(await blocks.count(), 55)
  for (let n = 1; n <= 5; n++) assert.equal(await court(n).locator('.booking').count(), 11)
  await openToday()
  assert.deepEqual(
    (await (await context.request.get(origin + '/api/admin/day')).json()).segments,
    baseline.segments,
  )
  assert.equal(await page.getByRole('button', { name: /修改|取消|新增/ }).count(), 0)
  console.log('PASS A06 B01 B02 B03 navigation, empty/full and cross-day')
  // Renew the isolated session before moving the server clock through opening hours.
  async function loginAt(t) {
    await fixture({ time: timestamp(t) })
    assert.equal(
      (
        await context.request.post(origin + '/api/admin/login', {
          headers: { origin },
          data: { username: 'admin', password: 'admin' },
        })
      ).status(),
      200,
    )
    await openToday()
  }
  for (const t of ['09:59', '10:00', '17:45', '20:59', '21:00']) {
    await loginAt(t)
    const line = page.locator('.time-line')
    if (t === '09:59' || t === '21:00') assert.equal(await line.count(), 0)
    else assert.equal(await line.innerText(), t)
    if (t === '17:45') {
      assert.match(await court(2).innerText(), /10:00 – 11:00/)
      await page.screenshot({ path: '/tmp/admin-day-acceptance.png' })
      await prev.click()
      await waitDay('2030-01-01')
      assert.equal(await line.count(), 0)
      await openToday()
    }
  }
  console.log('PASS A02 B04 ended booking retained; opening and closing boundaries')
  await verifyRefresh({ page, fixture, dayUrl, board, next, prev, openToday, waitDay })
  await fixture({ time: '2030-01-03T06:00:00+08:00' })
  await page.getByText('今天', { exact: true }).click()
  await page.getByText('登录已过期，请重新登录').waitFor()
  assert.equal(await blocks.count(), 0)
  console.log('PASS A05 unauthenticated and expired')
} finally {
  await browser.close()
}
