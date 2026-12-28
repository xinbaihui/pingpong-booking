<script setup lang="ts">
import { computed, ref } from 'vue'
import { time } from '../services/day-clock'
import type { BookingDetail } from '../services/booking-detail'
const props = defineProps<{
  detail: BookingDetail | null
  message: string
  retryable: boolean
  clock: number
  started: boolean
  busy: boolean
}>()
const disabledReason = computed(() => {
  if (props.detail?.status === 'CANCELLED') return '预约已取消。'
  if (props.busy) return '正在取消，请稍候。'
  if (props.detail && (props.started || props.clock >= props.detail.firstStart)) return '最早一段已开始，无法取消。'
  return ''
})
const emit=defineEmits<{ close: []; retry: []; cancel: [] }>()
const confirmation = ref<HTMLDialogElement | null>(null)
function submitCancellation(){
  confirmation.value?.close()
  emit('cancel')
}
const labels = { UPCOMING: '待使用', IN_USE: '使用中', ENDED: '已结束', CANCELLED: '已取消' }
const stamp = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
})
</script>
<template>
  <aside class="detail-panel" aria-labelledby="detail-title">
    <header>
      <h2 id="detail-title">整笔预约详情</h2>
      <button aria-label="关闭详情" @click="$emit('close')">×</button>
    </header>
    <p v-if="message" role="status">
      {{ message }} <button v-if="retryable" @click="$emit('retry')">重试</button>
    </p>
    <template v-else-if="detail">
      <b class="detail-status">{{ labels[detail.status] }}</b>
      <p class="detail-name">
        预约称呼 <strong>{{ detail.displayName }}</strong>
      </p>
      <h3>预约时段</h3>
      <ul>
        <li v-for="s in detail.segments" :key="s.date + '-' + s.courtId + '-' + s.startSlot">
          <span>{{ s.date }} · {{ s.courtId }}号台</span
          ><b>{{ time(600 + s.startSlot * 30) }} – {{ time(600 + s.endSlotExclusive * 30) }}</b>
        </li>
      </ul>
      <p class="detail-total">
        合计 <b>{{ detail.courtCount }} 张球台 · {{ detail.durationMinutes / 60 }} 小时</b>
      </p>
      <dl>
        <dt>订单编号</dt>
        <dd>{{ detail.bookingId }}</dd>
        <dt>提交时间</dt>
        <dd>{{ stamp.format(detail.createdAt) }}</dd>
      </dl>
      <span class="cancel-action" :class="{ disabled: disabledReason }"
        :tabindex="disabledReason ? 0 : undefined" :aria-describedby="disabledReason ? 'cancel-tip' : undefined">
        <button
          class="danger"
          :disabled="Boolean(disabledReason)" :aria-describedby="disabledReason ? 'cancel-tip' : undefined"
          @click="confirmation?.showModal()"
        >
          {{ busy ? '正在取消…' : '取消整笔预约' }}
        </button>
        <span v-if="disabledReason" id="cancel-tip" role="tooltip">{{ disabledReason }}</span>
      </span>
        <dialog ref="confirmation" aria-labelledby="confirm-title" @cancel="confirmation?.close()">
          <h3 id="confirm-title">确认取消整笔预约？</h3>
          <p>{{ detail.displayName }} · 以下全部时段将释放</p>
          <ul>
            <li v-for="s in detail.segments" :key="s.date + '-' + s.courtId">
              <span>{{ s.date }} · {{ s.courtId }}号台</span
              ><b>{{ time(600 + s.startSlot * 30) }} – {{ time(600 + s.endSlotExclusive * 30) }}</b>
            </li>
          </ul>
          <footer>
            <button autofocus @click="confirmation?.close()">保留预约</button
            ><button
              class="danger"
              @click="submitCancellation"
            >
              确认取消
            </button>
          </footer>
        </dialog>
    </template>
  </aside>
</template>
<style scoped>
.detail-panel {
  border-left: 1px solid #bdd0c6;
  padding: 24px;
  min-width: 0;
  background: white;
}
header,
.detail-total,
li {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}
h2 {
  font-size: 24px;
  margin: 0;
}
header button {
  border: 0;
  background: white;
  color: inherit;
  font-size: 26px;
}
.detail-status {
  display: inline-block;
  margin-top: 18px;
  background: #d9edd5;
  padding: 5px 12px;
  border-radius: 6px;
}
.detail-name,
.detail-total {
  padding: 20px 0;
  border-bottom: 1px solid #cedbd3;
}
.detail-name strong {
  margin-left: 20px;
}
h3 {
  font-size: 16px;
}
ul {
  list-style: none;
  margin: 0;
  padding: 0;
}
li {
  background: #ecf4eb;
  padding: 10px;
  border-radius: 5px;
  margin-bottom: 8px;
  flex-wrap: wrap;
}
.detail-total {
  border-top: 1px solid #cedbd3;
}
dl {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 6px 12px;
  font-size: 14px;
  color: #52665a;
}
dd {
  margin: 0;
  overflow-wrap: anywhere;
}
.danger {
  border: 1px solid #a13635;
  color: #982d2c;
  background: white;
  border-radius: 5px;
  padding: 8px 14px;
}
.danger:disabled {
  opacity: 0.5;
  pointer-events: none;
}
.cancel-action { display: inline-flex; position: relative; }
.cancel-action.disabled { cursor: not-allowed; }
.cancel-action [role="tooltip"] { display:none; position:absolute; bottom:calc(100% + 6px); left:0; z-index:2; width:max-content; background:#26392d; color:white; padding:5px 9px; border-radius:4px; font-size:13px; }
.cancel-action:hover [role="tooltip"], .cancel-action:focus-visible [role="tooltip"] { display:block; }
dialog {
  border: 1px solid #bccac1;
  border-radius: 10px;
  color: inherit;
  padding: 22px;
  min-width: min(340px, 80vw);
}
dialog::backdrop {
  background: #102d2066;
}
footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 18px;
}
</style>
