import { ref } from 'vue'

type State = 'checking' | 'guest' | 'active' | 'offline' | 'logout-pending'
export const state = ref<State>('checking')
export const expired = ref(false)
const expiryKey = 'admin.expiry'
const pendingKey = 'admin.logout.pending'
let generation = 0
let timer: ReturnType<typeof setTimeout>

async function request(action: string, body?: object) {
  return fetch('/api/admin/' + action, {
    method: body ? 'POST' : 'GET',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  })
}

function activate(expiresAt: number) {
  localStorage.setItem(expiryKey, String(expiresAt))
  expired.value = false
  state.value = 'active'
  clearTimeout(timer)
  timer = setTimeout(check, Math.max(1000, expiresAt - Date.now()))
}

export async function check(background = false) {
  if (localStorage.getItem(pendingKey)) {
    state.value = 'logout-pending'
    return
  }
  const ticket = ++generation
  if (!background || state.value !== 'active') state.value = 'checking'
  try {
    const response = await request('session')
    const data = await response.json()
    if (ticket !== generation) return
    if (response.ok) activate(data.expiresAt)
    else if (response.status === 401) {
      const end = Number(localStorage.getItem(expiryKey))
      expired.value ||= data.code === 'EXPIRED' || (end > 0 && Date.now() >= end)
      localStorage.removeItem(expiryKey)
      state.value = 'guest'
    } else state.value = 'offline'
  } catch {
    if (ticket === generation) state.value = 'offline'
  }
}

export async function login(username: string, password: string) {
  const ticket = ++generation
  const response = await request('login', { username, password })
  const data = await response.json()
  if (ticket !== generation) return
  if (!response.ok)
    throw new Error(
      response.status === 401
        ? '账号或密码错误'
        : response.status === 429
          ? '尝试次数较多，请稍后再试'
          : '登录失败，请重试',
    )
  activate(data.expiresAt)
}

export async function logout() {
  ++generation
  clearTimeout(timer)
  expired.value = false
  state.value = 'logout-pending'
  localStorage.setItem(pendingKey, '1')
  try {
    const response = await request('logout', {})
    if (!response.ok) return
    localStorage.removeItem(expiryKey)
    localStorage.removeItem(pendingKey)
    state.value = 'guest'
  } catch {
    /* Keep the retry action available until revocation is confirmed. */
  }
}
window.addEventListener('storage', (event) => {
  if (event.key === pendingKey) {
    ++generation
    expired.value = false
    void check()
  }
})

export function sessionRejected(code: string) {
  ++generation
  clearTimeout(timer)
  const end = Number(localStorage.getItem(expiryKey))
  expired.value = code === 'EXPIRED' || (end > 0 && Date.now() >= end)
  localStorage.removeItem(expiryKey)
  state.value = 'guest'
}
