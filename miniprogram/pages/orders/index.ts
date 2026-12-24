import { loadOrders, cancelOrder } from '../../services/cloud-booking'
import { myBookings, type OrderCard, type OrderTab } from '../../services/my-bookings'
import { nextRefresh } from '../../utils/venue-time'
Page({
  data: {
    tab: 'upcoming' as OrderTab,
    groups: [] as ReturnType<typeof myBookings>['groups'],
    dialog: null as OrderCard | null,
    error: false,
    busy: false,
    loading: true,
    notice: '',
  },
  revision: 0,
  timer: undefined as ReturnType<typeof setTimeout> | undefined,
  onShow() {
    return this.refresh()
  },
  onHide() {
    this.stop()
    this.revision++
    this.setData({ dialog: null })
  },
  onUnload() {
    this.revision++
    this.stop()
  },
  stop() {
    if (this.timer !== undefined) {
      clearTimeout(this.timer)
      this.timer = undefined
    }
  },
  async refresh() {
    const revision = ++this.revision
    this.stop()
    this.setData({ loading: true })
    const now = Date.now()
    let delay = nextRefresh(now)
    try {
      const view = await loadOrders(this.data.tab)
      if (revision !== this.revision) return
      delay = view.delay
      const id = this.data.dialog?.id
      const current = id ? view.groups.flatMap((g) => g.cards).find((c) => c.id === id) : null
      this.setData({ groups: view.groups, loading: false, error: false, dialog: current ?? null })
    } catch {
      if (revision !== this.revision) return
      this.setData({ groups: [], dialog: null, loading: false, error: true })
    }
    this.timer = setTimeout(() => this.refresh(), delay)
  },
  selectTab(e: WechatMiniprogram.TouchEvent) {
    this.setData({ tab: e.currentTarget.dataset.tab, groups: [], notice: '', dialog: null })
    return this.refresh()
  },
  async openCancel(e: WechatMiniprogram.TouchEvent) {
    await this.refresh()
    const card = this.data.groups
      .flatMap((g) => g.cards)
      .find((c) => c.id === e.currentTarget.dataset.id)
    if (card?.canCancel) this.setData({ dialog: card, notice: '' })
  },
  keep() {
    this.setData({ dialog: null, notice: '' })
  },
  async confirm() {
    const card = this.data.dialog
    if (!card || this.data.busy) return
    if (!card.canCancel) {
      this.setData({ dialog: null, notice: '已超过整笔预约的取消截止时间' })
      return
    }
    this.setData({ busy: true })
    try {
      await cancelOrder(card.id)
      this.setData({ dialog: null, notice: '预约已取消' })
    } catch (e) {
      this.setData({ dialog: null, notice: e instanceof Error ? e.message : '取消失败，请重试' })
    } finally {
      this.setData({ busy: false })
      this.refresh()
    }
  },
})
