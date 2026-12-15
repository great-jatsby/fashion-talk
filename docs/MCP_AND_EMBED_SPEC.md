# Open Garment DNA v2, 12-Tool MCP Protocol & Store Embed Specification

Fashion Talk exposes an open, zero-lock-in protocol layer so personal AI agents (Claude, Cursor, ChatGPT, Windsurf, custom MCP clients) and independent e-commerce storefronts (Shopify, Webflow, Squarespace, Notion) can read, verify, and publish computable garments at **`$0` platform API fee**.

---

## 1. Discovery Endpoints

| Endpoint | Format | Purpose |
| :--- | :--- | :--- |
| `GET /.well-known/mcp.json` | JSON | Official MCP Server discovery manifest & endpoint metadata |
| `GET /llms.txt` | Markdown | Agent-readable directory of capabilities, routes, and schemas |
| `POST /api/mcp` | JSON-RPC 2.0 | Streamable HTTP MCP endpoint (`initialize`, `tools/list`, `tools/call`) |
| `GET /api/studios.json` | JSON | Edge-cached (`caches.default` SWR) directory of independent studios |
| `GET /api/feed.json` | JSON | Edge-cached public catalog of Open Garment DNA pieces |
| `GET /@:handle/card.json` | JSON | Machine-readable studio calling card & portfolio metadata |
| `GET /look/:slug/dna.json` | JSON | Raw `fashion-talk/garment-dna/v2` specification for a single piece |

---

## 2. Connecting Your AI Agent (1-Click or JSON Config)

### Claude Desktop / Cursor / Windsurf (`mcp.json`)

- **Read-only discovery, fit calculation, cut-sheet grading & sample-room matching** (no token needed):
  ```json
  {
    "mcpServers": {
      "fashion-talk": {
        "url": "https://fashiontalk.app/api/mcp"
      }
    }
  }
  ```
- **Authenticated publishing under your `@handle` studio** (generate an `ft_live_...` token after signing in on Fashion Talk):
  ```json
  {
    "mcpServers": {
      "fashion-talk": {
        "url": "https://fashiontalk.app/api/mcp",
        "headers": {
          "Authorization": "Bearer ft_live_YOUR_STUDIO_TOKEN"
        }
      }
    }
  }
  ```

---

## 3. All 12 MCP Tools (`POST /api/mcp`)

| # | Tool Name | Auth | Description |
| :---: | :--- | :---: | :--- |
| 1 | `fashiontalk_list_looks` | Public | Browse/filter public garments by category, texture, or sort order (`newest` / `popular`). |
| 2 | `fashiontalk_get_look_dna` | Public | Fetch full `GarmentDNA` v2, fabrics, hex swatches, and remix lineage by `slug`. |
| 3 | `fashiontalk_list_studios` | Public | Discover independent fashion studios, specialties, locations, and commission availability. |
| 4 | `fashiontalk_get_studio_card` | Public | Retrieve a studio's digital calling card, signature palette, and published looks by `handle`. |
| 5 | `fashiontalk_check_fit` | Public | Deterministically evaluate garment hem drop, sleeve ease, size (`XS–XL`), and return risk for `heightCm` (`148–200`) + `build`. |
| 6 | `fashiontalk_compose_garment` | Public | Convert a natural-language brief (`EN`/`ES`/`ZH`) into structured `GarmentDNA` v2 + `XS–XL` measurements. |
| 7 | `fashiontalk_generate_cutsheet` | Public | Build a sample-room production cut-sheet (`XS–XL` graded table, `145 cm` bolt yardage, BOM, seam spec). |
| 8 | `fashiontalk_climate_capsule` | Public | Recommend a breathable/insulated GSM capsule rotation for a target `tempC` and weather condition. |
| 9 | `fashiontalk_critique_design` | Public | Run deterministic GSM-vs-silhouette drape analysis and generate Midjourney / GPT / Jimeng render prompts. |
| 10 | `fashiontalk_match_sampleroom` | Public | Rank verified low-MOQ (`1–30 pcs`) ethical sample rooms by fabric specialty and target MOQ + generate RFQ brief. |
| 11 | `fashiontalk_microbatch_drops` | Public | Inspect active zero-inventory Group-Bespoke co-runs with Petite (`-6cm`) / Standard / Tall (`+6cm`) hem-block rollups. |
| 12 | `fashiontalk_publish_look` | `ft_live_...` | Publish a validated `GarmentDNA` v2 creation or remix directly to the creator's `@handle` studio card. |

