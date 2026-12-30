import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
const origin = process.env.DAY_TEST_ORIGIN || 'http://127.0.0.1:4174'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 960 } })
  const page = await context.newPage()
  page.setDefaultTimeout(5000)
  const api = context.request
  const date = '2030-01-02'
  const fixture = async (data) =>
    assert.equal((await api.post(origin + '/api/admin/fixture', { data })).status(), 204)
  await fixture({ time: date + 'T19:15:00+08:00', variant: 'original' })
  const query = '/api/admin/booking?bookingId='
  assert.equal((await api.get(origin + query + 'double')).status(), 401)
  await page.goto(origin)
  const password = page.getByLabel('密码', { exact: true })
  await password.fill('admin')
  await password.press('Enter')
  const block = (name) => page.locator('.booking').filter({ hasText: name })
  const panel = page.getByRole('complementary')
  const close = page.getByLabel('关闭详情')
  const id = panel.locator('dd').first()
  const select = async (name, index, expected) => {
    await block(name).nth(index).click()
    await panel.getByText(expected, { exact: true }).waitFor()
    assert.equal(await id.textContent(), expected)
  }
  for (const i of [0, 1]) {
    await select('陈先生', i, 'double')
    assert.equal(await panel.locator('li:visible').count(), 2)
    assert.equal(await page.locator('.booking[aria-pressed=true]').count(), 2)
    assert.match(await panel.innerText(), /2 张球台 · 2 小时/)
    assert.match(await panel.innerText(), /09:24/)
    await panel.getByText('待使用', { exact: true }).waitFor()
  }
  await page.screenshot({
    path: new URL('../../specs/007-admin-booking-detail/acceptance.png', import.meta.url).pathname,
  })
  for (const [i, key] of [
    [0, 'lin'],
    [1, 'lin2'],
  ])
    await select('小林', i, key)
  await select('未留称呼', 0, 'legacy')
  assert.match(await panel.innerText(), /2030-01-03/)
  assert.equal(await page.locator('.booking[aria-pressed=true]').count(), 1)
  console.log('PASS A01 A02 A03')
  await fixture({ variant: 'cancelled' })
  await select('周女士', 0, 'zhou')
  await panel.getByText('已取消', { exact: true }).waitFor()
  await block('周女士').waitFor({ state: 'detached' })
  const endpoint = '**/api/admin/booking?*'
  await page.route(endpoint, (r) => r.fulfill({ status: 503, json: { code: 'UNAVAILABLE' } }), {
    times: 1,
  })
  await block('陈先生').first().click()
  await panel.getByText('重试').click()
  await panel.getByText('double', { exact: true }).waitFor()
  await page.route(endpoint, (r) => r.fulfill({ status: 404, json: { code: 'NOT_FOUND' } }), {
    times: 1,
  })
  await block('陈先生').first().click()
  await panel.getByText('找不到这笔预约').waitFor()
  console.log('PASS B01')
  let release, started
  const gate = new Promise((r) => (release = r))
  const pending = new Promise((r) => (started = r))
  await page.route(
    '**/booking?bookingId=double',
    async (route) => {
      const response = await route.fetch()
      started()
      await gate
      await route.fulfill({ response })
    },
    { times: 1 },
  )
  await block('陈先生').first().click()
  await pending
  await select('小林', 0, 'lin')
  const late = page.waitForResponse((r) => r.url().endsWith('bookingId=double'))
  release()
  await late
  await close.click()
  assert.equal(await panel.count(), 0)
  assert.equal(await page.locator('time').getAttribute('datetime'), date)
  await select('未留称呼', 0, 'legacy')
  await page.getByLabel('后一天').click()
  await panel.waitFor({ state: 'detached' })
  await select('未留称呼', 0, 'legacy')
  console.log('PASS B02')
  await fixture({ time: '2030-01-03T06:00:00+08:00' })
  await block('未留称呼').click()
  await page.getByText('登录已过期，请重新登录').waitFor()
  assert.equal(await panel.count(), 0)
  assert.equal((await api.get(origin + query + 'legacy')).status(), 401)
  console.log('PASS B03', browser.version())
} finally {
  await browser.close()
}
