# Fashion Talk — Founder Launch, Media Storage & Cold-Start Preparation Kit (V2.5)

> **Prepared for**: Jayson Zhou (`@jayson_de_mars`)  
> **Scope**: Everything you need on hand to manage the Demo Video in Object Storage, feed new stories/photos into Fashion Talk in seconds, submit to MCP directories, activate Stripe links, and launch cold-start posts across X, TikTok, Instagram, Hacker News, Product Hunt, and indie Shopify studios.

---

## 1. Demo Video Storage & UI Strategy Guide (R2 Object Storage vs Backend vs UI)

### A. Where Should the Demo Video Live? (Why Object Storage Wins)
- **Never put marketing/demo videos in Convex Backend Storage**: Convex's free tier only includes **1 GB/month** of file bandwidth. A `5.1 MB` 1080p MP4 would burn your entire monthly Convex quota in ~195 plays!
- **Current Zero-Cost Edge Delivery + Cloudflare R2 Object Storage Upgrade**:
  1. **Immediate Edge Mode (Active Today, \$0 Egress)**: Served from Cloudflare Workers Static Assets (`/demo/fashion-talk-demo.mp4`), cached at 300+ global edge POPs with \$0 bandwidth fees.
  2. **Recommended Long-Term Production Setup — Cloudflare R2 Object Storage (`media.fashiontalk.app`, \$0 Egress + Lean Git Repo)**:
     - R2 includes **10 GB/month free storage** and **\$0 egress bandwidth fees forever**, supports full HTTP `206 Partial Content` Range streaming on iOS Safari & Chrome, and lets you upload future 4K/vertical reels without bloating Git commits.
     - **1-Command Upload Script (Already Built for You)**:
       ```bash
       # 1. Create R2 bucket once (after wrangler login):
       npx wrangler r2 bucket create fashion-talk-media

       # 2. Preview or upload demo video + poster to R2:
       npm run media:r2 -- --dry-run
       npm run media:r2 -- --bucket=fashion-talk-media --domain=https://media.fashiontalk.app
       ```
     - Bind `media.fashiontalk.app` under **Cloudflare Dashboard → R2 → `fashion-talk-media` → Settings → Custom Domains**, then add to `.env.staging` / `.env.production`:
       ```env
       VITE_DEMO_VIDEO_URL=https://media.fashiontalk.app/demo/fashion-talk-demo.mp4
       VITE_DEMO_POSTER_URL=https://media.fashiontalk.app/demo/fashion-talk-poster.jpg
       ```

### B. Should the UI Show the Video Directly on the Homepage?
- **Do NOT autoplay video on the Explore hero**: Autoplaying video on load wastes `5.1 MB` of mobile data, slows Largest Contentful Paint (LCP), and visually competes with delicate garment colors ("stealing the thunder of the design").
- **Best-Practice Hybrid Pattern (Implemented in V2.5)**:
  - Explore loads **0 bytes of video** on initial page load!
  - Visitors see a crisp **`▶ 24s Demo`** pill button next to `+ New Design` (plus a shareable `/demo` deep link for social bios).
  - Clicking **`▶ 24s Demo`** mounts the `<video preload="metadata">` cinema modal on demand — with **4 interactive chapter hooks** that jump straight into live features (`1-Click Silk → Linen Remix`, `158 vs 175cm Drag Card`, `@studio Card & Shopify SDK`), and automatically falls back to a zero-bandwidth **Interactive 4-Chapter Visual Storyboard** if offline!

---

## 2. Automated Story & Photo Intake CLI (`npm run intake:validate`)

