import type { Segment } from '../shared/schedule'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { schedule } from '../miniprogram/services/schedule'
type View = ReturnType<typeof schedule> & { error: boolean; loading: boolean }
type PageInstance = {
  data: View & {
    submitting: boolean
    success: boolean
    late: boolean
    notice: string
    problem: string
    parts: Segment[]
  }
  setData: (patch: Partial<View>, rendered?: () => void) => void
  refresh: (date: string) => void
  change: (parts: Segment[]) => void
  submit: () => void
  onShow: () => void
  onHide: () => void
  onUnload: () => void
  retry: () => void
}
async function mount() {
  let page: PageInstance
  const write = vi.fn()
  const read = vi.fn((date: string) => schedule(Date.now(), date, []))
  vi.stubGlobal('wx', {
    cloud: {
      callFunction: async ({
        data,
      }: {
        data: { action: string; date: string; acknowledgeNoCancel: boolean }
      }) => {
        if (data.action === 'getSchedule')
          return { result: { code: 'OK', serverNow: Date.now(), data: read(data.date) } }
        if (Date.now() === Date.parse('2026-12-22T17:00:00.001+08:00') && !data.acknowledgeNoCancel)
          return { result: { code: 'NO_CANCEL_CONFIRM_REQUIRED', message: '请确认' } }
        write()
        return { result: { code: 'OK', serverNow: Date.now(), data: {} } }
      },
    },
  })
  vi.stubGlobal('Page', (options: PageInstance) => {
    page = options
    page.setData = (patch, rendered) => {
      Object.assign(page.data, patch)
      rendered?.()
    }
  })
  vi.resetModules()
  await import('../miniprogram/pages/booking/index')
  return { page: page!, read, write }
}
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
describe('预约页生命周期', () => {
  it('日期来回切换、跨午夜及隐藏时停止更新', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-31T23:59:59+08:00'))
    const { page } = await mount()
    await page.onShow()
    await page.refresh('2027-01-01')
    expect(page.data.selected).toBe('2027-01-01')
    await page.refresh('2026-12-31')
    await vi.advanceTimersByTimeAsync(1000)
    expect(page.data.selected).toBe('2027-01-01')
    expect(page.data.days[3].date).toBe('2027-01-04')
    page.onHide()
    expect(vi.getTimerCount()).toBe(0)
    await page.onShow()
    expect(vi.getTimerCount()).toBe(1)
    page.onUnload()
    expect(vi.getTimerCount()).toBe(0)
  })
  it('前台到半小时边界自动刷新当前网格', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-22T10:29:59+08:00'))
    const { page } = await mount()
    await page.onShow()
    expect(page.data.rows[1].cells[0].status).toBe('free')
    await vi.advanceTimersByTimeAsync(1000)
    expect(page.data.rows[1].cells[0].status).toBe('expired')
    page.onUnload()
  })
  it('点击时刚跨过截止点先提示，更换选择后重新计算', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-22T17:00:00+08:00'))
    const { page } = await mount()
    await page.onShow()
    const part = { date: '2026-12-22', courtId: 1, startSlot: 16, endSlotExclusive: 18 }
    await page.change([part])
    expect(page.data.late).toBe(false)
    vi.setSystemTime(new Date('2026-12-22T17:00:00.001+08:00'))
    page.submit()
    await vi.advanceTimersByTimeAsync(0)
    expect(page.data.notice).toContain('再次点击')
    expect(page.data.late).toBe(true)
    await page.change([{ ...part, date: '2026-12-23' }])
    expect(page.data.late).toBe(false)
    page.onUnload()
  })
  it('提交按钮先显示加载态，连点只保存一次，写失败后可以重试', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-22T12:00:00+08:00'))
    const { page, write } = await mount()
    write.mockImplementationOnce(() => {
      throw Error('保存失败')
    })
    await page.change([{ date: '2026-12-23', courtId: 1, startSlot: 0, endSlotExclusive: 2 }])
    let rendered: (() => void) | undefined
    page.setData = (patch, callback) => {
      Object.assign(page.data, patch)
      if (callback) rendered = callback
    }
    page.submit()
    expect(page.data.submitting).toBe(true)
    page.submit()
    expect(write).not.toHaveBeenCalled()
    await rendered?.()
    expect(write).toHaveBeenCalledTimes(1)
    expect(page.data.submitting).toBe(false)
    expect(page.data.notice).toBe('保存失败')
    page.submit()
    await rendered?.()
    expect(page.data.success).toBe(true)
    expect(page.data.submitting).toBe(false)
    page.onUnload()
  })
  it('重新显示时保留跨午夜失效的草稿并阻止提交', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-22T19:00:00+08:00'))
    const { page } = await mount()
    await page.onShow()
    await page.change([{ date: '2026-12-22', courtId: 1, startSlot: 20, endSlotExclusive: 22 }])
    page.data.notice = '请从两端缩短时段'
    page.onHide()
    vi.setSystemTime(new Date('2026-12-23T00:01:00+08:00'))
    await page.onShow()
    expect(page.data.problem).toContain('已过期')
    expect(page.data.late).toBe(false)
    expect(page.data.notice).toBe('')
    expect(page.data.parts).toHaveLength(1)
    page.onUnload()
  })
  it('云端读取失败隐藏网格，重试恢复当前日期', async () => {
    vi.useFakeTimers()
    const { page, read } = await mount()
    await page.onShow()
    const date = page.data.days[1].date
    read.mockImplementationOnce(() => {
      throw Error('读取失败')
    })
    await page.refresh(date)
    expect(page.data.error).toBe(true)
    expect(page.data.rows).toEqual([])
    await page.retry()
    expect(page.data.selected).toBe(date)
    expect(page.data.error).toBe(false)
    expect(page.data.rows).toHaveLength(22)
    page.onUnload()
  })
})
