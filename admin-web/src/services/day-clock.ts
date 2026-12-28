export function beijingDate(now: number) {
  return new Date(now + 8 * 3600000).toISOString().slice(0, 10)
}
export function shiftDay(date: string, n: number) {
  return new Date(Date.parse(date) + n * 86400000).toISOString().slice(0, 10)
}
export function time(minutes: number) {
  return [Math.floor(minutes / 60), minutes % 60].map((v) => String(v).padStart(2, '0')).join(':')
}
export function localMinutes(now: number) {
  return Math.floor(((now + 8 * 3600000) % 86400000) / 60000)
}
