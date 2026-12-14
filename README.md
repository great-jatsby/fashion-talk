# FASHION TALK · 声织

> **用嘴巴讲出你的时尚设计** — 公益开放、自带算力（BYOK / BYO-Agent）、实时云端秀场（Convex）+ 边缘社交卡片（Cloudflare Workers）的语音时装创作与宣发 Web App。

- **线上正式域名**：`https://fashiontalk.app`（`main` 分支）
- **预发测试域名**：`https://staging.fashiontalk.app`（`staging` 分支）

## 核心产品能力（MVP v1）

- **开口即设计（Voice-First Atelier）**：沉浸式声波语音浮窗（`Web Speech API` 中英双语识别 + 文字平滑降级），支持多轮口述微调、版本历史（`v1/v2/...`）与**手感微调抽屉**混合编辑。
- **高定廓形实时画板 + 三种秀场光影**：支持「画纸 / 灰岩 / 暗夜」三种秀场背景与动态版型/面料/工艺矢量渲染，并可挂载外部 AI 成图。
- **零 Token 账单（Zero-Key + BYOK + BYO-Agent）**：内置零 Key 时尚引擎开箱即玩；同时支持浏览器直连自己的 Google Gemini（免费额度）、DeepSeek、硅基流动 SiliconFlow（含 FLUX 生图）、OpenRouter、OpenAI、本地 Ollama 或自定义 Agent Webhook（`fashion-talk/v1`）。
- **社区秀场 & 接力改款（Convex 实时同步）**：点击任意作品滑出编辑部详情抽屉（不打断浏览动线），支持点击色卡复制 HEX、查看工艺单、追踪社区接力改款谱系（Remix Lineage）与点赞排序。
- **三款杂志宣发海报 + 小红书/X 文案一键生成**：内置「VOGUE 留白刊」「DAZED 暗夜先锋」「ATELIER 档案纸」三种版式，一键导出 3:4 / 9:16 / 16:9 高清 PNG，附带一键复制小红书 / X 宣发文案与 `/look/:slug` 边缘动态 OG 链接。
- **移动端一等公民体验**：390px 手机端零横向溢出、底部安全区导航、悬浮声波语音按钮与 PWA 支持。

## 文档导航

- 产品可能性与自媒体宣发全案：[docs/PRODUCT_STRATEGY.md](./docs/PRODUCT_STRATEGY.md)
- Staging / Prod 双环境部署手册（Convex + Cloudflare）：[docs/DEPLOYMENT_RUNBOOK.md](./docs/DEPLOYMENT_RUNBOOK.md)
- 个人自媒体导流配置：[src/config/creator.ts](./src/config/creator.ts)

## 常用指令

```bash
npm install
npm run dev             # 本地开发（默认连 Staging Convex: fast-tern-486）
npm run typecheck       # 前端 + Cloudflare Worker 双端 TypeScript 检查
npm test                # 运行核心引擎与编解码单元测试
npm run build:staging   # 构建 Staging 静态产物
npm run build:prod      # 构建 Production 静态产物
npm run convex:staging  # 推送 Convex 变更到 Staging
npm run convex:prod     # 推送 Convex 变更到 Production
npm run deploy:staging  # 部署到 staging.fashiontalk.app
npm run deploy:prod     # 部署到 fashiontalk.app
```
