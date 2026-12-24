# 003 我的预约 · 实施任务清单

状态：已确认并完成本地验收。路径相对仓库根目录。[规格](spec.md) · [计划](plan.md) · [页面与取消契约](contracts/my-bookings.md) · [验收步骤](quickstart.md)。三个用户故事均为 P1。

## 1. 工程基线

- [x] T001 通过 `package.json` 的现有测试、构建入口核对 001/002 基线，确认 `miniprogram/app.json` 已注册 orders 标签页，准备隔离的模拟器验收工程。

## 2. 共用基础

- [x] T002 在 `shared/schedule.ts` 提取当前本地用户常量并让 `miniprogram/services/submit-booking.ts` 复用，保持原标识和旧记录可读。查询、取消均复用 `miniprogram/repositories/booking-repository.ts` 的 readSnapshot 完整校验。按[数据模型](data-model.md)保留 Snapshot.version、Booking.bookingId、Booking.createdAt 和扩展字段，未知版本或损坏快照拒绝操作。

## 3. US1 · 查看自己的预约（P1，首个演示点）

独立验收：通过 002 一次订两天两台共 2.5 小时，再单独提交一笔相邻预约。首次进入「我的预约」只显示本人的两张卡片，跨日卡中两段齐全。

- [x] T003 [P] [US1] 在 `tests/my-bookings.test.ts` 构造跨日双台、分次相邻、他人及无归属旧行；断言归组、逐段时长、总时长、首段日期分组与待使用排序。
- [x] T004 [P] [US1] 在 `miniprogram/services/my-bookings.ts` 生成列表投影，依据[数据模型](data-model.md)的 Booking.ownerId、Booking.submissionId 筛选本人并归并；用 Booking.date、Booking.courtId、Booking.startSlot、Booking.endSlotExclusive 排列并展示每段，按台累加时长，保留整笔标识。
- [x] T005 [US1] 在 `miniprogram/pages/orders/index.ts`、`miniprogram/pages/orders/index.wxml`、`miniprogram/pages/orders/index.wxss` 按 `docs/design/my-bookings.png` 实现默认待使用、日期标题、卡片与跨日明细；onShow 重读，缺记录显示空态，失败显示可重试错误并禁用旧卡片操作。

## 4. US2 · 查看状态与历史（P1）

独立验收：跨日卡在首段结束、次段开始、末段结束三个时刻依次显示待使用、使用中、已结束；历史页按首段预约日期降序显示。

- [x] T006 [P] [US2] 在 `tests/my-bookings.test.ts` 用固定时钟验证重叠与间隔、单段起止瞬间、未来已取消优先归历史；打乱创建顺序，断言历史日期组为 24、22、20 日，跨日整笔仅出现一次。
- [x] T007 [P] [US2] 在 `miniprogram/services/my-bookings.ts` 复用 `miniprogram/utils/venue-time.ts` 推导各段半开区间、下一段和截止时刻。按[数据模型](data-model.md)的 Booking.state 优先处理整组已取消；对全部现存历史组按首段预约日期降序，组内按计划稳定排序。
- [x] T008 [US2] 在 `miniprogram/pages/orders/index.ts`、`miniprogram/pages/orders/index.wxml`、`miniprogram/pages/orders/index.wxss` 接入历史标签和四种状态，间隔期突出下一段日期及时间并说明不可取消。维护单个前台计时器，覆盖场馆午夜、时段边界及截止后首毫秒；隐藏或卸载清理，刷新和重试保留当前标签。
- [x] T009 [US2] 在 `tests/orders-page.test.ts` 验证跨午夜分组、跨截止刷新、隐藏再显示、标签空态、读取异常与修复后重试，核对状态文字与取消入口同步变化。

## 5. US3 · 整笔取消（P1）

独立验收：对明天一小时和后天一个半小时组成的一笔预约，在截止整确认后历史中只出现一张已取消卡，两天共五格释放；超过截止、点保留或写失败时释放零格。

- [x] T010 [P] [US3] 在 `tests/cancel-booking.test.ts` 准备独立存储和时钟，覆盖截止整及下一毫秒、未归属或他人请求、读写失败、重复取消、取消后重订再重放旧请求。核对写入次数、其他行和扩展字段。
- [x] T011 [P] [US3] 在 `miniprogram/services/cancel-booking.ts` 通过 readSnapshot 同步重读最新快照，复核当前用户、提交号、整组状态及确认时刻；本人已取消则幂等返回，符合条件时仅把目标组全部行置为 CANCELLED 并写回一次，失败返回可区分的结果。
- [x] T012 [US3] 在 `miniprogram/pages/orders/index.ts`、`miniprogram/pages/orders/index.wxml`、`miniprogram/pages/orders/index.wxss` 展示最晚取消时间、不可取消原因及整笔确认弹窗。点保留不写入；确认期间防连点，成功保存再提示并刷新，超时或失败显示原因并恢复可操作状态。
- [x] T013 [US3] 在 `tests/orders-page.test.ts` 验证弹窗逐段明细、保留操作及弹窗打开后跨截止；结合 `miniprogram/services/schedule.ts` 核对整笔取消只释放目标组，后续新预约占用正常。

## 6. 整体验收

- [x] T014 按 `package.json` 运行类型、Lint、格式、测试与干净构建，回归 001 日程和 002 创建、持久化及提交重试，按 `specs/003-my-bookings/quickstart.md` 记录结果。
- [x] T015 按 `specs/003-my-bookings/quickstart.md` 在微信开发者工具走通创建、切换标签、取消、重开和重新预约，对照 `docs/design/my-bookings.png` 检查跨日卡片、历史排序、确认弹窗及日程占用。留存实际截图，区分模拟器结果与固定时钟结果。

## 依赖、并行与交付

T001 → T002 → US1 → US2 → US3 → T014、T015。US1 是首个可独立演示的增量；US2、US3 复用卡片投影与同一页面，按阶段集成。各阶段内部，T003/T004、T006/T007、T010/T011 分别可并行编写测试与对应服务。FR-001 由 US1 验收；FR-002 由 US1、US2 验收；FR-003、FR-004 由 US3 及最终回归验收。
