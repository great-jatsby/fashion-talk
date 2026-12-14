# FASHION TALK

> **Open Public-Good Fashion Design Atelier, Studio Calling Card Network & 12-Tool MCP Protocol**  
> Built with web coding by **Jayson Zhou** (`@jayson_de_mars`) — Global-first (`EN` · `ES` · `ZH`), `$0` platform AI token burn, deterministic `150–190 cm` fit physics, `1:1 cm` AutoCAD `.DXF` CAD blocks, and Cloudflare Edge + Convex architecture.

- **Production (`main` branch, frozen stable baseline `v3.5.0-prod`)**: https://fashiontalk.app
- **Staging (`staging` branch, active CPO evolution track)**: https://staging.fashiontalk.app

---

## 1-Click Start & Zero-Friction Capabilities

1. **1-Click Shareable Studio Calling Card & Marketing Preview (`/start` & `/preview/@<handle>?c=...`)**
   - Generate a customized luxury Calling Card + shareable link in **5 seconds with zero signup**.
   - Cloudflare Worker edge dynamically injects personalized Open Graph (`og:title`, `og:description`, `og:image`) and `/api/og/card.svg` so pasting the link into X, WhatsApp, WeChat, Slack, or iMessage unfurls a rich studio preview card.
   - Built-in **4-Channel Marketing Simulator**: Social/Bio unfurl, Store & No-Website DM Fit-Check deploy, Claude/ChatGPT MCP organic discovery simulation, and 1-click production next steps.
2. **1-Click Design, Height-Fit Proof & `1:1 cm .DXF` CAD**
   - Scrub pre-processed AI fabric & proportion transformations (`Silk → Belgian Linen → Vermilion Organza`), copy recipes into your own AI, export `158cm vs 175cm` fit cards, download `XS–XL` tech packs + `1:1 cm .DXF` pattern blocks, and match `1–30 pcs` low-MOQ sample rooms.
3. **1-Click Deploy Anywhere (Shopify · No-Website DM · Notion · Cursor · Claude)**
   - **Merchants & Indie Studios**: 20-second Shopify Custom Liquid snippet, 1-line `<script src="/embed/fit-widget.js">`, Notion `/embed` linesheet URL, or zero-website Buyer DM Fit Link.
   - **Personal AI Agents**: 1-click Cursor MCP deep link (`cursor://anysphere.cursor-deeplink/mcp/install?...`), downloadable `claude_desktop_config.json`, `/.well-known/mcp.json`, `/llms.txt`, and 12 live JSON-RPC 2.0 MCP tools (`/api/mcp`).

---

## 1-Command Quickstart (Local Development)

```bash
git clone https://github.com/great-jatsby/fashion-talk.git && cd fashion-talk && npm install && npm run quickstart
```

### Core Scripts & Two-Track Release Governance

```bash
npm run quickstart      # Print 1-click local routes & launch Vite dev server
npm run typecheck       # Strict TypeScript check (Frontend + Cloudflare Worker)
npm test                # Run Vitest suite (NLU, fit physics, DXF CAD, Stripe, preview codecs)
npm run build:staging   # Build Staging bundle (fast-tern-486 + Stripe Sandbox)
npm run deploy:staging  # Deploy strictly to https://staging.fashiontalk.app
npm run deploy:prod     # Guarded by scripts/guard-prod-deploy.mjs (requires clean main + CONFIRM_PROD_DEPLOY=1)
```

---

## Key Architecture Docs

- Release & Branch Governance (`main` freeze vs `staging` evolution): [docs/RELEASE_GOVERNANCE.md](./docs/RELEASE_GOVERNANCE.md)
- Zero-Overage Storage & Cost Architecture: [COST_ARCHITECTURE.md](./COST_ARCHITECTURE.md)
- 18-Month Roadmap & Cold-Start Intake Kit: [docs/ROADMAP_AND_COLD_START.md](./docs/ROADMAP_AND_COLD_START.md)
- Deployment Runbook (Convex + Cloudflare): [docs/DEPLOYMENT_RUNBOOK.md](./docs/DEPLOYMENT_RUNBOOK.md)
