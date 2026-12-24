# 004 · CloudBase 预约 API

**状态**　booking 已部署至 my-cloudbase-d5gtjj94lf41741de。小程序预约页和「我的预约」页通过微信云调用使用同一套线上数据。原本地预约未迁移。真实微信开发者工具已验证查询、创建、本人列表、取消和历史记录。

## 调用与身份

部署单个 Node.js 云函数 booking，通过微信小程序原生云调用访问。入口逐请求读取微信上下文，要求 APPID 匹配当前项目的 AppID（可通过函数环境变量 BOOKING_APP_ID 覆盖） 且 OPENID 非空。仅启用微信小程序调用；不设 HTTP、定时或消息触发器。调用方传入 owner、OPENID 或 now 不会改变身份和服务器时刻。[官方小程序调用说明](https://docs.cloudbase.net/recipes/add-cloud-function-wechat-miniprogram)

开发者工具或小程序中，使用测试环境专属的环境 ID：

```js
wx.cloud.init({ env: '替换为开发环境ID' })
const { result } = await wx.cloud.callFunction({
  name: 'booking',
  data: { action: 'getSchedule' }
})
console.log(result.code, result.data)
```

[四项操作及错误语义](contracts/booking.md)。createBooking 的 requestId 为 1–96 位字母、数字、下划线或连字符。列表默认 upcoming、每页 20 笔，上限 50；下一页沿用 tab 并传上页 nextCursor。历史按首段预约日期及时间倒序。

## 部署到开发环境

1. 使用具备云开发能力的小程序 AppID，在微信开发者工具中关联对应 CloudBase 开发环境。
2. 建立文档集合 bookings（每笔提交一份）和 booking_days（按北京时间日期，每天 110 格）。两个集合的客户端权限均设为「所有用户不可读写」，仅允许云函数访问。创建 owner、state、lastEnd、sortKey 查询所需的组合索引，依据云数据库对列表查询返回的索引提示核对升序与倒序查询。
3. 在仓库根目录运行 npm ci、npm run build:api。打包将项目共用的场馆时钟和营业参数写入 cloudfunctions/booking/venue.js。函数内已锁定 wx-server-sdk 4.0.3。将 BOOKING_APP_ID 设为关联小程序的真实 AppID，使用支持此 SDK 的微信云函数 Node.js 运行时。在工具中选择 booking 并「上传并部署：云端安装依赖」。
4. 分别以两个真实微信账号调用 getSchedule；按契约中的争订、越权取消、跨日整笔、确认截止及重订用例验收。验证列表的分页查询、首次创建日期文档、云端事务冲突重试，以及客户端直接读写被拒绝。当前两页已接入上述云函数；体验版上传与发布需单独执行。

## 一致性与本地验收

请求标识按用户隔离并派生固定预约 ID。事务内读取预约与相关日期文档，再写回全部占用和预约。提交或取消失败回滚；基础设施异常最多尝试三次，每次重新读取并校验服务器时间。已成功的同参重试返回原笔，不重新占位；取消后重试旧取消也不释放新预约。

本地运行 npm test（含接口测试）或 npm run test:api。接口测试采用模拟 CloudBase 文档与乐观事务冲突，覆盖并发争订、原子回滚、身份隔离、幂等、时限、跨日状态、分页和取消后重新预约。SDK 入口已加载验证。真实环境测试与本地测试分开记录。

## 本次开发者工具云端联调

通过当前项目的微信模拟器在未来日期选择空闲球台并提交。确认新增预约在云数据库派生的网格中占用两格、本人列表显示同一笔；从卡片确认取消后，该记录出现在历史列表，复查云端日程两格恢复空闲。测试记录保留为已取消。单一微信账号已验证；两位真实用户同时争订仍须双账号验收。
