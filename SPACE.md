# MASTER SPACE 上线说明

原有博客保留在 /blog，原文、标签、RSS 和旧搜索仍从 Git 仓库构建。新记录由首页、数字花园和 Ctrl K 读取，尚未进入静态 RSS。没有绑定数据库时仍可使用本机记录和工具箱。本机数据按域名隔离，可在工作台导出 JSON。登录后打开本机记录，点击“另存到云端”再保存。

## Cloudflare

先确认现有项目类型。预览环境用独立的测试库和密钥。不要将生产密钥交给不受信任的分支。

- Pages 项目保留 npm run build 及 dist 输出，根目录的 functions 提供 API。
- Workers 静态资源项目使用 worker.js 作为入口，配置 assets.directory 为 ./dist，assets.binding 为 ASSETS，assets.run_worker_first 为 ["/api/*"]。保留现有 Worker 名和路由。
- 在对应环境创建 D1，绑定名 DB。首次请求自动建表。设置加密 Secret SPACE_KEY，使用密码管理器生成至少 32 位高强度随机字符，建议 64 位十六进制。不要写进 Git、前端或聊天。
- 对 /api/* 绕过所有缓存规则。重新部署后访问 /api/space，新库应返回 []。在 /#desk 登录，新建笔记，先用无痕窗口验证私密记录不可见，再选择公开发布。
- 密钥仅供站长使用，刷新后需重新登录。只在可信域名通过 HTTPS 输入。过期分享即时拒绝读取，下一次创建分享时才删除旧副本。不要存放密码、令牌或其他敏感信息。

## 本地验证

安装 Node 22.12+ 和 Chrome。在项目根目录运行 npm ci 和 npm run build。
在忽略的 .dev.vars 中写入 SPACE_KEY=后接独立随机测试值。运行 npx wrangler pages dev dist --d1 DB --port 8791，另一个终端将 TEST_SPACE_KEY 设为同一个测试值并执行 node smoke.mjs。只在空的本地测试库执行，测试会新建、发布和删除记录。
