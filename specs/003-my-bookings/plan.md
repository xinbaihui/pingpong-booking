# 003 我的预约 · 实施计划

**状态**　规格与计划均已确认。功能目录为 `003-my-bookings`，当前 Git 分支为 `main`。[功能规格](spec.md) · [页面设计稿](../../docs/design/my-bookings.png)

## 交付内容与技术环境

完善现有「我的预约」底部导航页。一次提交对应一张卡片，从 002 已保存的预约区间推导分组、状态和取消资格。用户确认取消时，重新检查整笔预约并一次保存全部变更。采用项目现有的微信原生页面、TypeScript strict、esbuild、微信本地存储和 Vitest。开发者工具导入仓库根目录并预览 dist/miniprogram。

## 实施顺序与代码边界

| 增量 | 代码位置 | 可独立复验的结果 |
| --- | --- | --- |
| US1 查看我的安排 | miniprogram/services/my-bookings.ts、miniprogram/pages/orders/index.{ts,wxml,wxss} | 复用 readSnapshot 和本地用户标识，按提交号归并。两日两台形成一张卡片，相邻的两次提交各占一张，重新进入时可见新预约。 |
| US2 状态与历史 | miniprogram/utils/venue-time.ts、上述查询服务与 orders 页面 | 历史按整笔最早一段的预约日期降序展示。以同一时间样本计算状态、下一段及取消截止。切换标签、跨午夜、前台跨过时段边界和从后台返回时，卡片分组与状态正确。 |
| US3 整笔取消 | miniprogram/services/cancel-booking.ts、miniprogram/repositories/booking-repository.ts、orders 页面 | 弹窗展示全部区间；确认时同步重读、复核并单写快照。回到预约页时复用 002 的 onShow 重读，只有目标整笔所占格子被释放。 |
| 回归与页面验收 | tests/、微信开发者工具隔离工程 | 固定时钟和故障注入验证边界；模拟器贯通创建、列表、取消、重开及重新预订。 |

## 章程核对

设计前已核对 PRD、已确认规格、技术设计、开发规范及项目章程草案。设计后核对：查询仅展示本人可归属的记录，复用单一快照，整笔取消及失败重试保留数据一致性，关键时间由可控时钟复验。无需新增依赖、存储迁移或云服务。当前的归属与并发保证限于单设备本地原型。

## 评审材料

[技术取舍](research.md) · [数据与状态规则](data-model.md) · [页面及取消契约](contracts/my-bookings.md) · [实现后的验收步骤](quickstart.md)
