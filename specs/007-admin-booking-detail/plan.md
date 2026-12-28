# 后台 003 实施计划

## 摘要及技术上下文
Vue 日程视图持有当前选单，独立侧栏展示详情；每次点击通过同源 GET 请求 adminBooking，复用现有 Cookie 校验和 bookings 主键读取。左侧按当前日期和预约编号高亮。变更日期、关闭与卸载作废旧请求；取消或找不到触发当日日程刷新。

## 章程复核
按确认设计只读，不新增集合、索引、写权限；北京时间半开区间与小程序一致。结果白名单去除用户标识。独立函数部署包自包含。本地以可控时间和 Chrome 验收，复用 001、002 回归。设计前后复核通过。

## 代码位置及交付顺序
cloudfunctions/adminBooking 负责鉴权与详情投影，admin-web/tests/local-server.mjs 同步路由。admin-web/src/views/ScheduleView.vue 和详情组件负责布局、选中状态、关闭与重试。先打通核对，再验证异常。
