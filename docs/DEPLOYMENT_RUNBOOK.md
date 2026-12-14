# Fashion Talk（声织）— Staging & Production 部署手册（Convex + Cloudflare Workers）

本手册已将 **Staging（预发）** 与 **Production（线上）** 的 Git 分支、Convex 数据库与 Cloudflare Worker 域名彻底隔离。你今晚回到电脑旁，只需 **3 分钟完成 Cloudflare 授权** 即可双环境上线 `staging.fashiontalk.app` 与 `fashiontalk.app`。

---

## 一、双环境严格隔离总览

| 维度 | Staging（预发测试环境） | Production（线上正式环境） |
| :--- | :--- | :--- |
| **Git 分支** | `staging` | `main` |
| **访问域名** | `https://staging.fashiontalk.app` | `https://fashiontalk.app`（`www` 自动 301 跳转） |
| **前端标识** | 顶部显式 `STAGING ENVIRONMENT` 警示条 + `noindex` 防搜索引擎收录 | 干净无测试条，正常 SEO 与社交卡片预览 |
| **Convex 后端** | `fast-tern-486` (`https://fast-tern-486.convex.cloud`) ✅ 已部署并灌入种子数据 | `valiant-gnat-522` (`https://valiant-gnat-522.convex.cloud`) ✅ 已部署并灌入种子数据 |
| **Convex HTTP API** | `https://fast-tern-486.convex.site` | `https://valiant-gnat-522.convex.site` |
| **Cloudflare Worker** | `fashion-talk-staging`（`wrangler.jsonc` `env.staging`） | `fashion-talk-prod`（`wrangler.jsonc` `env.production`） |
| **Vite 环境文件** | `.env.staging` | `.env.production` |

---

## 二、今晚 3 分钟完成 Cloudflare 上线（一次性授权）

前提：`fashiontalk.app` 已托管在你的 Cloudflare DNS 下（Cloudflare Workers `custom_domain: true` 会自动为你签发 SSL 证书并绑定 DNS 路由，无需手动填 A/CNAME 记录）。

### 第 1 步：登录 Cloudflare Wrangler

```bash
npx wrangler login
```

浏览器会弹出 Cloudflare 授权页，点 Allow 即可。验证登录状态：

```bash
npx wrangler whoami
```

### 第 2 步：先部署并验证 Staging（`staging.fashiontalk.app`）

```bash
npm run deploy:staging
```

部署完成后验证：
1. 打开 `https://staging.fashiontalk.app/api/health` → 应返回 `{"ok":true,"service":"fashion-talk-edge","env":"staging",...}`
2. 打开 `https://staging.fashiontalk.app` → 顶部应看到 `STAGING ENVIRONMENT` 标识，且秀场实时同步 Convex 6 套作品。
3. 打开 `https://staging.fashiontalk.app/look/ft-001-rain-night-trench` → 自动滑出作品详情抽屉，且源码 `<meta property="og:title">` 为动态边缘注入的作品标题。

### 第 3 步：确认无误后部署 Production（`fashiontalk.app`）

```bash
npm run deploy:prod
```

部署完成后验证：
1. 打开 `https://fashiontalk.app/api/health` → 应返回 `"env":"production"`
2. 打开 `https://fashiontalk.app` → 正式版上线！
3. 打开 `https://www.fashiontalk.app` → 自动 301 重定向至 `https://fashiontalk.app`。

---

## 三、日常开发与发布工作流（长期迭代规范）

1. **开发新功能 / 改版**：从 `staging` 切出功能分支（如 `feat/voice-remix-v2`），本地 `npm run dev` 连接 dev Convex（`fast-tern-486`），绝不污染生产数据。
2. **合入 `staging` 验证**：
   - 如修改了 `convex/` 代码：`npm run convex:staging`
   - 发布预发前端：`npm run deploy:staging`
   - 在手机浏览器打开 `https://staging.fashiontalk.app` 实机检查无误。
3. **发版到 `main`（生产）**：
   - 通过 PR 将 `staging` 合入 `main`
   - 如修改了 `convex/` 代码：`npm run convex:prod`
   - 发布正式前端：`npm run deploy:prod`

---

## 四、（可选）开启 GitHub Actions 全自动部署

仓库已内置 [ci.yml](../.github/workflows/ci.yml) 和 [deploy.yml](../.github/workflows/deploy.yml)。如需推代码到 `staging` / `main` 时由 GitHub 自动发布，只需在 GitHub Repo → **Settings → Secrets and variables → Actions** 配置：

- **Secrets**：
  - `CLOUDFLARE_API_TOKEN`（Cloudflare Dashboard 创建 "Edit Cloudflare Workers" Token）
  - `CLOUDFLARE_ACCOUNT_ID`（`npx wrangler whoami` 输出里的 Account ID）
  - `CONVEX_DEPLOY_KEY_STAGING`（Convex Dashboard → Settings → Deploy Keys 生成）
  - `CONVEX_DEPLOY_KEY_PROD`（Convex Dashboard → Production → Deploy Keys 生成）
- **Variables**（可选兜底）：
  - `STAGING_CONVEX_URL`: `https://fast-tern-486.convex.cloud`
  - `PROD_CONVEX_URL`: `https://valiant-gnat-522.convex.cloud`
