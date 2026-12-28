# PC 管理后台 001 · 单管理员登录、退出与会话

**状态**：任务清单已确认，本地实施与验收结果见 quickstart.md。依据：[已确认规格](spec.md)、[实施计划](plan.md)、[会话契约](contracts/session.md)、[数据模型](data-model.md)。以下路径均相对仓库根目录。验收使用日程骨架及无业务数据的受保护响应。

## 一、验证部署入口

- [ ] T001 在独立临时路径验证目标环境静态文件 HTTPS 读回、同源管理接口路由及 Cookie 设置与回传；清理探针，在 `specs/005-admin-login/quickstart.md` 记录环境、结果及阻塞项。若需付费、更换域名或托管路线，先提交评审。

## 二、共用基础

- [x] T002 在 `cloudfunctions/adminBooking/index.js` 建立独立管理入口，按契约限制操作和写请求来源，禁止缓存身份响应。按[数据模型](data-model.md)读取管理员配置的固定账号与加盐密码哈希，缺失时拒绝登录；日志排除密码和原始会话凭据。
- [x] T003 在 `cloudfunctions/adminBooking/store.js` 实现[管理会话及失败计数](data-model.md)共享存储：仅以凭据摘要定位会话，保存创建、绝对到期与撤销状态；按可信来源原子更新失败窗口，支持可控时钟与独立测试存储。

## 三、US1 · 登录（P1，A01–A04）

独立验收：无会话浏览器通过回车或按钮进入日程骨架；错误、断网及连续提交均不误报成功。

- [x] T004 [P] [US1] 在 `server-tests/admin-login.cjs` 验证正确凭据、缺失字段、统一错误反馈、并发失败计数、第 5 次失败后限速、窗口结束恢复与成功清零。
- [x] T005 [US1] 在 `cloudfunctions/adminBooking/login.js` 实现凭据校验和限速并接入入口。默认同一可信来源 10 分钟内连续失败 5 次后限至窗口结束；成功时签发安全随机会话，设置 Secure、HttpOnly、SameSite Cookie，按服务端登录时间确定 8 小时绝对到期时间。
- [x] T006 [P] [US1] 在 `admin-web/src/views/LoginView.vue` 按设计稿实现密码显隐、必填提示、回车与点击统一提交、加载防重和失败重试；账号或密码错误显示相同文案。
- [x] T007 [US1] 在 `admin-web/src/services/session.ts` 对接登录响应与网络故障，联通 LoginView 和现有日程骨架；按 A01–A04 验证首次进入流程。

## 四、US2 · 再次进入与过期（P1，B01–B03）

独立验收：有效会话刷新免登录；无凭据或已到期时，页面与直接查询均不能读取受保护内容。

- [x] T008 [P] [US2] 在 `server-tests/admin-session.cjs` 测试无会话、跨实例有效会话、到期前及恰满 8 小时的边界，验证普通查询不会延长绝对有效期。
- [x] T009 [US2] 在 `cloudfunctions/adminBooking/session.js` 实现可复用的逐请求校验，接入会话查询；按[契约](contracts/session.md)返回有效期或 401，区分可识别的到期状态。
- [x] T010 [US2] 在 `admin-web/src/router.ts` 和 `admin-web/src/services/session.ts` 完成进入、刷新、重获焦点与浏览器后退恢复时的核验；验证过程中遮蔽内容，网络故障允许重试。
- [x] T011 [US2] 在 `admin-web/src/views/LoginView.vue` 实现 B03：已确认会话到期才在表单上方显示“登录已过期，请重新登录”，成功后清除。首次访问、从未登录的直接访问和主动退出均不显示。覆盖 Cookie 已失效而客户端仍可识别先前会话到期的情形。

## 五、US3 · 共用电脑上的退出（P1，C01–C03）

独立验收：双标签页共用一个会话，退出后旧会话不可读；断网退出可以恢复并重试。

- [x] T012 [P] [US3] 在 `server-tests/admin-logout.cjs` 验证撤销、重复退出、另一实例重用旧凭据及撤销写入失败的响应。
- [x] T013 [US3] 在 `cloudfunctions/adminBooking/logout.js` 接入退出操作：确认撤销后清除 Cookie；重复退出安全完成，撤销失败返回可重试错误。
- [x] T014 [US3] 在 `admin-web/src/App.vue` 和 `admin-web/src/services/session.ts` 增加退出入口与待确认状态；立即遮蔽内容，断网提示重试。退出成功后清除状态、同步其他标签页，丢弃退出前发出但迟到的响应。

## 六、集成与交付

- [x] T015 在 `.github/workflows/ci.yml` 接入管理端构建、类型检查及新增的服务端会话用例，保留现有小程序检查。
- [x] T016 在 `specs/005-admin-login/quickstart.md` 记录独立测试环境浏览器实测：逐项核对 A01–C03，补测限速边界、退出时断网、双标签及后退恢复；记录实际结果和遗留问题。

## 依赖与并行安排

T001 确认部署路径；T002、T003 提供服务端基础。先交付 US1 的登录闭环作为内部 MVP，再完成 US2 的访问保护和 US3 的退出后联验。每组可并行编写测试与对应服务逻辑（T004/T005、T008/T009、T012/T013）；T006 可与后端并行。修改共用入口或会话客户端时顺序集成。三组验收均通过后再作为可用管理入口交付。

实现归档：登录、检查与撤销处理集中在 cloudfunctions/adminBooking/auth.js，共用安全边界；服务端边界测试集中在 server-tests/admin-auth.cjs。前端通过 App.vue 的状态守卫统一保护路由视图。