### Example `tools/call` Request (`curl`)

```bash
curl -sS -X POST https://fashiontalk.app/api/mcp \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/call",
    "params": {
      "name": "fashiontalk_check_fit",
      "arguments": {
        "slug": "ft-001-rain-night-trench",
        "heightCm": 158,
        "build": "petite",
        "locale": "en"
      }
    }
  }'
```

---

## 4. `fashion-talk/garment-dna/v2` JSON Schema Overview

```json
{
  "schema": "fashion-talk/garment-dna/v2",
  "protocol": "fashion-talk/v1",
  "license": "CC-BY-4.0",
  "issueCode": "FT-001",
  "title": "雨夜墨青 · 宋领解构风衣",
  "titleEn": "Rain-Night Ink-Teal Song Collar Trench",
  "authorHandle": "@lin_atelier",
  "voiceQuote": "Translucent ink-teal heavy mulberry silk layered with sheer organza, Song stand collar, asymmetric frog closures, and ankle-grazing belt.",
  "dna": {
    "category": "trench",
    "silhouette": "oversized",
    "collar": "mandarin",
    "sleeves": "wide",
    "length": "midi",
    "primaryTexture": "organza",
    "palette": [
      { "name": "雨夜墨青", "nameEn": "Rain Ink Teal", "hex": "#1E3A3A", "role": "primary" },
      { "name": "青灰雾色", "nameEn": "Celadon Mist", "hex": "#8FA6A3", "role": "secondary" },
      { "name": "古铜微金", "nameEn": "Aged Brass", "hex": "#AD824B", "role": "accent" }
    ],
    "fabrics": [
      { "name": "重磅哑光桑蚕丝", "nameEn": "Heavy Matte Mulberry Silk", "percentage": 72, "texture": "silk", "weightGsm": 240 },
      { "name": "真丝欧根纱", "nameEn": "Sheer Silk Organza", "percentage": 28, "texture": "organza", "weightGsm": 65 }
    ],
    "details": ["frog-buttons", "belt", "layered-panel"],
    "styleTags": ["Neo-Eastern", "Architectural", "Rain Silk"],
    "season": "Trans-Seasonal",
    "occasion": "City Commute · Exhibition"
  }
}
```

> **Invariants enforced on all DNA records**: `fabrics` percentages are positive integers summing strictly to `100`; `weightGsm ∈ [40, 800]`; `palette` swatches use `#RRGGBB` hex codes.

---

## 5. 1-Line Storefront Fit-Checker Widget (`/embed/fit-widget.js`)

Independent brands can embed interactive `150–190 cm` proportion & return-prevention checks on any product page with **1 `<script>` tag** or a responsive `<iframe>`:

```html
<!-- Option A: Floating or Inline Zero-Dependency Script SDK -->
<script
  async
  src="https://fashiontalk.app/embed/fit-widget.js"
  data-look="ft-001-rain-night-trench"
  data-studio="lin_atelier"
  data-position="floating"
  data-label="Check Your Height Fit (150–190cm)"
></script>

<!-- Option B: Direct Responsive Iframe (Shopify Custom Liquid / Notion / Webflow) -->
<iframe
  src="https://fashiontalk.app/embed/look/ft-001-rain-night-trench"
  width="100%"
  height="560"
  style="border:0;border-radius:16px"
  loading="lazy"
  title="Check Height Fit"
></iframe>
```

### Supported `data-*` Attributes

| Attribute | Default | Values / Notes |
| :--- | :--- | :--- |
| `data-look` | `ft-001-rain-night-trench` | Published garment `slug` on Fashion Talk |
| `data-studio` | `atelier` | Studio `@handle` (tracks anonymized ROI & return-saved telemetry) |
| `data-position` | `floating` | `floating` (bottom-right pill + drawer) or `inline` (mounts directly in place) |
| `data-label` | `Check Height Fit` | Custom button copy in your storefront's language |
| `data-white-label` | `false` | `true` hides Fashion Talk footer attribution for verified Studio Pro plans |
