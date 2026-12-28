<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref } from 'vue'
import { fetchDay, type Day } from '../services/day'
import { beijingDate, shiftDay, localMinutes, time } from '../services/day-clock'
import { state, sessionRejected } from '../services/session'

import DetailPanel from './BookingDetail.vue'
import type { BookingDetail } from '../services/booking-detail'

const activeId = ref('')
const detail = ref<BookingDetail | null>(null)
const message = ref('')
const retryable = ref(false)
const busy = ref(false)
const started = ref(false)
async function cancelSelected() {
  const id = activeId.value
  if (!id || !detail.value || busy.value) return
  const ticket = detailSequence
  const current = () => ticket === detailSequence && state.value === 'active'
  busy.value = true
  try {
    const response = await fetch('/api/admin/booking/cancel', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingId: id }),
    })
    const data = await response.json()
    if (response.ok && state.value === 'active') refresh()
    if (!current()) return
    if (response.status === 401) {
      closeDetail()
      sessionRejected(data.code)
      return
    }
    if (response.status === 409) {
      started.value = true
      refresh()
      return
    }
    if (!response.ok) {
      message.value =
        response.status === 404
            ? '找不到这笔预约。'
            : '取消结果未确认，请重新核对详情。'
      retryable.value = true
      refresh()
      return
    }
    detail.value = data
  } catch {
    if (current()) {
      message.value = '取消结果未确认，请重新核对详情。'
      retryable.value = true
    }
  } finally {
    if (current()) busy.value = false
  }
}
let detailSequence = 0
function closeDetail() {
  ++detailSequence
  activeId.value = ''
  detail.value = null
}
async function openDetail(id: string) {
  started.value = false
  busy.value = false
  const ticket = ++detailSequence
  activeId.value = id
  detail.value = null
  message.value = '正在读取预约详情…'
  retryable.value = false
  const current = () => ticket === detailSequence && state.value === 'active'
  try {
    const response = await fetch('/api/admin/booking?bookingId=' + encodeURIComponent(id), {
      cache: 'no-store',
      credentials: 'same-origin',
    })
    const data = await response.json()
    if (!current()) return
    if (response.status === 401) {
      closeDetail()
      sessionRejected(data.code)
      return
    }
    if (response.status === 404) {
      message.value = '找不到这笔预约'
      refresh()
      return
    }
    if (!response.ok) throw Error('Unavailable')
    message.value = ''
    detail.value = data
    if (data.status === 'CANCELLED') refresh()
  } catch {
    if (current()) {
      message.value = '预约详情读取失败'
      retryable.value = true
    }
  }
}

const day = ref<Day | null>(null)
const selected = ref('')
const error = ref(false)
const loading = ref(true)
const clock = ref(Date.now())
let baseline = 0
let received = 0
let sequence = 0
let refreshTimer: ReturnType<typeof setInterval>
let clockTimer: ReturnType<typeof setInterval>
const minutes = computed(() => localMinutes(clock.value))
const timeline = computed(
  () =>
    day.value &&
    selected.value === beijingDate(clock.value) &&
    minutes.value >= 600 &&
    minutes.value < 1260,
)
function tick() {
  if (received) clock.value = baseline + performance.now() - received
}
async function load(date?: string, clear = false) {
  const ticket = ++sequence
  if (clear) {
    closeDetail()
    day.value = null
    selected.value = date ?? ''
  }
  error.value = false
  loading.value = true
  const current = () => ticket === sequence && state.value === 'active'
  try {
    const response = await fetchDay(date)
    const data = await response.json()
    if (!current()) return
    if (response.status === 401) {
      day.value = null
      sessionRejected(data.code)
      return
    }
    if (!response.ok) throw Error('Unavailable')
    selected.value = data.date
    day.value = data
    baseline = data.serverTime
    received = performance.now()
    tick()
  } catch {
    if (current()) error.value = true
  } finally {
    if (current()) loading.value = false
  }
}
function refresh() {
  void load(selected.value || undefined)
}
function move(n: number) {
  void load(shiftDay(selected.value, n), true)
}
onMounted(() => {
  void load()
  window.addEventListener('focus', refresh)
  refreshTimer = setInterval(refresh, 60000)
  clockTimer = setInterval(tick, 1000)
})
onBeforeUnmount(() => {
  ++sequence
  closeDetail()
  clearInterval(refreshTimer)
  clearInterval(clockTimer)
  window.removeEventListener('focus', refresh)
})
</script>
<template>
  <section class="day-page" :class="{ 'with-detail': activeId }">
    <div class="day-main">
      <nav class="day-nav" aria-label="日程日期">
        <h1>当日日程</h1>
        <button :disabled="!selected" aria-label="前一天" @click="move(-1)">‹</button>
        <time :datetime="selected">{{
          selected ? Number(selected.slice(5, 7)) + '月' + Number(selected.slice(8)) + '日' : '—'
        }}</time>
        <button :disabled="!selected" aria-label="后一天" @click="move(1)">›</button>
        <button class="today" @click="load(undefined, true)">今天</button>
      </nav>
      <div v-if="error" role="alert">
        日程读取失败。<span v-if="day">上次更新 {{ time(localMinutes(day.serverTime)) }}。</span
        ><button @click="refresh">重试</button>
      </div>
      <p v-else-if="loading" role="status">正在读取日程…</p>
      <div v-if="day" class="schedule-scroll">
        <div class="board">
          <div class="board-head">
            <strong>时间</strong><strong v-for="n in 5" :key="n">{{ n }}号台</strong>
          </div>
          <div class="day-body">
            <div class="hours">
              <span v-for="n in 12" :key="n" :style="{ top: ((n - 1) / 11) * 100 + '%' }">{{
                time(540 + n * 60)
              }}</span>
            </div>
            <div v-for="court in 5" :key="court" class="court" :aria-label="court + '号台'">
              <button
                v-for="s in day.segments.filter((s) => s.courtId === court)"
                :key="s.bookingId + '-' + s.startSlot"
                class="booking"
                :aria-pressed="s.bookingId === activeId"
                @click="openDetail(s.bookingId)"
                :style="{
                  top: (s.startSlot / 22) * 100 + '%',
                  height: ((s.endSlotExclusive - s.startSlot) / 22) * 100 + '%',
                }"
              >
                <b>{{ s.displayName }}</b><span
                  >{{ time(600 + s.startSlot * 30) }} –
                  {{ time(600 + s.endSlotExclusive * 30) }}</span
                >
              </button>
            </div>
            <div
              v-if="timeline"
              class="time-line"
              :style="{ top: ((minutes - 600) / 660) * 100 + '%' }"
            >
              <span>{{ time(minutes) }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
    <DetailPanel
      v-if="activeId"
      :detail="detail"
      :clock="clock"
      :busy="busy" :started="started"
      @cancel="cancelSelected"
      :message="message"
      :retryable="retryable"
      @close="closeDetail"
      @retry="openDetail(activeId)"
    />
  </section>
</template>
