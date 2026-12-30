<script setup lang="ts">
import { onMounted, onUnmounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { state, check, logout } from './services/session'
const route = useRoute()
const router = useRouter()
watch(
  [state, () => route.path],
  () => {
    if (state.value === 'active' && route.path !== '/schedule') void router.replace('/schedule')
    if (state.value === 'guest' && route.path !== '/login') void router.replace('/login')
  },
  { immediate: true },
)
function restore() {
  if (document.visibilityState === 'visible') void check(true)
}
onMounted(() => {
  void check()
  window.addEventListener('pageshow', restore)
  window.addEventListener('focus', restore)
  document.addEventListener('visibilitychange', restore)
})
onUnmounted(() => {
  window.removeEventListener('pageshow', restore)
  window.removeEventListener('focus', restore)
  document.removeEventListener('visibilitychange', restore)
})
</script>
<template>
  <header class="header">
    <span>🏓 场馆管理</span>
    <details v-if="state === 'active'">
      <summary>管理员</summary>
      <button @click="logout">退出</button>
    </details>
  </header>
  <main>
    <RouterView
      v-if="
        (state === 'active' && route.path === '/schedule') ||
        (state === 'guest' && route.path === '/login')
      "
    />
    <section v-else-if="state === 'logout-pending'" class="login">
      退出尚未确认 <button @click="logout">重试退出</button>
    </section>
    <section v-else-if="state === 'offline'" class="login">
      无法确认登录状态 <button @click="check()">重试</button>
    </section>
  </main>
</template>
