# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 先查官方文档

SoybeanAdmin 有一份完整的官方文档。**动手改这个项目之前，先读对应章节，不要凭猜测写** —— 这个模板的路由、请求、图标、主题都有自己的一套约定，猜错会写出跑不通的代码。

- 文档首页：https://docs.soybeanjs.cn/
- 新增页面/路由：https://docs.soybeanjs.cn/zh/guide/router/create.html
- 路由结构 / 组件 / 缓存 / 动态路由 / 守卫：`/zh/guide/router/` 下对应页
- 请求封装（怎么调后端、代理、后端返回结构）：`/zh/guide/request/`
- 表格与分页 hook：`/zh/guide/hooks/use-table.html`
- 图标：`/zh/guide/icon/`
- 主题与样式：`/zh/guide/theme/`
- CLI（提交信息、路由生成、发布）：`/zh/guide/cli/`
- 代码规范：https://docs.soybeanjs.cn/zh/standard
- 常见问题：https://docs.soybeanjs.cn/zh/faq/
- 在线预览（确认某个页面原本长什么样）：https://naive.soybeanjs.cn/
- 源码：https://github.com/soybeanjs/soybean-admin

## 常用命令

```bash
pnpm i                 # 安装依赖（pnpm monorepo，必须用 pnpm）
pnpm dev               # 本地开发，--mode test，http://localhost:9527
pnpm dev:prod          # 以 prod 环境变量运行
pnpm build             # 生产构建（build:test 为测试环境）
pnpm typecheck         # vue-tsc 类型检查
pnpm lint              # vp lint --fix && eslint --fix .
pnpm gen-route         # 重新生成路由（新增 src/views 页面后跑）
pnpm commit            # 按仓库规范生成提交信息（不要手写 commit message）
```

仓库没有单元测试，验证手段是 `typecheck` + `lint` + 浏览器里实际看页面。

## 架构要点

- **pnpm monorepo**：`packages/*` 是内部包，用 `workspace:*` 引用（`@sa/axios` 请求封装、`@sa/hooks`、`@sa/utils`、`@sa/materials` 布局与页签、`@sa/color`、`@sa/scripts` CLI、`@sa/uno-preset`）。主应用在仓库根的 `src/`。
- **自动文件路由**：`src/views/**` 下的页面由 `@elegant-router/vue` 生成 `src/router/elegant/` 下的路由导入、声明与类型。新增页面按官方文档的目录约定放，再跑 `pnpm gen-route`，不要手改生成文件。
- **权限路由两种模式**（`.env` 的 `VITE_AUTH_ROUTE_MODE`）：`static` 路由全在前端，按 `userInfo.roles` 过滤；`dynamic` 由后端 `/route/getUserRoutes` 返回菜单。改权限逻辑前先确认当前模式。
- **请求链路**：`src/service/api/*` 声明接口 → `src/service/request/index.ts` 统一封装（`createFlatRequest`）。后端响应必须是 `{ code, msg, data }`，`code === VITE_SERVICE_SUCCESS_CODE`（默认 `0000`）才算成功，`transform` 只把 `data` 交给业务层。登录态用 `Authorization` 头，token 存 localStorage。
- **开发代理**：`VITE_HTTP_PROXY=Y` 时请求发到 `/proxy-default`（其他服务 `/proxy-<key>`），由 `build/config/proxy.ts` 转发到 `.env.[mode]` 里的 `VITE_SERVICE_BASE_URL`。
- **状态**：Pinia setup store，`src/store/modules/{auth,route,tab,theme}`。
- **环境变量**：`.env` 通用，`.env.test` / `.env.prod` 按模式覆盖，`.env.*.local` 本地覆盖且被 git 忽略。

## 本地运行的两个坑

- 官方登录数据来自 Apifox 云端 mock（`.env.test` 的 `VITE_SERVICE_BASE_URL`）。该 mock 偶发服务端故障，返回 `Runner has received a mock call...`，登录会失败且**不是本地配置问题**。
- 本地联调用的是另一个后端：订单企微会话 API（`D:\pro\11111\scrm-private-chat-api`，FastAPI，演示模式 `DEMO_MODE=1`，端口 8876）。它的接口约定和模板不同，已经在代码里适配，不要改回去：
  - 后端直接返回业务 JSON，没有 `{code,msg,data}` 包裹 → `src/service/request/index.ts` 里 `isBackendSuccess` 恒为 `true`，`transform` 返回 `response.data`，错误信息取 FastAPI 的 `detail`。
  - 登录走后端真实接口：`POST /auth/login`、`GET /auth/getUserInfo`、`POST /auth/refreshToken`，令牌放在 `Authorization: Bearer` 头里。后端账号由 `.env.production` 的 `AUTH_USERNAME` / `AUTH_PASSWORD` / `AUTH_SECRET` 配置。
  - 后端用游标分页（`cursor` / `next_cursor` / `has_more`），没有总数 → 页面用「上一页 / 下一页 + 当前页码」，前端用数组记住每页游标（第 1 页为 `null`）；数组参数要重复同名键（`paramsSerializer: { indexes: null }`）。
  - 本地配置在 `.env.test.local`（被 git 忽略）：`VITE_SERVICE_BASE_URL=http://127.0.0.1:8877`。后端接口文档见 http://127.0.0.1:8877/docs 。
  - 启动顺序：先起后端（`SCRM_CHAT_ENV_FILE=.env.production DEMO_MODE=0 python run.py --host 127.0.0.1 --port 8877`），再 `pnpm dev`。

## 提交与代码规范

见 `AGENTS.md`：TypeScript 与 Vue SFC 必须先读对应 skill（`~/.agents/skills/`），提交信息用 `pnpm commit` 生成，scope 不可省略。
