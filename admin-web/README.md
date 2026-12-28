# 场馆管理 PC Web

本机手动体验：在本目录运行 `npm ci`、`npm run dev`。打开终端显示的本地地址，账号和密码均填写 `admin`。Ctrl+C 停止后本地测试会话全部失效。

登录页为 /#/login，受保护的日程骨架为 /#/schedule。浏览器通过同源 /api/admin 访问服务端。开发和预览命令均会启动本机会话接口。预览构建产物可运行 `npm run build` 后执行 `npm run preview`。

浏览器自动验收使用已安装的 Chrome，运行 `node tests/session.mjs`；服务端测试从仓库根目录运行 `node --test server-tests/admin-auth.cjs`。线上入口与环境验证见[验收记录](../specs/005-admin-login/quickstart.md)。
