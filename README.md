# BlockLedger (MVP)

基于 Next.js App Router + Supabase(Postgres) + OpenAI API 的成本管理应用（MVP 使用 `supabase-js` 直连数据库）。

## 1) 安装

```bash
npm install
cp .env.example .env
```

## 2) 配置环境变量

在 `.env` 中填写：

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `NEXT_PUBLIC_SUPABASE_URL`（用于前端 Auth）
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`（用于前端 Auth）
- `OPENAI_API_KEY`
- `OPENAI_BASE_URL`（可选，默认 `https://api.openai.com/v1`；使用 infer key 时填 `https://api-infer.agentsey.ai/`）
- `OPENAI_MODEL`（可选，默认 `gpt-4.1`）

**语言（英文 / 中文）**：默认英文。打开 **Settings**，在 **Language** 里切换 **English** 或 **中文**；选择会写入 Cookie `blockledger_locale` 并刷新全站文案。`<html lang>` 会随语言变为 `en` 或 `zh-CN`。

**测试环境免登录**：在 `.env` 或 `.env.local` 里**同时**写上（中间件在 Edge 里对 `NEXT_PUBLIC_*` 更稳）：

```env
AUTH_BYPASS=true
NEXT_PUBLIC_AUTH_BYPASS=true
```

保存后**务必重启** `npm run dev`。然后直接打开 **`http://localhost:3000/app`**（或点首页进登录页也会**自动跳到应用**，不再卡在 `/auth`）。页面顶部会显示橙色提示条。**切勿在生产或公网环境开启。**

**注册失败 / 一直提示「团队创建失败」「unauthorized」？** 多半是 Supabase 开启了 **Confirm email**：注册后尚未建立登录 session，旧逻辑会误调需登录的接口。当前代码已兼容：会把团队名写入用户 metadata，确认邮箱后**首次登录**再创建团队。本地开发也可在 Dashboard → **Authentication** → **Providers** → **Email** 里暂时关闭 **Confirm email**。

## 3) 初始化数据库

在 Supabase Dashboard -> `SQL Editor` 里执行 `supabase/schema.sql` 这段建表 SQL（只做一次）。

## 4) 启动

```bash
npm run dev
```

## 5) 页面与接口

- Landing: `/`
- Auth: `/auth`
- Dashboard: `/app`
- Transactions: `/transactions`
- Chat: `/chat`

API:

- `POST /api/transactions` 根据 `text` 自动分类并写入
- `GET /api/transactions` 最近交易
- `GET /api/analytics?month=YYYY-MM` 月度汇总
- `POST /api/ai` 成本问答

## 6) 管理：清空所有登录账号（危险）

在 `.env` 已配置 `SUPABASE_SERVICE_ROLE_KEY` 的前提下：

```bash
npm run db:delete-all-users
```

会依次清空 `team_members`、`teams`，并删除 **Auth 中全部用户**（`auth.users`）。  
预览不执行：`npm run db:delete-all-users -- --dry-run`  
仅删 Auth、保留团队表：`npm run db:delete-all-users -- --auth-only`

> `transactions` 等业务表不会删除；若也要清空，请在 SQL Editor 自行 `TRUNCATE`。
