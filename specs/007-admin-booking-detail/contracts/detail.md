# 管理查询
GET /api/admin/booking?bookingId=… 使用现有管理会话。200 含 code、bookingId、displayName、status、createdAt、segments、durationMinutes、courtCount；按日期及起格排列时段。400 编号无效，401 会话无效或过期，404 不存在，503 暂不可用。响应禁缓存，已取消记录仍可返回状态。
