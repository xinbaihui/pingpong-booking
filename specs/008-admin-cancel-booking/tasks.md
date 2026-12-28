# 实施任务
- [X] T001 在 server-tests/admin-cancel.cjs 构建事务回滚、幂等与开场边界样例。
- [X] T002 [US1] 在 cloudfunctions/adminBooking/cancel.js 按 data-model.md 的 bookings.state、bookings.segments、booking_days.cells 实现整单事务，在 index.js 与 admin-web/tests/local-server.mjs 接入读写适配。
- [X] T003 [US1] 在 admin-web/src/views/BookingDetail.vue 和 ScheduleView.vue 添加全段确认、等待及成功后刷新。
- [X] T004 [US2] 在 cloudfunctions/adminBooking/auth.js、detail.js 和详情页面处理会话、边界及失败重试。
- [X] T005 在 admin-web/tests/admin-cancel.mjs 验收 A01–B03，并将实际结果写入 quickstart.md。
