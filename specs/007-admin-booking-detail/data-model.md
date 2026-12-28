# 详情读模型
bookings.bookingId 唯一标识一次提交；bookings.state 为 ACTIVE 或 CANCELLED；bookings.createdAt 为提交毫秒时间戳；可选 bookings.displayNameSnapshot 缺失时显示未留称呼。bookings.segments 含 date、courtId、startSlot、endSlotExclusive；半开区间以北京当天 10:00 为格号零点，每格 30 分钟。合计按各段时长相加，台数按 courtId 去重。
