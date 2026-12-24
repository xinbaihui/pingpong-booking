import { afterEach, expect, it, vi } from 'vitest'
import type { OrderCard, OrderTab, myBookings } from '../miniprogram/services/my-bookings'
type Screen = {
  data: {
    tab: OrderTab
    dialog: OrderCard | null
    groups: ReturnType<typeof myBookings>['groups']
    error: boolean
    notice: string
  }
  setData: (patch: object) => void
  onShow: () => void
  onHide: () => void
  onUnload: () => void
  keep: () => void
  confirm: () => void
  refresh: () => void
  openCancel: (e: unknown) => void
  selectTab: (e: unknown) => void
}
const row = {
  date: '2026-12-23',
  courtId: 1,
  startSlot: 16,
  endSlotExclusive: 18,
  ownerId: 'local-user',
  state: 'ACTIVE',
  bookingId: 'one',
  submissionId: 's',
  createdAt: 1,
}
async function mount() {
  vi.useFakeTimers()
  const read = vi.fn<() => unknown>(() => ({
    bookings: [
      {
        bookingId: 's',
        status: 'UPCOMING',
        segments: [row, { ...row, courtId: 2, date: '2026-12-24' }],
      },
    ],
    nextCursor: null,
  }))
  const put = vi.fn()
  vi.stubGlobal('wx', {
    cloud: {
      callFunction: async ({ data }: { data: { action: string } }) => ({
        result: {
          code: 'OK',
          serverNow: Date.now(),
          data: data.action === 'listMyBookings' ? read() : put(),
        },
      }),
    },
  })
  let page!: Screen
  vi.stubGlobal('Page', (p: Screen) => {
    page = p
    p.setData = (patch) => Object.assign(p.data, patch)
  })
  vi.resetModules()
  await import('../miniprogram/pages/orders/index')
  return { page, read, put }
}
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
it('午夜标题、隐藏清理与错误重试保留标签', async () => {
  const { page, read } = await mount()
  vi.setSystemTime(new Date('2026-12-22T23:59:59+08:00'))
  await page.onShow()
  expect(page.data.groups[0].title).toContain('明天')
  await vi.advanceTimersByTimeAsync(1000)
  expect(page.data.groups[0].title).toContain('今天')
  page.onHide()
  expect(vi.getTimerCount()).toBe(0)
  await page.onShow()
  read.mockReturnValueOnce(null)
  await page.selectTab({ currentTarget: { dataset: { tab: 'history' } } })
  expect(page.data.error).toBe(true)
  await page.refresh()
  expect(page.data.tab).toBe('history')
  expect(page.data.groups).toEqual([])
  expect(page.data.error).toBe(false)
  page.onUnload()
  expect(vi.getTimerCount()).toBe(0)
})
it('保留不写入；确认时跨过截止，整组拒绝', async () => {
  const { page, put } = await mount()
  vi.setSystemTime(new Date('2026-12-23T17:00:00+08:00'))
  await page.onShow()
  const e = { currentTarget: { dataset: { id: 's' } } }
  await page.openCancel(e)
  expect(page.data.dialog?.segments).toHaveLength(2)
  page.keep()
  expect(page.data.dialog).toBeNull()
  await page.openCancel(e)
  await vi.advanceTimersByTimeAsync(1)
  expect(page.data.dialog?.canCancel).toBe(false)
  await page.confirm()
  expect(page.data.notice).toContain('截止')
  expect(put).not.toHaveBeenCalled()
  page.onUnload()
})
