# 001 查看球台日程 · 实现任务

依据：[规格](spec.md)、[计划](plan.md)、[页面契约](contracts/schedule.md)。路径相对仓库根目录。复用当前工作区的小程序页面与项目配置；完成标记以实际验证结果为准。

## 1. 工程预览

- [x] T001 在 `package.json`、`package-lock.json`、`tsconfig.json` 和 `eslint.config.mjs` 配置 npm、TypeScript strict、微信类型、esbuild、Vitest 及项目约定的类型、Lint、格式、测试和构建入口。
- [x] T002 在 `scripts/build.mjs` 实现外部构建：先类型检查，再清理构建输出、按 app 与注册页面/组件入口编译 CommonJS、打入引用的 shared 代码，并按原路径复制小程序静态资源。
- [x] T003 核对 `project.config.json` 的 miniprogramRoot 指向 dist/miniprogram/，保留已有工程设置；从干净产物构建，导入仓库根目录，验证 `miniprogram/app.json` 的默认页面及样式在模拟器可见。

## 2. 共用基础

- [x] T004 [P] 在 `shared/schedule.ts` 定义营业配置、预约读取投影和公开网格状态类型，区分持久化记录和仅供页面展示的字段。
- [x] T005 [P] 在 `miniprogram/utils/venue-time.ts` 提供按北京时间转换自然日、日期加天和半小时边界的纯函数，调用方传入同一绝对时刻；用 `tests/venue-time.test.ts` 覆盖午夜、跨月及设备时区差异。

## 3. US1 · 查看今天（P1，最小可演示版本）

独立验收：固定 12 月 22 日 18:10，北京时间。1 号台预约 18:30–19:30 时，仅该台对应两格显示已预约；同台 19:30 空闲，18:00 已过期。

- [x] T006 [P] [US1] 在 `tests/booking-repository.test.ts` 构造缺键、已有空字符串、未知版本、读取异常、重复 ID、重叠与相邻预约的用例，断言异常数据不会被覆盖。
- [x] T007 [P] [US1] 在 `tests/schedule.test.ts` 写固定时钟用例，验证 110 格的次序、左右边界、不同球台、取消记录和过期优先级；覆盖恰好 10:00 与 21:00。
- [x] T008 [US1] 在 `miniprogram/repositories/booking-repository.ts` 实现单键只读加载与结构检查，依据[数据模型](data-model.md)的持久化边界 version、bookings 和预约投影 bookingId、date、courtId、startSlot、endSlotExclusive、state 逐字段校验，并检查有效记录间的冲突。区分缺键与损坏，允许扩展字段。
- [x] T009 [US1] 在 `miniprogram/services/schedule.ts` 组合时钟和 Repository，按[数据模型的页面投影](data-model.md)生成当前时刻、日期窗口、选中日期及按时间和球台排序的只读格子。查询失败传递错误，不输出未知日程。
- [x] T010 [US1] 更新 `miniprogram/pages/booking/index.ts`、`index.wxml` 和 `index.wxss`，默认加载今天，呈现五列网格、时间标题、图例、加载及错误重试状态；各格用文字或符号区分状态，保持只读。
- [x] T011 [US1] 按 `specs/001-view-schedule/quickstart.md` 在模拟器验证首次空数据、加载已有预约、重新打开后的恢复、损坏快照及修复后的重试，记录结果。测试样例只写入隔离环境。

## 4. US2 · 四日切换（P2）

独立验收：连续切换今天、明天、今天，日期栏与网格必须始终对应。午夜重新显示页面时日期窗口前移，旧日期失效则回到今天。

- [x] T012 [P] [US2] 在 `tests/date-selection.test.ts` 覆盖今天至未来三天、已失效日期回退、仍有效日期保留及跨月窗口。
- [x] T013 [P] [US2] 在 `tests/booking-page.test.ts` 用可控查询和时钟覆盖快速切换、旧成功或旧失败响应迟到、半小时边界刷新、隐藏/卸载清理及重新显示。
- [x] T014 [US2] 在 `miniprogram/services/schedule.ts` 接入可选日期，按窗口选定实际日期并过滤对应日程；每次查询只采样一次时钟。
- [x] T015 [US2] 在 `miniprogram/pages/booking/index.ts`、`index.wxml` 和 `index.wxss` 加入四日切换、当前选中态及请求序号；重试作用于当前日期，丢弃过时响应。
- [x] T016 [US2] 在 `miniprogram/pages/booking/index.ts` 的 onShow 重读快照，前台在下一营业时段边界或午夜刷新；onHide/onUnload 清理计时器并使进行中响应失效。
- [x] T017 [US2] 按 `specs/001-view-schedule/quickstart.md` 验证四日来回切换、无跨日预约串入、重新显示和跨午夜回退，用模拟器记录与固定时钟测试分别提供证据。

## 5. 整体验收

- [x] T018 对 `package.json` 中的检查入口依次执行 npm ci、类型、Lint、格式、测试、干净构建；依照 `specs/001-view-schedule/quickstart.md` 验证离线预览，记录实际运行结果、截图和环境限制。

## 依赖、并行与交付

工程预览 T001–T003 → 基础 T004/T005 → US1 → US2 → T018。US1 和 US2 共用预约页及查询服务，分阶段集成。两组可并行的故事测试分别为 T006/T007 和 T012/T013。T011 是今日只读网格的 MVP 演示点；T017 完成四日浏览。FR-001 对应 T005、T012–T017；FR-002/003 对应 T007–T011；FR-004/005 对应 T006、T008、T010–T011、T015–T017。

实际验证结果与任务实现差异见[验收记录](quickstart.md#实际验收结果)。
