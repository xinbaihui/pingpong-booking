# 后台 003 任务
## 准备与基础
- [X] T001 在 admin-web/tests/day-fixtures.mjs 提供提交时间和仍可查询的已取消预约样例。
## US1 核对整单
- [X] T002 [US1] 在 server-tests/admin-detail.cjs 固定时间验证 A01–A03 的字段、合计和状态边界。
- [X] T003 [US1] 在 cloudfunctions/adminBooking/detail.js 按 data-model.md 的 bookings.bookingId、bookings.state、bookings.createdAt、bookings.displayNameSnapshot、bookings.segments（date、courtId、startSlot、endSlotExclusive）投影并排序；在 auth.js、index.js 和 admin-web/tests/local-server.mjs 接入受保护查询。
- [X] T004 [US1] 在 admin-web/src/views/ScheduleView.vue 和 BookingDetail.vue 展示并列抽屉、同单高亮、完整时间与合计。
## US2 异常与离开
- [X] T005 [US2] 在 admin-web/src/views/ScheduleView.vue 处理关闭、切日、过期、取消后刷新、错误重试及迟到响应。
## 验收
- [X] T006 在 admin-web/tests/booking-detail.mjs 按 spec.md 的 A01–B03 运行浏览器场景，结果写入 quickstart.md。
