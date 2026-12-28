import { toggle, count, validate } from '../../services/booking-selection'
import { BookingError, createOrder, loadDay } from '../../services/cloud-booking'
import { cutoff, slotTime } from '../../utils/venue-time'
import { courts, type Segment } from '../../../shared/schedule'
import type { Booking } from '../../../shared/schedule'
import { schedule } from '../../services/schedule'
import { nextRefresh } from '../../utils/venue-time'
type View = ReturnType<typeof schedule>
Page({
  data: {
    courts,
    parts: [] as Segment[],
    summary: [] as { courtId: number; date: string; range: string; hours: number }[],
    total: 0,
    problem: '请选择时段',
    late: false,
    success: false,
    nicknamePrompt: false,
    nickname: '',
    nicknameError: '',
    submitting: false,
    notice: '',

    days: [] as View['days'],
    selected: '',
    rows: [] as View['rows'],
    error: false,
    loading: true,
  },
  intent: '',
  revision: 0,
  cached: undefined as
    { view: Awaited<ReturnType<typeof loadDay>>; bookings: Booking[]; offset: number } | undefined,
  timer: undefined as ReturnType<typeof setTimeout> | undefined,
  onShow() {
    return this.refresh(this.data.selected)
  },
  onHide() {
    this.stopTimer()
    this.revision++
  },
  onUnload() {
    this.stopTimer()
    this.revision++
  },
  stopTimer() {
    if (this.timer !== undefined) {
      clearTimeout(this.timer)
      this.timer = undefined
    }
  },
  async refresh(date: string) {
    this.stopTimer()
    const revision = ++this.revision
    this.setData({
      loading: true,
      selected: date,
      rows: date === this.data.selected ? this.data.rows : [],
    })
    let now = Date.now()
    try {
      const view = await loadDay(date)
      if (revision !== this.revision) return
      const parts = this.data.parts
      const others = [...new Set(parts.map((p) => p.date))].filter(
        (d) => d !== view.selected && view.days.some((day) => day.date === d),
      )
      const boards = [view, ...(await Promise.all(others.map(loadDay)))]
      if (revision !== this.revision) return
      now = view.serverNow
      const bookings: Booking[] = []
      for (const board of boards)
        board.rows.forEach((row, i) => {
          for (const cell of row.cells)
            if (cell.status === 'occupied')
              bookings.push({
                bookingId: '',
                state: 'ACTIVE',
                date: board.selected,
                courtId: cell.court,
                startSlot: i,
                endSlotExclusive: i + 1,
              })
        })
      this.cached = { view, bookings, offset: now - Date.now() }
      this.render(view, bookings, now)
    } catch {
      if (revision !== this.revision) return
      this.setData({ rows: [], late: false, error: true, loading: false })
    }
    this.armTimer(now)
  },
  render(view: Awaited<ReturnType<typeof loadDay>>, bookings: Booking[], now: number) {
    const parts = this.data.parts,
      selected = view.selected
    const rows = view.rows.map((row, i) => ({
      ...row,
      cells: row.cells.map((c) => ({
        ...c,
        chosen:
          c.status === 'free' &&
          parts.some(
            (p) =>
              p.date === selected &&
              p.courtId === c.court &&
              p.startSlot <= i &&
              i < p.endSlotExclusive,
          ),
      })),
    }))
    const problem = validate(parts, bookings, now)
    this.setData({
      ...view,
      rows,
      problem,
      notice: problem ? '' : this.data.notice,
      late: !problem && now > cutoff(parts),
      total: count(parts) / 2,
      summary: parts.map((p) => ({
        ...p,
        range: slotTime(p.startSlot) + '–' + slotTime(p.endSlotExclusive),
        hours: (p.endSlotExclusive - p.startSlot) / 2,
      })),
      error: false,
      loading: false,
    })
  },
  armTimer(now: number) {
    this.stopTimer()
    this.timer = setTimeout(
      () => this.refresh(this.data.selected),
      Math.min(
        nextRefresh(now),
        cutoff(this.data.parts) >= now ? cutoff(this.data.parts) - now + 1 : Infinity,
      ),
    )
  },
  change(parts: Segment[]) {
    if (this.data.submitting) return
    this.intent = ''
    this.setData({ parts, notice: '', late: false })
    if (
      this.cached &&
      !this.data.loading &&
      !this.data.error &&
      this.cached.view.selected === this.data.selected
    ) {
      const now = Date.now() + this.cached.offset
      this.render(this.cached.view, this.cached.bookings, now)
      this.armTimer(now)
      return
    }
    return this.refresh(this.data.selected)
  },
  tapCell(event: WechatMiniprogram.TouchEvent) {
    if (this.data.loading || this.data.submitting || this.data.success || this.data.error) return
    const { slot, court } = event.currentTarget.dataset
    const cell = this.data.rows[Number(slot)]?.cells[Number(court) - 1]
    if (cell?.status !== 'free') return
    try {
      this.change(toggle(this.data.parts, this.data.selected, Number(court), Number(slot)))
    } catch (e) {
      this.setData({ notice: e instanceof Error ? e.message : '无法选择' })
    }
  },
  removePart(event: WechatMiniprogram.TouchEvent) {
    this.change(
      this.data.parts.filter((p) => p.courtId !== Number(event.currentTarget.dataset.court)),
    )
  },
  keepNickname(event: WechatMiniprogram.FormSubmit) {
    const nickname = String(event.detail.value.nickname || '').trim()
    if (!nickname) {
      this.setData({ nicknameError: '请选择或填写微信昵称' })
      return
    }
    this.setData({
      nickname,
      nicknamePrompt: false,
      nicknameError: '',
      notice: '昵称已填写，请确认时段后预订',
    })
  },
  dismissNickname() {
    this.setData({ nicknamePrompt: false, nicknameError: '' })
  },
  submit() {
    if (
      this.data.loading ||
      this.data.submitting ||
      this.data.success ||
      this.data.error ||
      this.data.problem
    )
      return
    if (!this.intent)
      this.intent = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)
    const { parts, late } = this.data
    const intent = this.intent
    this.setData({ submitting: true }, async () => {
      try {
        await createOrder(parts, intent, late, this.data.nickname)
        this.setData({ success: true, notice: '' })
      } catch (e) {
        if (
          e instanceof BookingError &&
          ['NICKNAME_REQUIRED', 'INVALID_NICKNAME'].includes(e.code)
        ) {
          this.setData({
            nicknamePrompt: true,
            nicknameError: e.code === 'INVALID_NICKNAME' ? e.message : '',
          })
          return
        }
        await this.refresh(this.data.selected)
        this.setData({
          notice:
            e instanceof BookingError && e.code === 'NO_CANCEL_CONFIRM_REQUIRED'
              ? '请核对不可取消提示，再次点击预订'
              : e instanceof Error
                ? e.message
                : '预订失败，请重试',
        })
      } finally {
        this.setData({ submitting: false })
      }
    })
  },
  finish() {
    this.cached = undefined
    this.setData({ success: false, rows: [] })
    this.change([])
  },
  selectDay(event: WechatMiniprogram.TouchEvent) {
    this.refresh(event.currentTarget.dataset.date)
  },
  retry() {
    return this.refresh(this.data.selected)
  },
})
