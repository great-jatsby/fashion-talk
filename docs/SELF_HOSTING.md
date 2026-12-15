# Self-Hosting Guide (Convex + Cloudflare Workers)

Fashion Talk is engineered to run **100% locally with zero cloud accounts**, and can be self-hosted end-to-end on the free tiers of **Convex** and **Cloudflare Workers** with zero fixed monthly infrastructure cost.

---

## Mode A · Local Offline / Zero-Account Mode (Fastest)

All deterministic garment engines (`fitPhysics`, `storeFitVerdictEngine`, `fitPassportEngine`, `fashionNlu`, `cutSheetEngine`, `dxfPatternExporter`, `garmentCutout`, `shareCodec`, `cardPreviewCodec`) execute client-side with zero backend dependencies:

```bash
git clone https://github.com/great-jatsby/fashion-talk.git
cd fashion-talk
cp .env.example .env.local
npm install
npm run dev
```

Open `http://localhost:5173`. Drafts, likes, fit profiles, and `#look=` / `/preview/@handle?c=` / `/twin` / `/fit` links work immediately.

---

## Mode B · Full Cloud Self-Hosting (Realtime Studios, 2FA Auth & Open MCP)

### 1. Prerequisites
- Node.js `>= 20`
- A free [Convex](https://www.convex.dev/) account (realtime database, file storage & `/api/mcp` HTTP actions)
- A free [Cloudflare](https://workers.cloudflare.com/) account (global edge hosting, dynamic SVG Open Graph cards & PoP SWR cache)

### 2. Provision Convex Backend (`staging` & optional `production`)

```bash
# Authenticate Convex CLI and create your project
npx convex dev --once
```

Copy your generated `.convex.cloud` and `.convex.site` URLs into `.env.local` (or `.env.staging` / `.env.production`):

```env
VITE_APP_ENV=staging
VITE_SITE_URL=https://staging.your-domain.com
VITE_CONVEX_URL=https://your-deployment-123.convex.cloud
VITE_CONVEX_SITE_URL=https://your-deployment-123.convex.site
```

Seed the initial 10 curated CC-BY-4.0 reference garments and studio profiles (internal mutation):

```bash
npx convex run seed:seedInitialShowcase
```

### 3. Configure Optional Passwordless 2FA Email OTP (Resend)

Without `RESEND_API_KEY`, studio Calling Card previews (`/preview/@handle?c=...`), local creation, and public exploration still work out of the box. To enable live 6-digit email OTP studio claiming:

```bash
npx convex env set RESEND_API_KEY "re_YOUR_RESEND_API_KEY"
npx convex env set RESEND_FROM_EMAIL "Your Atelier <auth@your-domain.com>"
npx convex env set FASHION_TALK_ENV "staging"
```

> **Security rule**: Never place `RESEND_API_KEY`, `STRIPE_WEBHOOK_SECRET`, or `STRIPE_RESTRICTED_KEY` inside `VITE_*` variables or Git files. All secrets live exclusively in `npx convex env`.

### 4. Configure Optional Stripe Patronage / Studio Pro Webhooks

Fashion Talk supports optional zero-secret frontend Stripe Payment Links paired with HMAC-SHA256 verified Convex webhooks (`POST https://<your-deployment>.convex.site/api/stripe/webhook`):

1. Update your public `buy.stripe.com` URLs in `.env.staging` (`https://buy.stripe.com/test_...` only) and `.env.production` (live `https://buy.stripe.com/...` only). Note that `sanitizeStripePaymentLinkForEnv` strictly rejects cross-environment links.
2. If customizing product/price IDs for your own Stripe account, update `STRIPE_COMMERCE_CATALOG` in `convex/billingRules.ts`.
3. Set backend secrets in Convex:
   ```bash
   npx convex env set STRIPE_WEBHOOK_SECRET "whsec_YOUR_ENDPOINT_SECRET"
   npx convex env set STRIPE_RESTRICTED_KEY "rk_test_YOUR_LEAST_PRIVILEGE_KEY"
   npx convex env set STRIPE_PORTAL_CONFIGURATION_ID "bpc_YOUR_ISOLATED_PORTAL_CONFIG"
   ```

### 5. Deploy to Cloudflare Workers Edge

Update `routes` and `CONVEX_SITE_URL` inside `wrangler.jsonc` for your domain, authenticate Wrangler, and deploy:

```bash
npx wrangler login
npm run typecheck && npm test
npm run deploy:staging
```

For production releases, Fashion Talk enforces a two-track guard (`scripts/guard-prod-deploy.mjs`) requiring a clean `main` branch and explicit confirmation:

```bash
git checkout main
CONFIRM_PROD_DEPLOY=1 npm run convex:prod
CONFIRM_PROD_DEPLOY=1 npm run deploy:prod
```

---

## Optional Zero-Egress Demo Video Hosting (Cloudflare R2)

To host custom 1080p demo reels outside Git and outside Convex's 1 GB free bandwidth quota:

```bash
npx wrangler r2 bucket create fashion-talk-media
npm run media:r2 -- --bucket=fashion-talk-media --domain=https://media.your-domain.com
```
