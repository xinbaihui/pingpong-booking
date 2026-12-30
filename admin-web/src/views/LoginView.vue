<script setup lang="ts">
import { ref } from 'vue'
import { expired, login } from '../services/session'
const username = ref('admin'),
  password = ref('')
const visible = ref(false),
  busy = ref(false),
  error = ref('')
async function submit() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    await login(username.value, password.value)
  } catch (e) {
    error.value = e instanceof TypeError ? '网络异常，请重试' : (e as Error).message
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <section class="login">
    <h1>管理员登录</h1>
    <p v-if="expired" role="status">登录已过期，请重新登录</p>
    <form @submit.prevent="submit">
      <label for="account">管理员账号</label>
      <input id="account" v-model="username" autocomplete="username" required />
      <label for="password">密码</label>
      <div class="password">
        <input
          id="password"
          v-model="password"
          :type="visible ? 'text' : 'password'"
          placeholder="请输入密码"
          autocomplete="current-password"
          required
        />
        <button type="button" @click="visible = !visible">{{ visible ? '隐藏' : '显示' }}</button>
      </div>
      <p v-if="error" role="alert">{{ error }}</p>
      <button class="submit" :disabled="busy">{{ busy ? '登录中…' : '登录' }}</button>
    </form>
  </section>
</template>