Whenever you collect a new garment photo + 2–3 sentences of story (yours or an invited designer's), copy `docs/intake-examples/sample-founder-story-01.json`, edit the fields, and run:

```bash
npm run intake:validate -- docs/intake-examples/sample-founder-story-01.json
```

It validates every Garment DNA field (`category`, `primaryTexture`, `length`, `weightGsm`, `primaryHex`) and outputs:
1. Ready-to-paste `FashionDesign` JSON for `src/data/seedGallery.ts`
2. Ready-to-run `curl` Open MCP publish command (`fashiontalk_publish_look`) using your Studio Write Key (`ft_live_...`).

---

## 3. Ready-to-Post Cold-Start Launch Copy (`@jayson_de_mars`)

### A. Hacker News (`Show HN`)
- **Title**: `Show HN: Fashion Talk – Open Garment DNA, 11-tool MCP server, and $0-token fit physics`
- **Body**:
  > Hi HN — I’m Jayson (`@jayson_de_mars`). Most "AI fashion" apps burn massive GPU tokens generating flat JPEGs that neither shoppers nor patternmakers can actually use, and then die when unit economics collapse.
  >
  > I built **Fashion Talk** (`https://fashiontalk.app` / open source at `https://github.com/great-jatsby/fashion-talk`) with Web Coding as a public-good protocol and exploration studio:
  > 1. **Computable Garment DNA (`$0` platform AI token burn)**: Every piece has deterministic fabric GSM drape physics, front/back SVG technical flats, XS–XL graded measurements, 145cm bolt yardage, and BOM.
  > 2. **158cm vs 175cm Return-Rate Physics & 1-Line Shopify `<script>`**: Online indie brands suffer 25–40% size returns because clothes are shot on 180cm models. Our deterministic fit engine shows real ankle clearance and embeds onto any Shopify store in 1 line (`/embed/fit-widget.js`).
  > 3. **11-Tool Streamable HTTP MCP Server (`/api/mcp` & `/.well-known/mcp.json`)**: Users bring their own AI (Claude, ChatGPT, Cursor, Gemini BYOK) to critique silhouettes, iterate v1→v2→v3, match low-MOQ (1–30 pcs) sample rooms, and discover independent studios (`@handle.fashiontalk.app`).
  >
  > Would love feedback on the Garment DNA v2 schema and the on-device 2D cutout / proportion overlay!

### B. X / Twitter 5-Post Build-in-Public Thread (`@jayson_de_mars`)
1. **Tweet 1 (Attach 24s `fashion-talk-demo.mp4`)**:
   I built an open-source fashion design studio, anti-return fit engine & indie designer network using Web Coding — with **$0 platform AI token burn**.
   Pinterest & IG trap clothes inside dead pixels. Fashion Talk turns every garment into forkable **Garment DNA**. Here’s a 24s tour 🧵👇
2. **Tweet 2 (Attach `158cm vs 175cm` Will-It-Drag PNG)**:
   35% of online fashion returns happen because a coat shot on a 180cm (5'11") model drops 11cm lower on a 158cm (5'2") frame.
   Click "158 vs 175cm Card" on any garment to see exact floor clearance — or auto-tailor the hem in 1 click.
3. **Tweet 3**:
   For independent studios & slow-fashion Shopify brands:
   • Claim `<yourstudio>.fashiontalk.app` free (luxury 3-finish digital calling card + `.vcf` contact + 90-day rename protection)
   • Paste 1 `<script>` tag onto your product page to prevent sizing returns & track ROI live.
4. **Tweet 4**:
   Instead of taxing creators for AI tokens, Fashion Talk speaks **Open MCP** (`11` live tools + `/llms.txt` + BYOK Virtual Try-On bridge).
   Connect your own Claude, ChatGPT, Cursor, or Gemini key to critique GSM drape, generate XS–XL cut-sheets & match 1–30 pc sample rooms.
5. **Tweet 5**:
   100% built in public with Web Coding.
   Try the live atelier & claim your studio card: `https://fashiontalk.app`
   Star the open-source repo: `https://github.com/great-jatsby/fashion-talk`

### C. Indie Designer / Shopify Boutique Cold-DM Template (EN & ZH)
- **English DM (IG / X / Email)**:
  > Hey `[Name]` — huge fan of `[Brand]`’s `[fabric/silhouette, e.g. washed linen coats]`. I’m building an open-source, public-good independent fashion directory (`fashiontalk.app`) that recommends indie studios inside Claude/ChatGPT and gives you a free 1-line Shopify height-fit widget (`158cm vs 175cm` hem check) to cut sizing returns.
  >
  > We reserved `@[brand].fashiontalk.app` for you (100% free, links straight to your store, zero commission). Want me to send over your preview link & 4:5 calling card?
- **中文私信（独立设计师 / 淘宝独立品牌 / 主理人）**:
  > 主理人你好！一直很喜欢你们家的 `[面料/廓形，如重磅亚麻风衣]`。我最近用 Web Coding 做了一个面向全球独立设计师的开源公益项目 **Fashion Talk (`fashiontalk.app`)**：免费帮独立工作室生成支持三语的专属子域名数字名片（`@[handle].fashiontalk.app`），自带「158cm vs 175cm 真实衣摆防退货组件」（一行 `<script>` 可挂独立站），并且能让海外用户通过 Claude / ChatGPT 自动检索推荐到你的品牌。名片和工具永久免费、零抽成，需要的话我把预留好的名片预览发你看看！

---

## 4. MCP Directory Submission Checklist (24/7 Organic AI Agent Discovery)

Use the metadata in `docs/mcp-registry-submission.json` to submit in 5 minutes to:
1. **Official MCP Registry (`registry.modelcontextprotocol.io`)** — Endpoint: `https://fashiontalk.app/api/mcp`
2. **Smithery.ai (`smithery.ai/new`)** — Manifest URL: `https://fashiontalk.app/.well-known/mcp.json`
3. **Glama.ai MCP Directory (`glama.ai/mcp/servers`)** — GitHub Repo: `https://github.com/great-jatsby/fashion-talk`
4. **PulseMCP & `mcp.so`** — Submit `https://fashiontalk.app/llms.txt`
5. **llmstxt.site / directory.llmstxt.cloud** — Submit `https://fashiontalk.app/llms.txt`

---

## 5. Final Pre-Prod Checklist (When Stripe Computer-Use Agent Returns)

Once your other machine finishes `docs/STRIPE_AGENT_HANDOVER.md` and returns the 4 values:
1. Paste `VITE_PATRON_DONATION_URL`, `VITE_STUDIO_PRO_CHECKOUT_URL`, `VITE_ISSUE_SPONSOR_URL`, `VITE_STRIPE_PORTAL_URL` into `.env.staging` & `.env.production`.
2. Set `npx convex env set STRIPE_WEBHOOK_SECRET "whsec_..."` on Staging (`fast-tern-486`) and Production (`valiant-gnat-522`).
3. Approve promoting `staging` → `main` (`fashiontalk.app`).
