# 管理日程查询契约（待评审）

GET /api/admin/day，使用现有同源会话 Cookie。可选查询参数 date 采用有效公历 YYYY-MM-DD；省略表示北京时间今天。翻日查询不套用小程序的提前三天预订限制。云端入口分别读取路径和查询参数，本地适配器拆分请求 URL，两端接受同样的输入。

| HTTP | 行为 |
| --- | --- |
| 200 | JSON 含 code=OK、date、serverTime（Unix 毫秒）、openTime=10:00、closeTime=21:00、slotMinutes=30、segments 数组。每项含 bookingId、displayName、courtId、startSlot、endSlotExclusive、state（ACTIVE）。例如 2 号台 10:00–11:00 的起止格为 0、2。空场返回空数组。 |
| 400 | INVALID_DATE，日期格式错误或日期不存在。 |
| 401 | 复用 UNAUTHENTICATED 或 EXPIRED，先鉴权再查业务数据。 |
| 503 | UNAVAILABLE，数据库读取失败或重读后仍不一致，允许重试。 |

所有响应禁用缓存；仅上述字段可出现在日程成功响应中。省略 owner、OpenID、会话值及其他日期的段。所有非成功响应都不能解释为空场。
