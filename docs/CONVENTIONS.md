# 开发规范

状态：v1.1（2026-12-22，待 Review）

适用范围：pingpong-booking 小程序工程  
上游依据：[V1.0 技术方案](TECH-DESIGN-V1.0.md)、[V1.0 需求文档](PRD-V1.0.md)

本文件定义开发、测试、代码评审和交付约定。[PRD](PRD-V1.0.md) 定义业务需求，[技术方案](TECH-DESIGN-V1.0.md) 定义架构与接口，[项目章程草案](../.specify/memory/constitution.md) 定义长期工程原则。发生冲突时先核对并修订对应的上游规格，再实现代码。外部参考及选用情况见第 0 节。

## 0. 外部成熟规范及项目采用方式

以下为业界常用、有公开文档且能够结合本项目实施的规范及工具链。外部规范的示例、语言和工具版本以官方文档为准。

| 领域 | 成熟规范或实践 | 本项目采用方式 |
| --- | --- | --- |
| 规格驱动开发 | [GitHub Spec Kit](https://github.github.com/spec-kit/reference/agentic-sdd.html) | 采用 Constitution、Specify、Plan、Tasks、Implement、Converge 流程，按需使用 Clarify 和 Checklist |
| TypeScript 代码风格 | [Google TS/JS Style Guide](https://google.github.io/styleguide/tsguide.html) | 采用清晰命名、显式边界类型、模块化和注释原则，格式由 Prettier 统一 |
| JavaScript 代码风格 | [Airbnb JavaScript Style Guide](https://github.com/airbnb/javascript) | 参考可读性和语言用法，暂不整体继承其规则集 |
| 类型安全 | [TypeScript strict](https://www.typescriptlang.org/tsconfig/strict.html)、[typescript-eslint](https://typescript-eslint.io/users/configs/) | 采用 Strict 模式、推荐 Lint 规则并按项目启用必要的类型感知规则 |
| 跨编辑器与格式 | [EditorConfig](https://editorconfig.org/)、[Prettier](https://prettier.io/docs/integrating-with-linters) | UTF-8、LF、文件末尾换行、统一缩进及格式，将格式化和静态检查职责分开 |
| Python 代码风格 | [PEP 8](https://peps.python.org/pep-0008/)、[Ruff](https://docs.astral.sh/ruff/) | 若后端选择 Python，则采用 PEP 8、Ruff lint/format、显式类型标注 |
| 分支协作 | [GitHub Flow](https://docs.github.com/en/get-started/using-github/github-flow) | 短生命周期分支、PR 评审、主分支可用、合并后清理分支 |
| 提交及版本 | [Conventional Commits 1.0](https://www.conventionalcommits.org/en/v1.0.0/)、[SemVer 2.0](https://semver.org/) | 统一提交语义；按兼容性变更确定代码发布版本 |
| 代码评审 | [Google Engineering Practices](https://google.github.io/eng-practices/review/reviewer/looking-for.html) | 关注设计、正确性、可读性、复杂度、测试和文档 |
| 行为验收 | [Cucumber Gherkin](https://cucumber.io/docs/gherkin/reference/) | 用 Given/When/Then 描述可观察行为；测试执行采用现有测试框架 |
| 质量测试 | [Vitest](https://vitest.dev/guide/)、[pytest](https://docs.pytest.org/en/stable/) | 前端和 TS 模块用 Vitest；Python 后端若采用则用 pytest |
| API 契约 | [OpenAPI Specification](https://spec.openapis.org/oas/latest.html) | 若后端选 HTTP REST，维护机器可读接口契约；云函数路线维护类型契约与示例 |
| API 安全 | [OWASP API Security Top 10](https://owasp.org/projects/api-security-project)、[OWASP ASVS](https://asvs.owasp.org/) | 选取身份、对象级权限、输入校验、敏感数据、资源消耗等适用控制 |
| 交互和可访问性 | [WCAG 2.2](https://www.w3.org/TR/WCAG22/) | 参考对比度、可辨识状态、点击目标、错误反馈等原则，按小程序能力验证 |

这些规则为本项目的适用子集，具体实施细节以下文为准。WCAG、OWASP ASVS 用作选取适用控制的参考，未经完整审计不声称达到整套认证或合规等级。

## 1. 技术栈与工具链

| 类别 | 选型 | 说明 |
| --- | --- | --- |
| 小程序语言 | TypeScript，`strict: true` | 应用代码避免 `any`；未知数据用 `unknown` 并收窄 |
| 类型声明 | `miniprogram-api-typings` | 微信 API 的官方类型包 |
| 代码检查 | ESLint + `typescript-eslint` 推荐规则集 | 不引入 Airbnb 等大型规则集，避免为规则而规则 |
| 格式化 | Prettier | 2 空格缩进、单引号、无分号、行宽 100、LF 换行 |
| 单元测试 | Vitest | 时间规则、状态计算、数据层必须可测 |
| 跨编辑器配置 | EditorConfig | UTF-8、LF、末尾换行、缩进按语言 |
| 提交检查 | husky + lint-staged + commitlint | 提交前自动 lint/format，并校验提交信息格式 |

ESLint 负责静态代码质量检查，Prettier 负责格式。可使用 eslint-config-prettier 关闭可能冲突的格式规则。

前端依赖通过 npm 管理，提交 package-lock.json，CI 使用 npm ci。依赖版本和 Node.js 版本在工具链初始化时确定。正式后端语言与部署路线仍待决策。若确认 Python，采用 PEP 8、Ruff（lint/format）、pytest、类型检查工具（例如 mypy）和锁定依赖的 pyproject.toml；若确认 Node.js，沿用 TypeScript 工具链。

实现阶段配置对应的自动检查脚本，使用统一入口：

| 命令 | 职责 |
| --- | --- |
| npm run typecheck | 正常构建范围的 TypeScript 类型检查 |
| npm run lint | ESLint 检查 |
| npm run format:check | Prettier 格式检查 |
| npm test | 自动化测试的非交互式执行 |
| npm run build | 按[技术设计](TECH-DESIGN-V1.0.md#已确认的小程序编译方案)从源码生成完整的 dist/miniprogram/，供微信开发者工具加载 |

本处为工具链约定，实际脚本与配置在工程初始化任务中落实，不能在尚未配置时声称执行通过。

## 2. 目录结构

沿用技术方案第 9 节，本地存储阶段按下面裁剪：

```text
pingpong-booking/
├── miniprogram/
│   ├── pages/            # 页面，一页一目录，kebab-case
│   ├── components/       # 自定义组件，一组件一目录
│   ├── services/         # 业务服务：调用数据层、处理错误、维护请求状态
│   ├── repositories/     # 数据层：本阶段封装 wx.setStorageSync，后续替换为云函数
│   ├── utils/            # 纯函数：时间、格式化、ID 生成
│   ├── config/           # 营业规则等常量（对应技术方案 4.2 节）
│   └── app.ts / app.json / app.wxss
├── shared/               # 前后端共享的接口类型与常量
├── tests/
├── specs/               # Spec Kit 功能规格与计划
├── docs/
├── project.config.json
├── package.json
└── README.md
```

- `cloudfunctions/` 在接入云开发后再创建，目录结构按技术方案第 9 节。
- 页面和组件**不得**直接调用 `wx.setStorage*`，必须经过 `repositories/`。这是为了本地存储切到云端时只改一处。
- `shared/` 只放 TypeScript 共享类型和常量。若后端选 Python，则通过接口契约同步类型及规则，避免假定可以直接共享 TS 运行时代码。

## 3. 命名规范

| 对象 | 规则 | 示例 |
| --- | --- | --- |
| 目录、文件 | 全小写 kebab-case | `booking-grid/`、`date-utils.ts` |
| 变量、函数 | camelCase，动词开头 | `selectedSlots`、`buildSchedule()` |
| 类型、接口、类、组件名 | PascalCase | `Booking`、`BookingGrid` |
| 常量 | UPPER_SNAKE_CASE | `SLOT_MINUTES`、`MAX_ADVANCE_DAYS` |
| 布尔值 | `is/has/can/should` 前缀 | `canCancel`、`isOccupied` |
| 事件处理函数 | `on` + 对象 + 动作 | `onSlotTap`、`onDateChange` |
| WXSS 类名 | kebab-case，BEM 简版 | `.booking-grid__cell--occupied` |
| 组件 `usingComponents` 键 | PascalCase | `"BookingGrid": "/components/booking-grid/index"` |
| 本地存储键 | `pp:<模块>:<版本>:<标识>` | `pp:booking:v1:2026-12-22` |

枚举值与接口 `action` 名称沿用技术方案：`ACTIVE` / `CANCELLED`、`getSchedule` / `createBooking` / `listMyBookings` / `cancelBooking`。

## 4. 代码规则

### 4.1 分层

- **页面只做三件事**：渲染数据、转发事件、显示提示。业务判断放 `services/`，数据读写放 `repositories/`。
- `utils/` 中的函数必须是纯函数，不访问 `wx`、不读全局状态，便于单测。
- 营业规则由一份经确认的规格定义，当前本地阶段集中在 `config/`，接入后端后服务端规则为最终依据，前端使用服务端配置。前后端不得分别定义彼此冲突的值。
- 外部数据先做类型及结构校验，通过边界后再传给领域逻辑。跨模块的公开方法提供明确的参数、返回值和错误语义。
- 优先直接表达业务规则、复用现有实现。只有存在实际复用需求或明确模块边界时才提取抽象。
- 注释解释约束、边界或设计原因。删除废弃代码、无效注释和无用依赖。

### 4.2 状态与渲染

- `setData` 只传变化的字段，使用路径写法：`this.setData({ 'schedule.3.slots[5]': state })`，禁止整页对象反复覆盖。
- 单次 `setData` 数据量控制在 100KB 以内。
- WXML 内不写业务判断，复杂条件先在 JS 中算成布尔字段再绑定。
- 页面隐藏时的定时器（如倒计时）必须在 `onHide` 清理，`onShow` 重建，`onUnload` 同样清理。
- 日期快速切换时，旧请求的响应不能覆盖当前选中日期。提交预约和取消时防止重复点击，任意成功或失败都必须结束加载状态。
- 查询失败保留明确的错误和重试状态。不存在的数据与请求失败使用不同处理方式。

### 4.3 时间

- 存储和计算统一使用 **Epoch 毫秒**（`number`），只在展示时格式化。
- 场馆日期按 `Asia/Shanghai` 计算，格式 `YYYY-MM-DD`。
- 禁止用客户端时间做业务判定；本阶段本地存储以设备时间为准，接入云端后改为服务端 `serverNow`。

### 4.4 错误处理

- `repositories/` 的方法不得吞掉异常，统一向上抛出带 `code` 的错误对象，`code` 取值沿用技术方案 5.3 节。
- `services/` 负责把错误码翻译成用户提示，并决定是否刷新数据。
- 异步调用必须处理失败分支，禁止空 `catch`。

### 4.5 样式

- 尺寸用 `rpx`，设计稿按 750 宽换算；1px 边框可用 `px`。
- 颜色、间距、圆角通过 `app.wxss` 中的 CSS 变量统一定义，页面不写裸色值。

### 4.6 一致的页面体验

- 沿用已确认设计的绿、白、灰配色和底部导航。实际布局按 5 张球台、22 个时段制作。
- 选择、已预约、已过期及取消限制应可通过文字、勾选、禁用态等方式识别，不能仅依赖颜色。
- 交互控件尽量采用不小于 44 CSS 像素等效的点击目标，文字和关键控件具有足够对比度。网格密集时允许滚动和明确的固定标题，避免压缩文字及交互目标。
- 页面覆盖加载、空列表、失败、提交中、成功和禁用状态。禁止将查询失败显示为可预约。
- 取消等影响预约状态的操作需明确显示完整区间，并在临近取消截止时实时更新提示。

## 5. 数据层约定（本地存储阶段）

已确认开发阶段使用微信小程序本地存储，无需开通云环境或付费服务。接口形状与技术设计中的业务契约一致。Repository 负责隔离本地存储实现，便于后续接入正式后端。云端具体持久化结构随架构评审结果确定。

1. `repositories/booking-repository.ts` 暴露与云函数一致的四个方法：`getSchedule`、`createBooking`、`listMyBookings`、`cancelBooking`，入参与返回结构按技术方案第 5 节。
2. `Booking` 记录字段与技术方案 4.4 节一致（`requestId`、`courtId`、`date`、`startSlot`、`endSlotExclusive`、`state`、`createdAt` 等）。
3. 保留 `requestId` 幂等逻辑：同一 `requestId` 重复提交返回原记录，不产生第二笔。
4. 推荐使用一个版本化快照键 `pp:booking:v1:all` 保存预约记录，按日期及球台派生网格和列表。一次创建或取消只提交一次完整快照，避免两份独立存储在中途失败时出现数据不一致。若后续数据量扩大再评估带恢复机制的分块存储。存储失败须保留旧快照并返回错误，不能提前展示成功。
5. 预约状态不落库，由 `state` + 当前时间实时推导（技术方案 4.4 节状态表）。
6. 所有键带 `v1` 版本号；模型变更时升版本号并提供迁移函数，不原地改旧数据。
7. 在 README 中说明本地数据仅用于当前设备原型，跨设备共享及真实用户并发不在本地阶段可验证。数据清理仅作用于应用自己的 `pp:` 键。
8. 存储读取、解析或迁移失败需要明确反馈，禁止将损坏预约数据默认为空闲或覆盖已有记录。

## 6. Git 协作规范

### 6.1 分支

采用 **GitHub Flow**：

- `main` 始终可编译、可预览，受保护，禁止直接 push。
- 所有改动从 `main` 拉短生命周期分支，命名 `<type>/<简述>`，如 `feat/booking-grid`、`fix/cancel-deadline`。Codex 创建的分支默认带 `codex/` 前缀，使用 Spec Kit 时保留功能 ID 与规格的映射。
- 合并后立即删除分支。

### 6.2 提交信息

采用 **Conventional Commits**：

```text
<type>(<scope>): <subject>
```

- `type` 可选 `feat`、`fix`、`docs`、`refactor`、`test`、`chore`、`style`、`build`、`ci`、`perf`
- `scope`：`booking`、`orders`、`grid`、`storage`、`docs` 等
- `subject`：祈使句，不超过 50 字符，不加句号
- 示例：`feat(booking): 支持连续时段选择`、`fix(storage): 修复取消后索引未同步`

破坏性变更在页脚加 `BREAKING CHANGE:` 说明，也可使用 `!` 标记。

代码版本采用 SemVer（MAJOR.MINOR.PATCH），依公开兼容性确定版本增量；例如兼容修复 1.0.1、兼容新增 1.1.0、破坏性变更 2.0.0。产品需求文档的版本与软件发布版本分别管理。

### 6.3 忽略清单

`.gitignore` 必须包含：`node_modules/`、`dist/`、`miniprogram_npm/`、`.DS_Store`、`project.private.config.json`、`*.local`。其中 `project.private.config.json` 含个人配置，不应提交。还须忽略真实环境凭证文件（如 .env、.env.local、密钥文件）、Python 虚拟环境及测试缓存。允许提交无真实值的 .env.example 模板。忽略规则不能自动移除已被 Git 跟踪的文件，应在首次工程提交前核对暂存区。

### 6.4 合并前检查

- 开发者工具编译无报错
- `npm run typecheck`、`npm run lint`、`npm run format:check` 与 `npm test` 通过
- 模拟器自测通过本次改动涉及的页面
- PR 描述写清改了什么、为什么、怎么验证

### 6.5 PR 与 CI

- 每个 PR 聚焦一个功能或修复，关联规格 ID。说明变更内容、原因、验证结果及未解决的限制；页面改动附模拟器截图或验收记录。
- Review 检查业务正确性、错误及边界路径、模块职责、权限、并发一致性和测试是否覆盖规格。发现缺陷先修正行为并补充回归测试。
- CI 在工程初始化后使用 lockfile 安装，运行类型、Lint、格式、测试和可执行的构建检查。WeChat 模拟器与真机体验按功能需要单独验证。
- 不跳过失败检查、不将测试标注明确缺陷为通过。确有环境限制时记录原因和替代验证，不能声称未执行的检验已完成。
- 保护主分支通过远端仓库能力配置。分支保护和 CI 状态以实际配置为准。

## 7. 文档维护

- 需求变更改 `PRD`，架构与接口变更改 `TECH-DESIGN`，代码约定变更改本文件。
- 技术方案第 12 节的 Review 决策项确认后打勾，并在对应章节更新。
- 新增待办写入 `TODO.md`，完成后勾选并保留记录。
- 项目已选择 GitHub Spec Kit。按照 Constitution -> Specify -> Plan -> Tasks -> Implement -> Converge 推进，按需补充 Clarify 和 Checklist。详见 [SDD 开发流程](../README.md#sdd-工作流)。
- 规格定义行为及验收，计划给出实现方案，任务落实到可验证的工作项。变更涉及产品规则或架构时同步对应规格和测试。
- 用户评审的自定义规格质量清单由评审者确认，代码测试和功能任务完成则由实施者提供证据。已经明确的行为无需反复确认。

## 8. 一次改动算"完成"的标准

1. 类型检查、lint、测试全部通过。
2. 开发者工具模拟器中可复现预期行为，无控制台报错。
3. 涉及业务规则的改动有对应单元测试。
4. 提交信息符合第 6.2 节，分支按第 6.1 节合并。

## 9. 测试与验收标准

### 9.1 测试分层

| 类型 | 内容 | 工具或方式 |
| --- | --- | --- |
| 单元测试 | 时段转换、预约区间、取消时限和状态推导 | Vitest；Python 后端采用 pytest |
| 组件及交互验证 | 网格选择、按钮可用状态、错误消息、页面刷新 | 自动化可行处使用组件测试，其余在开发者工具验证 |
| Repository 集成测试 | 幂等、持久化失败、损坏数据、取消后的状态一致性 | 隔离存储模拟或独立测试环境 |
| 正式后端集成测试 | 真实 PostgreSQL 或已确认数据库的约束、事务、权限和竞争 | 独立测试库，真实并发场景 |
| 端到端验收 | 选择日期、预约、查询记录、取消并验证网格 | 模拟器及上线前真机验证 |

涉及核心业务规则时建议测试先行，先建立能失败的业务验收或回归用例，再实现并验证。测试以可观察结果为断言，避免依赖内部函数调用次数等不稳定实现细节。

时间相关测试可注入固定时钟，避免依赖本机日期或等待真实时间。用例独立运行，数据之间不共享可变状态。

### 9.2 必须有验收证据的场景

| 类别 | 重点边界 |
| --- | --- |
| 日期 | 今天至未来 3 天、午夜切换、过去日期 |
| 时段 | 10:00–21:00、30 分钟粒度、1 小时起订、非连续不可提交 |
| 预约 | 已预约冲突、独立相邻预约、同一人同刻多台 |
| 取消 | 整单取消、截止时刻整允许、超过截止时刻拒绝、重复取消 |
| 持久化 | 请求幂等、写入异常、失败不得残留部分占用 |
| 正式后端 | 并发预约、取消与重新预约竞争、他人预约权限隔离 |

本地原型作为交互与业务规则验证。真实并发、共享和身份安全在正式后端阶段必须单独验收。

不设任意全局覆盖率数值作为首版门槛，以规格中的关键场景全部有对应验收证据为准。后续可根据测试基线设置有实际意义的覆盖目标。

## 10. 安全与数据保护

结合 OWASP API Security Top 10 与 ASVS 适用控制：

- 服务端从可信身份上下文或会话读取用户身份。查询及取消预约须检查记录所有者。
- 客户端传输的 userId、时段状态、日期或服务端时间提示均需服务端重新校验。参数必须限制类型、合法范围、长度，禁止任意字段更新。
- 全部占用和预约记录更新需由服务端事务保障；检查与写入之间的竞争由数据库约束或事务控制。
- 重试使用稳定请求 ID，限制无效重复请求。服务端按服务容量设置合理的速率及分页上限。
- PostgreSQL 路线采用参数化 SQL 或 ORM 安全绑定变量，不拼接用户输入。
- 正式环境使用受控加密通信和经过部署配置的密钥。不在小程序包或日志中暴露 AppSecret、会话密钥、数据库凭证、用户 OPENID 等敏感值。
- 仅采集业务必要字段，向客户端返回预约所需内容。公共空闲查询不返回他人身份或预约详情。
- 开发、测试与正式环境隔离。备份恢复、正式数据迁移和数据删除需有可验证且可回退的执行方式。

## 11. API 与数据契约

- API 入参、返回结构、业务错误码及时间格式统一定义在确认的技术设计或对应功能契约中。
- TypeScript 云函数方案维护前后端共享接口类型，运行时边界仍需校验。
- Python HTTP 方案采用 FastAPI/Pydantic 与实际实现生成的 OpenAPI 契约，前端消费对应接口和类型。
- API 或数据存储结构不得随意重命名字段或改变语义。破坏性变更在规格、兼容性计划和测试中描述，必要时迁移旧数据。
- 服务端时间、业务状态及错误码有明确来源，客户端不自行推断预约是否提交成功。
- 时间统一采用绝对时刻存储、场馆时区计算自然日。跨层传输的时间字段类型按已确认接口合同确定。

## 12. 依赖与配置管理

- 使用有明确维护状态和许可证的依赖，优先项目现有能力或标准库；引入运行时依赖需在计划或 PR 中说明实际用途。
- 提交锁文件并使用可重复构建。在升级主版本时检查兼容性、变更说明和相关测试。
- 正式发布前检查适用依赖安全信息，处理影响当前项目的高风险漏洞，记录尚需处理的例外。
- 配置区分运行时环境与业务规则。开发配置可使用本地示例，正式密钥通过环境变量或平台密钥管理注入。
- 仅在对应平台运行权限、部署成本及技术选型确认后添加实际云环境和生产部署配置。

## 13. 规则变更记录

| 版本 | 变更 |
| --- | --- |
| v1.0 | 项目基础工具、分层、命名、本地存储、Git 和文档约定 |
| v1.1（待 Review） | 引入外部规范和适用范围，补充 Spec Kit、测试、安全、接口、CI、依赖及交互规范。建议本地存储改为单一快照，避免双键更新中断造成不一致 |
