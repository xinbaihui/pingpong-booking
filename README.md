# pingpong-booking
单场馆乒乓球台预约微信小程序。当前页面在微信开发者工具中通过 CloudBase 预约 API 读写共享日程。

## 项目文档

- [面试复盘：开发流程、部署关系与预订架构图](docs/INTERVIEW-RECAP.md)

- [004 CloudBase 服务端 API、部署与验收](specs/004-booking-api/README.md)

- [V1.0 需求文档](docs/PRD-V1.0.md)
- [V1.0 技术架构与系统设计（待 Review）](docs/TECH-DESIGN-V1.0.md)
- [开发规范](docs/CONVENTIONS.md)
- [项目章程（Spec Kit Constitution 评审稿）](.specify/memory/constitution.md)
- [预约页设计稿](docs/design/booking.png)
- [我的预约设计稿](docs/design/my-bookings.png)
- [Codex 模型选择与配置](AGENTS.md)
- [TODO](TODO.md)

## SDD 工作流

项目规范和技术设计评审通过后，再启动 Spec Kit。届时 Codex 根据 PRD 起草功能规格和可验证的验收场景，由项目负责人评审业务边界。每个功能在 `specs/` 下用 `spec.md` 记录行为、`plan.md` 记录技术选择、`tasks.md` 对应实现与验证任务。实现后用测试和微信开发者工具逐项验收；业务规则变化时同步更新规格。
