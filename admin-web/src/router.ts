import { createRouter, createWebHashHistory } from 'vue-router'
import LoginView from './views/LoginView.vue'
import ScheduleView from './views/ScheduleView.vue'

export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/login', component: LoginView, meta: { title: '管理员登录' } },
    { path: '/schedule', component: ScheduleView, meta: { title: '当日日程' } },
    { path: '/:pathMatch(.*)*', redirect: '/login' },
  ],
})

router.afterEach((to) => {
  document.title = `${to.meta.title} · 场馆管理`
})
