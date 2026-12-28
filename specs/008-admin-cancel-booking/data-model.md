# 模型
bookings.state 从 ACTIVE 转为 CANCELLED，保留原单字段。bookings.segments 决定最早开场和所有要释放的格；booking_days.cells 中每格必须属于本订单。已取消分支不修改占用。管理员会话必须在事务处理时有效。
