import { localOwnerId, type StoredBooking } from '../../shared/schedule'
import { begins, cutoff, nextRefresh, slotMs, slotTime, venueDays } from '../utils/venue-time'
export type OrderTab = 'upcoming' | 'history'
function duration(minutes: number) {
  const h = Math.floor(minutes / 60),
    m = minutes % 60
  return (h ? h + '小时' : '') + (m ? m + '分钟' : '')
}
function project(id: string, rows: StoredBooking[], now: number) {
  const segments = rows
    .map((row) => {
      const start = begins(row),
        slots = row.endSlotExclusive - row.startSlot
      return {
        date: row.date,
        court: row.courtId,
        start,
        end: start + slots * slotMs,
        minutes: slots * 30,
        range: slotTime(row.startSlot) + '–' + slotTime(row.endSlotExclusive),
        duration: duration(slots * 30),
      }
    })
    .sort((a, b) => a.start - b.start || a.court - b.court)
  const first = segments[0],
    deadline = cutoff(rows)
  const active = segments.some((s) => s.start <= now && now < s.end)
  const next = segments.find((s) => s.start > now)
  let status = '待使用'
  if (rows[0].state === 'CANCELLED') status = '已取消'
  else if (active) status = '使用中'
  else if (!next) status = '已结束'
  const history = status === '已取消' || status === '已结束'
  const canCancel = !history && now <= deadline
  const gap = status === '待使用' && now >= first.end
  const deadlineTime = new Date(deadline + 8 * 3600000).toISOString().slice(0, 16).replace('T', ' ')
  return {
    id,
    segments,
    date: first.date,
    start: first.start,
    status,
    history,
    deadline,
    canCancel,
    deadlineTime,
    reason: gap ? '首段已开始，整笔无法取消' : '距开始不足1小时，无法取消',
    nextLabel: gap && next ? next.date + ' ' + next.range : '',
    total: duration(segments.reduce((n, s) => n + s.minutes, 0)),
  }
}
export type OrderCard = ReturnType<typeof project>
export function myBookings(rows: StoredBooking[], tab: OrderTab, now: number) {
  const mine = new Map<string, StoredBooking[]>()
  for (const row of rows) {
    if (row.ownerId !== localOwnerId || !row.submissionId) continue
    const group = mine.get(row.submissionId)
    if (group) group.push(row)
    else mine.set(row.submissionId, [row])
  }
  const cards = Array.from(mine, ([id, group]) => project(id, group, now))
  let delay = nextRefresh(now)
  for (const c of cards) if (c.canCancel) delay = Math.min(delay, c.deadline - now + 1)
  const history = tab === 'history',
    days = venueDays(now)
  const groups: { date: string; title: string; cards: OrderCard[] }[] = []
  for (const c of cards
    .filter((c) => c.history === history)
    .sort(
      (a, b) => (history ? b.start - a.start : a.start - b.start) || a.id.localeCompare(b.id),
    )) {
    let group = groups[groups.length - 1]
    if (!group || group.date !== c.date) {
      const prefix = c.date === days[0].date ? '今天 · ' : c.date === days[1].date ? '明天 · ' : ''
      const [year, month, day] = c.date.split('-')
      group = {
        date: c.date,
        title:
          prefix +
          (year === days[0].date.slice(0, 4) ? '' : year + '年') +
          Number(month) +
          '月' +
          Number(day) +
          '日',
        cards: [],
      }
      groups.push(group)
    }
    group.cards.push(c)
  }
  return { groups, delay }
}
