# 管理后台 002 · 管理员当日日程任务清单

**状态**　已确认；本地实施及验收完成。依据[已确认规格](spec.md)、[实施计划](plan.md)、[日程查询契约](contracts/day.md)和[验收指南](quickstart.md)。路径相对仓库根目录。三个故事均为 P1；[P] 表示该阶段内可并行。

## 阶段一 · 本地验收准备

- [X] T001 在 admin-web/tests/day-fixtures.mjs 准备隔离的日期、占用和订单样例，覆盖双台、同名相接、无称呼、跨日、空场及满排，提供可复位的北京时钟与取消后重订样例。

## 阶段二 · 共用基础

- [X] T002 [P] 在 cloudfunctions/adminBooking/auth.js 提取会话校验供日程和现有会话查询共用，保持对过期与撤销的区分；新增路由读取预约前必须通过校验。
- [X] T003 [P] 在 admin-web/src/services/day.ts 按 contracts/day.md 定义日程响应及查询方法，使用同源 Cookie、禁用缓存，区分正常空数组、401、非法日期与服务不可用。

## 阶段三 · US1 到场核对（MVP）

**独立验收**　A01–A06。在非北京时区登录，按台号、称呼和起止时间找到当天预约；已结束段仍可见，未登录或过期无法读取，查看过程只读。

- [X] T004 [P] [US1] 在 server-tests/admin-day.cjs 验证日程契约的字段白名单、缺日与读取失败、分批读全、占用不一致的有界重读、旧会话重放，以及拒绝访问时未读取订单。
- [X] T005 [P] [US1] 在 cloudfunctions/adminBooking/day.js 实现日程查询和投影。按[日程读模型](data-model.md)核对 booking_days._id、booking_days.cells、bookings.bookingId、bookings.state、bookings.segments[].date、bookings.segments[].courtId、bookings.segments[].startSlot、bookings.segments[].endSlotExclusive 及 bookings.displayNameSnapshot。按日去重取单、校验占用与段双向对应、排序；重读日表，发生变化或不一致时整次重试一次，仍不一致返回 503。
- [X] T006 [US1] 在 cloudfunctions/adminBooking/index.js 和 cloudfunctions/adminBooking/auth.js 接入 GET /api/admin/day，解析可选日期、省略时取北京今天，拒绝无效公历日期；实现限量分批主键读取，返回服务器时间及禁缓存响应。
- [X] T007 [US1] 在 admin-web/tests/local-server.mjs 接入同一查询与鉴权逻辑、隔离样例和测试时钟，拆分路径与查询参数，保持现有登录流程可用。
- [X] T008 [US1] 在 admin-web/src/views/ScheduleView.vue 与 admin-web/src/style.css 实现默认日程、设计稿页头、日期控件布局、五台半小时网格及预约块；按响应日期渲染，只读展示，区分首次加载、成功及失败。
- [X] T009 [US1] 在 admin-web/src/services/session.ts 和 admin-web/src/views/ScheduleView.vue 衔接日程 401、退出及过期反馈，立即清除预约并作废在途结果；按 specs/006-admin-day-schedule/quickstart.md 核验 A01–A06。

## 阶段四 · US2 翻日与全天占用

**独立验收**　B01–B04。逐日往返、回今天，读取空场、满排和跨日样例；营业起止点及其他日期的时间线表现与确认规则一致。

- [X] T010 [P] [US2] 在 admin-web/src/services/day-clock.ts 实现北京自然日加减及基于服务器时间和经过时间的分钟线定位，覆盖跨月、跨午夜与营业边界。
- [X] T011 [P] [US2] 在 admin-web/tests/day-navigation.mjs 编排 B01–B04 浏览器场景，用非北京时区、跨日订单、空满两日及 09:59、10:00、17:45、20:59、21:00 验证可见结果。
- [X] T012 [US2] 在 admin-web/src/views/ScheduleView.vue 和 admin-web/src/style.css 接通前一天、后一天与今天操作；切日清旧内容，按响应绘制所选日，营业中的北京今天显示按分钟更新的横线，离开页面清理时钟；运行 T011。

## 阶段五 · US3 刷新、竞态与恢复

**独立验收**　C01–C04。取消和重订反映到所选日；旧成功和旧失败都不能覆盖新日程；错误可重试且不会呈现为无预约。

- [X] T013 [P] [US3] 在 admin-web/tests/local-server.mjs 为隔离验收提供按日期延迟、失败和替换样例的控制能力，仅限本地测试。
- [X] T014 [P] [US3] 在 admin-web/src/views/ScheduleView.vue 实现 60 秒及重获焦点刷新、重试、同日旧数据的更新时间与错误提示；按所选日期、请求序号及会话有效性接纳结果；页面卸载清理监听与计时器。
- [X] T015 [US3] 在 admin-web/tests/day-refresh.mjs 用可控响应顺序执行 C01–C04，包括先成功后旧失败、先成功后旧成功、同日刷新失败、翻日失败、重试恢复，验证离开页面后不再刷新。

## 阶段六 · 整体验收

- [X] T016 在 specs/006-admin-day-schedule/quickstart.md 记录管理端构建、服务端回归和浏览器 A01–C04 的实际结果，附浏览器、样例日期、失败重测情况，并按 docs/design/admin-web-day.png 核对布局。
- [X] T017 在 specs/006-admin-day-schedule/quickstart.md 单列目标测试环境的同源路由、日期传参、会话 Cookie、401 和真实日程读取结果；未具备环境时记录具体阻塞及待验项。

## 依赖、并行与交付顺序

T001 → 基础 T002、T003 → US1 → US2 → US3 → 整体验收。US3 的定时刷新可先针对固定日期开发，竞态验收需接入 US2 的翻日操作。MVP 为完成基础和 US1，后续在同一页面上依次增加导航与刷新。预约称呼采集及后台 003 整笔详情各自独立交付。

| 故事 | 可并行示例 | 汇合条件 |
| --- | --- | --- |
| US1 | T004 服务端契约用例与 T005 日程投影 | T006 接线后运行契约验证；T007 完成后做页面联调。 |
| US2 | T010 日期与时间线计算、T011 浏览器验收脚本 | T012 接入页面后验证真实交互。 |
| US3 | T013 本地故障控制、T014 页面刷新逻辑 | T015 组合两者复现迟到响应。 |
