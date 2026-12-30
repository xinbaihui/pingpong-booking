import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
const origin = process.env.DAY_TEST_ORIGIN || 'http://127.0.0.1:4174'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const ctx = await browser.newContext()
  const page = await ctx.newPage()
  page.setDefaultTimeout(5000)
  const api = ctx.request
  const date = '2030-01-02'
  const fixture = (data) => api.post(origin + '/api/admin/fixture', { data })
  const setup = async (time, reset = false) => {
    assert.equal(
      (
        await fixture({
          time: date + 'T' + time + ':00+08:00',
          ...(reset ? { variant: 'original' } : {}),
        })
      ).status(),
      204,
    )
  }
  const post = (id, headers = { origin }) =>
    api.post(origin + '/api/admin/booking/cancel', { headers, data: { bookingId: id } })
  await setup('17:55', true)
  assert.equal((await post('double')).status(), 401)
  await page.goto(origin)
  const password = page.getByLabel('密码', { exact: true })
  await password.fill('admin')
  await password.press('Enter')
  await page.locator('.booking').first().waitFor()
  const blocks = (name) => page.locator('.booking').filter({ hasText: name })
  const choose = async (name) => {
    await blocks(name).first().click()
    await page.locator('.detail-status').waitFor()
  }
  const cancel = page.getByRole('button', { name: '取消整笔预约', exact: true })
  const confirm = page.getByRole('button', { name: '确认取消', exact: true })
  const dialog = page.getByRole('dialog')
  const status = page.locator('.detail-status')
  const day = async (d = date) =>
    (await (await api.get(origin + '/api/admin/day?date=' + d)).json()).segments
  const segments = (await day())
    .filter((s) => s.bookingId === 'double')
    .map(({ courtId, startSlot, endSlotExclusive }) => ({
      date,
      courtId,
      startSlot,
      endSlotExclusive,
    }))
  await choose('陈先生')
  await cancel.click()
  assert.equal(await dialog.locator('li').count(), 2)
  assert.match(await dialog.innerText(), /陈先生/)
  await page.getByText('保留预约').click()
  assert.equal(await blocks('陈先生').count(), 2)
  await cancel.click()
  await page.screenshot({
    path: new URL('../../specs/008-admin-cancel-booking/confirmation.png', import.meta.url)
      .pathname,
  })
  await confirm.click()
  await status.filter({ hasText: '已取消' }).waitFor()
  await blocks('陈先生').first().waitFor({ state: 'detached' })
  const replacement = await (await fixture({ rebook: segments })).json()
  assert.equal(replacement.code, 'OK')
  assert.equal((await post('double')).status(), 200)
  assert.equal((await day()).filter((s) => s.bookingId === replacement.data.bookingId).length, 2)
  console.log('PASS A01 A02 B02 double and rebook')
  await setup('11:59', true)
  await page.reload()
  await choose('未留称呼')
  await cancel.click()
  assert.match(await dialog.innerText(), /2030-01-03/)
  await confirm.click()
  await status.filter({ hasText: '已取消' }).waitFor()
  for (const d of [date, '2030-01-03'])
    assert.ok(!(await day(d)).some((s) => s.bookingId === 'legacy'))
  assert.equal((await day()).filter((s) => s.bookingId === 'double').length, 2)
  console.log('PASS A02 cross-day')
  await setup('17:59', true)
  await page.reload()
  await choose('陈先生')
  await cancel.click()
  await setup('18:00')
  await confirm.click()
  const action = page.locator('.cancel-action')
  await page.waitForFunction(() => document.querySelector('.cancel-action button')?.disabled)
  await page.mouse.move(0, 0)
  assert.equal(await page.getByRole('tooltip').count(), 0)
  await action.hover()
  await page.getByRole('tooltip', { name: '最早一段已开始，无法取消。' }).waitFor()
  assert.equal(await action.evaluate((el) => getComputedStyle(el).cursor), 'not-allowed')
  assert.equal((await day()).filter((s) => s.bookingId === 'double').length, 2)
  for (const t of ['18:00', '19:15', '20:30']) {
    await setup(t)
    await page.reload()
    await choose('陈先生')
    assert.ok(await cancel.isDisabled())
    assert.equal((await post('double')).status(), 409)
  }
  console.log('PASS B01 exact start, gap and end')
  await setup('17:55', true)
  await page.reload()
  await choose('陈先生')
  assert.equal((await post('double', { origin: 'https://invalid.example' })).status(), 403)
  await page.route('**/booking/cancel', (r) => r.abort(), { times: 1 })
  await cancel.click()
  await confirm.click()
  await page.getByText(/取消结果未确认/).waitFor()
  await page.getByRole('button', { name: '重试' }).click()
  await status.filter({ hasText: '待使用' }).waitFor()
  await cancel.click()
  await fixture({ time: '2030-01-03T08:00:00+08:00' })
  await confirm.click()
  await page.getByText('登录已过期，请重新登录').waitFor()
  console.log('PASS B03', browser.version())
} finally {
  await browser.close()
}
