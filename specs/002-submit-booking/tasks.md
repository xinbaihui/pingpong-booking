# 002 选择时段并提交预约 · 实施任务清单

状态：已确认并完成验收。任务路径相对仓库根目录。依据为[已确认规格](spec.md)、[实施计划](plan.md)、[页面与提交契约](contracts/booking.md)及[验收步骤](quickstart.md)。三个故事均为 P1；完成全部故事后交付 002。

## 1. 工程基线

- [x] T001 使用 `package.json` 的现有检查入口验证 001 测试和构建基线，核对 `project.config.json` 能加载生成的小程序。保留已有本地数据，夹具使用隔离环境。

## 2. 共用本地数据基础

- [x] T002 在 `shared/schedule.ts` 扩展旧行、新行与快照的类型边界。字段依据[数据模型](data-model.md)：Snapshot.version、Snapshot.bookings、Booking.bookingId、Booking.date、Booking.courtId、Booking.startSlot、Booking.endSlotExclusive、Booking.state、Booking.submissionId、Booking.ownerId、Booking.createdAt。区分逐段标识和整笔标识，维持 001 网格的公开投影。
- [x] T003 在 `miniprogram/repositories/booking-repository.ts` 复用 001 校验，加载并保留完整快照，核对新组元数据一致性、区间和占用；保留合法旧行、取消状态、历史时长及扩展字段。缺键可新建，损坏或未知版本拒写。提供同步读取、校验后单次替换的本地写入口。
- [x] T004 在 `tests/booking-repository.test.ts` 验证缺键、旧快照追加、旧行与新组标识分域、扩展字段保留、非法组及未知版本拒写；确认 `tests/schedule.test.ts` 的 001 投影保持通过。

## 3. US1 · 选格并完成单台预约（P1，首个演示点）

独立验收：选择明天 1 号台 18:00 的一格时按钮置灰；补选 18:30 后可提交。完成弹窗返回日程，重新打开后仅对应两格新增占用。

- [x] T005 [P] [US1] 在 `miniprogram/services/booking-selection.ts` 实现按场馆日期和实体球台维护草稿、从两端增减格、生成摘要；拒绝选择过期或占用格、产生间隔、移除中间格。切换查看日期保留选择，同一台不能跨日拼段。
- [x] T006 [P] [US1] 在 `miniprogram/services/submit-booking.ts` 接入本地模拟用户、提交号与可注入时钟；用最新快照校验窗口、区间和占用，生成区间行并整笔保存。读写失败返回失败结果。写入前的读、检、写在同一同步调用内完成。
- [x] T007 [US1] 更新 `miniprogram/pages/booking/index.ts`、`index.wxml`、`index.wxss`，按设计稿实现绿色选中态、摘要、最低时长提示、按钮、提交中防连点和成功弹窗。成功后点完成清空草稿并刷新，失败时保留可核对的内容。
- [x] T008 [US1] 在 `tests/booking-selection.test.ts` 和 `tests/booking-page.test.ts` 验证端点增减、非法断段保留、换日返回、半小时禁提及单台成功流程；按 `specs/002-submit-booking/quickstart.md` 验证重开后的占用。

## 4. US2 · 临近开始提醒（P1）

独立验收：以 18:00 开始为例，17:00 整仍可直接提交，下一毫秒起提交前须提示整笔无法取消，18:00 整拒绝整笔提交。

- [x] T009 [P] [US2] 在 `miniprogram/utils/venue-time.ts` 复用场馆时区与时段边界计算最早开始时间、整笔截止及下一刷新时刻；在 `tests/venue-time.test.ts` 固定时钟验证截止前后、开始瞬间和跨日选择。
- [x] T010 [P] [US2] 在 `tests/booking-page.test.ts` 编写跨截止、隐藏再显示及跨午夜场景，验证用户尚未看到提醒时需要再次确认、旧草稿变更后原确认失效、失效格不能被静默略过。
- [x] T011 [US2] 在 `miniprogram/services/submit-booking.ts` 及 `miniprogram/pages/booking/index.ts`、`index.wxml` 接入截止提醒与再次确认；沿用生命周期计时器，校验覆盖整份草稿。提交时重新采样时钟，到达任一段开始时间则整笔失败并刷新。

## 5. US3 · 跨日双台整笔提交与失败恢复（P1）

独立验收：明天 1 号台一小时、后天 2 号台一个半小时，从任一日期点击预订，生成一笔 2.5 小时的预约。若另一日期有一格已被占用，两段均无新增占用。

- [x] T012 [P] [US3] 在 `miniprogram/services/booking-selection.ts` 与 `tests/booking-selection.test.ts` 完成双台选择和全日期摘要。验证每台至少两格、最多两台、合计八格可提交、尝试第九格或第三台时保留原选择；两台重叠时段分别计入时长。
- [x] T013 [P] [US3] 在 `miniprogram/services/submit-booking.ts`、`miniprogram/repositories/booking-repository.ts` 完成整笔复核与幂等处理。在最新快照中按用户和提交号先查成功结果，同号同参返回原预约、异参拒绝；新提交复核全部日期、台数、连续性、合计时长、提醒和每格占用，冲突返回具体区间，所有行只写回一次。
- [x] T014 [US3] 在 `miniprogram/pages/booking/index.ts`、`index.wxml`、`index.wxss` 展示全日期摘要和成功明细。点击预订传入全部选段，失败指出日期和球台并刷新；同一意图重试复用提交号，修改选择后更换提交号。
- [x] T015 [US3] 在 `tests/submit-booking.test.ts` 覆盖跨日成功、另一日期占用或过期、存储异常、同号重试及异参、确认后重试、相邻区间分次提交、同一用户分次订重叠时段的不同台。逐案核对整笔数量、逐段占用和原记录完整性。

## 6. 整体验收

- [x] T016 按 `package.json` 运行类型、Lint、格式、测试及干净构建，回归 001 四日只读网格、错误重试和生命周期行为；在 `specs/002-submit-booking/quickstart.md` 记录实际结果。
- [x] T017 按 `specs/002-submit-booking/quickstart.md` 在微信开发者工具隔离工程对照 `docs/design/booking.png` 验证单台、跨日双台、冲突恢复、重新打开与窄屏摘要可读性；留存验收截图和实际限制，按结果回填本清单。

## 依赖、并行与交付顺序

T001 → T002–T004 → US1 → US2 → US3 → T016–T017。故事共享预约页及提交入口，按故事分批集成。T005 与 T006 可并行，分别负责选格和保存；T009 与 T010 可并行，分别负责时间计算和页面场景；T012 与 T013 可并行，分别负责草稿限制和最终写入校验。各对任务完成后再接入对应页面。

US1 是首个可演示的最小闭环，使用距离开始超过一小时的时段。US2 补齐临界时间行为，US3 完成跨日期整笔成功、整笔失败和重试。最终按规格 FR-001 至 FR-004 及五条成功标准验收。
