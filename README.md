# FASHION TALK

**Open-Source Garment Fit Physics, `1:1 cm .DXF` CAD Pattern Atelier, Independent Studio Calling Cards & 12-Tool MCP Server**

[![Live Production](https://img.shields.io/badge/Live-fashiontalk.app-18181A?style=flat-square)](https://fashiontalk.app)
[![CI & Staging/Prod Guard](https://github.com/great-jatsby/fashion-talk/actions/workflows/ci.yml/badge.svg)](https://github.com/great-jatsby/fashion-talk/actions/workflows/ci.yml)
[![License: MIT + CC-BY-4.0](https://img.shields.io/badge/License-MIT%20%2B%20CC--BY--4.0-2D5944?style=flat-square)](./LICENSE)
[![Platform AI Token Burn: $0](https://img.shields.io/badge/Platform%20AI%20Token%20Burn-%240-A64636?style=flat-square)](./COST_ARCHITECTURE.md)
[![Formal Invariants: 28 Proved · 69 Tests](https://img.shields.io/badge/Formal%20Invariants-28%20Proved%20%C2%B7%2069%20Tests-1F3A3D?style=flat-square)](./docs/FORMAL_INVARIANTS.md)

![Fashion Talk — Open-Source Garment Fit Physics, 1:1 .DXF CAD & 12-Tool MCP Server](./docs/assets/github-social-preview.png)

Built in public with Web Coding by **Jayson Zhou** ([`@jayson_de_mars`](https://x.com/jayson_de_mars)) — Global-first (`EN` · `ES` · `ZH`), zero platform AI token cost, and offline-capable deterministic garment engineering.

- **Live Production (`main` stable baseline)**: https://fashiontalk.app
- **Active Evolution Track (`staging`)**: https://staging.fashiontalk.app
- **Open MCP Discovery**: [`/.well-known/mcp.json`](https://fashiontalk.app/.well-known/mcp.json) · [`/llms.txt`](https://fashiontalk.app/llms.txt)

---

## Why Fashion Talk?

Most "AI fashion" apps burn expensive GPU tokens generating flat JPEGs that neither shoppers nor patternmakers can act on—while independent designers suffer **25–40% online sizing returns** because garments photographed on `180 cm` (`5'11"`) studio models drop `9–14 cm` lower on `158 cm` (`5'2"`) buyers.

**Fashion Talk** treats every garment as computable, forkable **Open Garment DNA (`fashion-talk/garment-dna/v2`)** running deterministically in the browser at **`$0` platform AI token cost**:

| Capability | Live Route | What It Solves |
| :--- | :--- | :--- |
| **10-Second Fit Twin Passport** | [`/twin`](https://staging.fashiontalk.app/twin) | Computes exact personal Golden Garment Length `cm` ranges (`Cropped`, `Midi`, `No-Drag Maxi Ceiling`), fabric GSM window, and automatic **You vs Friend Proportion Duels** with dynamic edge OG cards (`/api/og/twin.svg`). |
| **Any-Store Size-Chart Verdict** | [`/fit`](https://staging.fashiontalk.app/fit) | Paste any product size-chart line from Zara, COS, SSENSE, Shopify, or Taobao (`cm`, `mm`, or `inches`, `EN`/`ES`/`ZH`) → `< 0.2 ms` deterministic NLU outputs floor clearance, `BUY / TAILOR / SKIP` verdict, tailor ticket, and group-chat link (`/api/og/fit.svg`). |
| **1-Tap Height × City Capsule** | [`/capsule`](https://staging.fashiontalk.app/capsule) | Pick your `145–205 cm` frame + destination climate (`Tokyo`, `Paris`, `Milan`, `NYC`, `Kyoto`) → instant 3-piece no-drag capsule (`Outer` + `Mid` + `Statement`), `4:5` Moodboard PNG, and dynamic edge OG card (`/api/og/capsule.svg`). |
| **5-Second Studio Calling Card** | [`/start`](https://staging.fashiontalk.app/start) | Instant shareable `@handle` & `<handle>.fashiontalk.app` digital calling card (`Ivory` / `Warm Linen` / `Editorial Noir`), `.vcf` vCard 3.0, 90-day rename continuity, and 4-channel marketing preview (`/preview/@handle?c=...`). |
| **Voice Atelier & `1:1 cm .DXF` CAD** | [`/`](https://fashiontalk.app) | Trilingual spoken/text garment iteration, interactive Before/After AI couture plates, `XS–XL` graded production cut-sheets, `145 cm` bolt yardage, `1:1 cm` AutoCAD R12 `.DXF` 4-piece/4-layer pattern blocks, and `1–30 pcs` sample-room matching. |
| **1-Line Anti-Return Store Widget** | `/embed/fit-widget.js` | Drop one `<script>` tag into Shopify, Webflow, or Squarespace so buyers check exact `150–190 cm` hem drop before checkout—turning return risk into bespoke alteration tickets. |
| **12-Tool Open MCP Server** | `/api/mcp` | Connect Claude Desktop, Cursor, ChatGPT, or Gemini BYOK directly to search indie studios, evaluate fit physics, generate cut-sheets, and publish Garment DNA (`ft_live_...`). |

---

## Zero-Account 1-Command Quickstart

You **do not** need a Convex, Cloudflare, Resend, or Stripe account to run, test, or hack on Fashion Talk locally. Every core engine (Fit Physics, Size-Chart & Voice NLU, 2D Studio Cutout, `XS–XL` Grading, `.DXF` CAD Exporter, and Share Codecs) runs 100% locally in the browser:

```bash
git clone https://github.com/great-jatsby/fashion-talk.git
cd fashion-talk
npm install
npm run quickstart
```

Run full typechecking and all **69 deterministic + `fast-check` generative property tests** (`< 1.5s`):

```bash
npm run typecheck && npm test
```

---

## System Architecture (`$0` Platform Token Burn)

```mermaid
flowchart LR
  subgraph Client["Browser Client (Zero Platform AI Token Cost)"]
    NLU["Trilingual Voice & Size-Chart NLU"]
    FIT["150-190cm Fit Physics & /twin + /fit Verdicts"]
    CAD["XS-XL Cut-Sheet & 1:1 cm AutoCAD R12 .DXF"]
    BYOK["Optional Creator BYOK (Direct Browser -> Gemini / OpenAI / fal)"]
  end

  subgraph Edge["Cloudflare Worker Edge (300+ PoPs)"]
    OG["HTMLRewriter Dynamic OG + /api/og/{card,twin,fit,capsule}.svg"]
    SWR["PoP caches.default SWR (<3ms JSON, OG SVG & SSR Card Hits)"]
    SDK["1-Line /embed/fit-widget.js Store SDK"]
  end

  subgraph Cloud["Convex Realtime Backend (Free-Tier Guarded)"]
    DB["Studios, Handle Redirects, Designs, Micro-Batches & ROI"]
    AUTH["2FA Email OTP + 680MB Storage Circuit Breakers"]
    MCP["POST /api/mcp (12 Streamable HTTP JSON-RPC 2.0 Tools)"]
  end

  Client <--> Edge
  Edge <--> Cloud
  BYOK -. "User's Own Key Only" .-> ExternalAI["Claude / Cursor / ChatGPT / Gemini"]
  ExternalAI <-->|"/.well-known/mcp.json"| MCP
```

---

## 1-Line Shopify / Webflow Fit Widget & 12-Tool MCP Quick Reference

### Embed Height-Fit Check on Any Product Page (`$0`, Zero Dependencies)

```html
<script
  async
  src="https://fashiontalk.app/embed/fit-widget.js"
  data-look="ft-001-rain-night-trench"
  data-studio="lin_atelier"
  data-position="floating"
  data-label="Check Your Height Fit (150–190cm)"
></script>
```

### Connect Claude Desktop or Cursor to the Open Garment MCP Server

Add to `claude_desktop_config.json` or `.cursor/mcp.json` (full tool reference in [`docs/MCP_AND_EMBED_SPEC.md`](./docs/MCP_AND_EMBED_SPEC.md)):

```json
{
  "mcpServers": {
    "fashion-talk": {
      "url": "https://fashiontalk.app/api/mcp"
    }
  }
}
```

---

## Formal Verification & Property-Based Testing

Core engines are verified via **28 formal mathematical invariants** (`I-1`–`I-28`) and **41 `fast-check` generative property suites** (`69` total tests) encoding historical edge-case counterexamples (`C1`–`C25` / `B1`–`B32`):

- **Observational Equivalence**: Two-tier `L1 WeakMap` + `L2 prefix-free Map` memoizers and O(1) `WeakMap` search haystacks match uncached evaluators identically across arbitrary Unicode/delimiter inputs (`~20 ns/call`).
- **Biomechanical, Thermal & CAD Monotonicity**: Strict `XS < S < M < L < XL` linear grading, non-increasing `hemRatioBuyer` in height (`145–205 cm`), continuous monotonic thermal GSM windows (`-5..36°C`), balanced `POLYLINE`/`SEQEND` AC1009 `.DXF` geometry, and `100%` fabric mass conservation.
- **Codec, Typography & Security Totality**: Lossless UTF-8/CJK/emoji URL codecs (`#look=`, `/preview/@handle?c=`, `/twin`, `/fit`, `/capsule`) with corrupted-payload projection crash-freedom, smart curly-quote & millimeter size-chart invariance, static asset MIME non-poisoning, `localStorage` byte-budget step-down, idempotent handle normalization disjoint from all app routes, XSS/Liquid attribute escaping, and multi-environment Stripe orthogonality.

Read the full proofs and counterexample catalog in [`docs/FORMAL_INVARIANTS.md`](./docs/FORMAL_INVARIANTS.md).

---

## Documentation Index

- **MCP Protocol & Store Widget Spec**: [`docs/MCP_AND_EMBED_SPEC.md`](./docs/MCP_AND_EMBED_SPEC.md)
- **Self-Hosting Guide (Convex + Cloudflare + Optional Auth/Stripe)**: [`docs/SELF_HOSTING.md`](./docs/SELF_HOSTING.md)
- **Formal Invariants, Proofs & Counterexamples**: [`docs/FORMAL_INVARIANTS.md`](./docs/FORMAL_INVARIANTS.md)
- **Cost & Zero-Overage Storage Architecture**: [`COST_ARCHITECTURE.md`](./COST_ARCHITECTURE.md)
- **Two-Track Release Governance (`main` vs `staging`)**: [`docs/RELEASE_GOVERNANCE.md`](./docs/RELEASE_GOVERNANCE.md)
- **18-Month Roadmap & Garment Story Intake**: [`docs/ROADMAP_AND_COLD_START.md`](./docs/ROADMAP_AND_COLD_START.md)
- **Contributing Guidelines**: [`CONTRIBUTING.md`](./CONTRIBUTING.md) · **Security Policy**: [`SECURITY.md`](./SECURITY.md)

---

## License

Dual-licensed for open-source builders and independent fashion creators (see [`LICENSE`](./LICENSE)):
- **Source Code, Physics Engines, Worker & MCP Server**: [MIT License](./LICENSE)
- **Curated Reference Garment DNA Specifications & Editorial Copy**: [CC-BY-4.0](./LICENSE)
