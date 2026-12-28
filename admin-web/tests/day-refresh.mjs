import assert from 'node:assert/strict'

export async function verifyRefresh({
  page,
  fixture,
  dayUrl,
  board,
  next,
  prev,
  openToday,
  waitDay,
}) {
  const focus = () => page.evaluate(() => window.dispatchEvent(new Event('focus')))
  const blocks = page.locator('.booking')
  await fixture({ variant: 'cancelled' })
  await page.clock.fastForward(60000)
  await blocks.filter({ hasText: '周女士' }).waitFor({ state: 'detached' })
  await board.waitFor()
  await fixture({ variant: 'rebooked' })
  await page.clock.fastForward(60000)
  await blocks.filter({ hasText: '王先生' }).waitFor()
  console.log('PASS C01 cancelled then rebooked')
  await next.click()
  await waitDay('2030-01-03')
  await fixture({ variant: 'nextUpdated' })
  const refreshed = page.waitForResponse((r) => r.url().includes('date=2030-01-03'))
  await focus()
  assert.equal((await refreshed).status(), 200)
  await waitDay('2030-01-03')
  await blocks.filter({ hasText: '新球友' }).waitFor()
  console.log('PASS C02 focus refresh preserves date')
  for (const status of [200, 503]) {
    let release, started
    const gate = new Promise((r) => (release = r))
    const queued = new Promise((r) => (started = r))
    await page.route('**/day?date=2030-01-02', async (route) => {
      const response = await route.fetch()
      started()
      await gate
      await route.fulfill({ response, status })
    })
    await prev.click()
    await queued
    await next.click()
    await waitDay('2030-01-03')
    const late = page.waitForResponse((r) => r.url().includes('date=2030-01-02'))
    release()
    await late
    await page.unrouteAll({ behavior: 'wait' })
    await waitDay('2030-01-03')
    assert.equal(await blocks.count(), 2)
    assert.equal(await page.getByRole('alert').count(), 0)
  }
  console.log('PASS C03 stale success and failure')
  for (const mode of ['refresh', 'navigate', 'initial']) {
    await page.route(dayUrl, (route) =>
      route.fulfill({ status: 503, json: { code: 'UNAVAILABLE' } }),
    )
    if (mode === 'initial') await page.reload()
    else if (mode === 'navigate') await next.click()
    else await focus()
    const alert = page.getByRole('alert')
    await alert.waitFor()
    assert.equal(await board.count(), mode === 'refresh' ? 1 : 0)
    if (mode === 'refresh') assert.match(await alert.innerText(), /上次更新/)
    await page.unroute(dayUrl)
    await alert.getByText('重试').click()
    await board.waitFor()
    assert.equal(await alert.count(), 0)
  }
  await openToday()
  console.log('PASS C04 initial, navigation and refresh failure/retry')
}
