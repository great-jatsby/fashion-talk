# Fashion Talk — Stripe Computer-Use Agent Handover SOP

> **Purpose**: Hand this file directly to an AI Agent with **Computer Use / Browser Control** on the machine where your Stripe account and verification documents live.
> **Security Rule**: **NEVER** paste `sk_live_...` or `rk_live_...` secret API keys into git commits or public chats. Fashion Talk uses **zero-secret Stripe Payment Links** on the frontend and an **HMAC-verified `whsec_...` Webhook Signing Secret** stored only in Convex environment variables.

---

## 0. Copy-Paste Prompt for Your Computer-Use Agent

Copy the block below and give it to the agent on your Stripe computer:

```text
You are configuring Stripe in the browser (Computer Use) for our live web product "Fashion Talk" (https://fashiontalk.app, staging: https://staging.fashiontalk.app).
Read STRIPE_AGENT_HANDOVER.md from top to bottom and execute Phases 1 through 5 step by step in https://dashboard.stripe.com:
1. Check account activation / verification status first. If Stripe asks for any KYC identity/bank document upload or 2FA SMS/authenticator code that requires the human founder, pause at that exact field, tell me clearly what to confirm, and resume once I approve.
2. Configure Branding & Public Business Details (Phase 1).
3. Create the 3 Products and 3 Payment Links with exact prices, custom fields, and redirect URLs (Phase 2).
4. Activate the Customer Billing Portal link (Phase 3).
5. Create the Webhook endpoints for Production and Staging (Phase 4).
6. Fill out the exact STRIPE_HANDOVER_RETURN block in Phase 5 and save it locally as STRIPE_HANDOVER_RETURN.md (keep whsec_ values local only, never commit to git) so I can bring it back to the Fashion Talk repo agent.
```

---

## 1. Phase 1 — Account Verification, Business Profile & Museum Branding

1. Navigate to `https://dashboard.stripe.com`.
2. **Mode Check**:
   - First inspect the top-right banner/toggle to confirm whether you are configuring **Live mode** (for `https://fashiontalk.app`) or **Sandbox / Test mode** (optional dry-run for `https://staging.fashiontalk.app`).
   - We recommend completing **Account Activation** and creating the **Live mode** links for `https://fashiontalk.app` (and optionally repeating in Test mode if you want test links for staging).
3. **Account Verification / KYC Pre-Flight** (`Settings → Account details` or the top `Activate your account` banner):
   - If not yet activated, use these exact, Stripe-compliant business descriptions (digital open-source SaaS & patronage — low risk, zero physical shipping liability):
     - **Industry**: `Software` / `SaaS` / `Digital products`
     - **Business Website**: `https://fashiontalk.app`
     - **Product Description**:
       > `Fashion Talk (https://fashiontalk.app) is an open-source web application providing deterministic garment fit calculators, digital calling cards, and embeddable sizing widgets for independent fashion designers, sustained by voluntary community patronage and $5/month Studio Pro digital software subscriptions. No physical goods are sold or shipped by Fashion Talk.`
     - **Support Email**: `support@fashiontalk.app` (or founder's preferred public support email)
     - **Statement Descriptor**: `FASHIONTALK` (5–22 uppercase Latin characters)
     - **Shortened Descriptor**: `FTALK`
   - *Human Checkpoint*: If Stripe requests government ID, tax ID / SSN / EIN, bank payout routing, or 2FA, **pause and let Jayson submit/confirm directly**, then continue.
4. **Checkout Branding** (`Settings → Branding`):
   - **Icon / Logo**: Download `https://fashiontalk.app/icons/apple-touch-icon.png` (180×180 bespoke silk shawl-collar emblem) and upload as both Icon and Logo.
   - **Background color**: `#F2F1ED` (Neutral Museum Stone)
   - **Accent / Button color**: `#222225` (Charcoal Ink) or `#A64636` (Atelier Vermilion)
   - Click **Save changes**.

---

## 2. Phase 2 — Create the 3 Products & 3 Payment Links

Fashion Talk runs a clean, 3-tier public-good monetization model with **\$0 platform AI token burn**. Create each product under `Product catalog → + Create product`, then generate its **Payment Link** (`Payments → Payment links → + New`).

---

### Tier A — Community Patron ("Buy the Atelier a Roll of Linen")
Voluntary one-time patronage (`$5` preset, flexible `$3–$500`) for ToC users & open-source supporters.

1. **Go to** `Payments → Payment links → + New`:
2. **Select type**: `Customer chooses what to pay` (under *Products or subscriptions* → `+ Add new product` or *Customer chooses price*, depending on your Stripe UI version):
   - **Title**: `Fashion Talk — Community Patron (Roll of Linen)`
   - **Description**: `Supports open-source, tracker-free garment fit physics, JSON data backups, and public-good hosting for independent fashion creators.`
   - **Currency**: `USD ($)`
   - **Preset amount**: `5.00`
   - **Limits**: Minimum `3.00`, Maximum `500.00`
3. **Options (in the Payment Link builder)**:
   - Uncheck `Collect customers' addresses` (keep checkout ultra-fast 1-tap Apple Pay / Google Pay / Link!).
   - Check **`Add custom fields`** → `+ Add custom field`:
     - **Field type**: `Text`
     - **Label**: `Your @handle or GitHub (optional)`
     - **Required**: **Unchecked (Optional)**
4. **After payment tab**:
   - Select **`Don't show confirmation page`** (Redirect customers to your website)
   - **Redirect URL**:
     ```text
     https://fashiontalk.app/?checkout=patron_thanks
     ```
5. Click **Create link** and copy the generated `https://buy.stripe.com/...` URL as **`VITE_PATRON_DONATION_URL`**.

---

### Tier B — Studio Pro (`$5/month` + `$49/year` Annual Upsell)
Micro-subscription for independent ateliers & Shopify/online boutiques: Verified Atelier Seal, Priority spotlight in AI Agent MCP `fashiontalk_discover_studios` recommendations, and white-label Fit Widget.

1. **Go to** `Product catalog → + Create product`:
   - **Name**: `Fashion Talk — Studio Pro`
   - **Description**: `Verified Atelier Seal on @handle.fashiontalk.app, priority spotlight in AI Agent MCP studio discovery, white-label Shopify/Web Fit-Checker widget, and custom domain support.`
   - **Price 1 (Monthly Default)**:
     - Billing model: `Recurring`
     - Amount: `$5.00 USD`
     - Billing period: `Monthly`
   - Click **`+ Add another price`** on the same product:
   - **Price 2 (Yearly Upsell — 2 months free)**:
     - Billing model: `Recurring`
     - Amount: `$49.00 USD`
     - Billing period: `Yearly`
   - Click **Save product**.
2. **Create Payment Link** (`Payments → Payment links → + New`):
   - **Product**: Select `Fashion Talk — Studio Pro` (`$5.00 USD / month`).
   - Check **`Upsell to annual`** (or *Add annual option*) → select the `$49.00 USD / year` price so studios can toggle to yearly right on checkout!
   - Check **`Allow promotion codes`** (lets Jayson gift free Founding Studio Pro codes like `FOUNDING100` later!).
   - Check **`Add custom fields`** → `+ Add custom field`:
     - **Field type**: `Text`
     - **Label**: `Studio @handle on Fashion Talk`
     - **Required**: **Checked (Required)** *(Our Convex webhook automatically reads this field + `client_reference_id` + customer email to light up `plan: "pro"` on their Calling Card immediately after payment!)*
3. **After payment tab**:
   - Select **`Don't show confirmation page`** (Redirect customers to your website)
   - **Redirect URL**:
     ```text
     https://fashiontalk.app/?checkout=studio_pro_welcome
     ```
4. Click **Create link** and copy the generated `https://buy.stripe.com/...` URL as **`VITE_STUDIO_PRO_CHECKOUT_URL`**.

---

### Tier C — Ethical Weekly Issue Sponsor (`$199` One-Time)
Single weekly issue sponsorship slot for sustainable textile mills, pattern CAD tools, or AI creative tools (zero user-tracking ads).

1. **Go to** `Product catalog → + Create product`:
   - **Name**: `Fashion Talk — Weekly Open Textile & Design Issue Sponsor`
   - **Description**: `Exclusive 7-day ethical sponsor credit on Fashion Talk Explore & /llms.txt reaching global independent fashion designers and AI-native creators (zero tracking pixels).`
   - **Price**: `One-off` (One-time), `$199.00 USD`.
   - Click **Save product**.
2. **Create Payment Link** (`Payments → Payment links → + New`):
   - **Product**: Select `Fashion Talk — Weekly Open Textile & Design Issue Sponsor` (`$199.00 USD`).
   - Check **`Allow promotion codes`**.
   - Check **`Add custom fields`** → add 2 fields:
     1. `Text` — Label: `Brand or Textile Mill Name` — **Required**
     2. `Text` — Label: `Target Website URL` — **Required**
3. **After payment tab**:
   - Select **`Don't show confirmation page`**
   - **Redirect URL**:
     ```text
     https://fashiontalk.app/?checkout=sponsor_received
     ```
4. Click **Create link** and copy the generated `https://buy.stripe.com/...` URL as **`VITE_ISSUE_SPONSOR_URL`**.

---

## 3. Phase 3 — Activate Self-Serve Customer Billing Portal

So Studio Pro subscribers can update cards, download invoices, or cancel anytime in 1 click without emailing support:

1. Navigate to `Settings → Billing → Customer portal`.
2. Ensure the following are toggled **ON**:
   - `Allow customers to cancel subscriptions` (Cancel at end of billing period)
   - `Allow customers to switch plans` (Monthly ↔ Yearly)
   - `Allow customers to update payment methods`
   - `Invoice history`
3. Under **Default redirect link**, enter: `https://fashiontalk.app`
4. Click **Save changes**, then under **Activate link** (top right of Customer Portal settings), click **Activate link** and copy the `https://billing.stripe.com/p/login/...` URL as **`VITE_STRIPE_PORTAL_URL`**.

---

## 4. Phase 4 — Configure Zero-Touch Stripe Webhook (Automatic `Studio Pro` Activation)

The Fashion Talk backend (`convex/http.ts` + Cloudflare Worker edge proxy) ALREADY implements Web Crypto HMAC-SHA256 signature verification at **`POST /api/stripe-webhook`**!
When a studio completes checkout on Tier B, the webhook automatically sets `users.plan = "pro"` in Convex, lighting up their **Verified Studio Pro** badge and boosting them to top priority in AI Agent MCP `fashiontalk_discover_studios` queries.

1. In **Live mode**, go to `Developers → Webhooks → + Add destination` (or `+ Add endpoint`):
   - **Endpoint URL**:
     ```text
     https://fashiontalk.app/api/stripe-webhook
     ```
   - **Description**: `Fashion Talk Production — Studio Pro Entitlement Sync`
   - **Events to send** (select these 3 events):
     - `checkout.session.completed`
     - `customer.subscription.updated`
     - `customer.subscription.deleted`
   - Click **Add endpoint**, then click **Reveal** under **Signing secret** and copy `whsec_...` as **`PROD_STRIPE_WEBHOOK_SECRET`**.
2. *(Optional)* Switch to **Sandbox / Test mode**, go to `Developers → Webhooks → + Add endpoint`:
   - **Endpoint URL**:
     ```text
     https://staging.fashiontalk.app/api/stripe-webhook
     ```
   - Same 3 events (`checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`).
   - Copy the test `whsec_...` as **`STAGING_STRIPE_WEBHOOK_SECRET`**.

---

## 5. Phase 5 — Return Payload Template (Fill Out & Bring Back to Repo Agent)

Once Phases 1–4 are complete, fill out every value below and hand this block back to Jayson so the Fashion Talk repo agent can wire both Staging and Production in 30 seconds:

```yaml
# ============================================================================
# FASHION TALK — STRIPE HANDOVER RETURN PAYLOAD
# Save locally. Do NOT commit whsec_ secrets to public GitHub!
# ============================================================================

stripe_account_status:
  kyc_verified_and_payouts_enabled: true # true | pending_review | action_required
  statement_descriptor: "FASHIONTALK"
  configured_at_utc: "YYYY-MM-DDTHH:MM:SSZ"

# 1. Public Frontend URLs (Safe for .env.production / .env.staging / GitHub Actions vars)
public_links_live:
  VITE_PATRON_DONATION_URL: "https://buy.stripe.com/REPLACE_ME_PATRON"
  VITE_STUDIO_PRO_CHECKOUT_URL: "https://buy.stripe.com/REPLACE_ME_STUDIO_PRO"
  VITE_ISSUE_SPONSOR_URL: "https://buy.stripe.com/REPLACE_ME_SPONSOR"
  VITE_STRIPE_PORTAL_URL: "https://billing.stripe.com/p/login/REPLACE_ME_PORTAL"

# Optional Test-Mode links if Sandbox was also created for staging.fashiontalk.app
public_links_test_optional:
  VITE_PATRON_DONATION_URL: ""
  VITE_STUDIO_PRO_CHECKOUT_URL: ""
  VITE_ISSUE_SPONSOR_URL: ""
  VITE_STRIPE_PORTAL_URL: ""

# 2. Private Webhook Signing Secrets (Set ONLY via `npx convex env set`, NEVER commit!)
private_webhook_secrets:
  PROD_STRIPE_WEBHOOK_SECRET: "whsec_REPLACE_ME_LIVE"
  STAGING_STRIPE_WEBHOOK_SECRET: "whsec_REPLACE_ME_TEST_OPTIONAL"
```

### Exact 30-Second Private Secret Activation Commands (Run Locally — Never Commit Secrets)

Public `buy.stripe.com` links (`test_...` for Staging, live links for Production) and exact Product/Price/Payment-Link allowlists (`convex/billingRules.ts`) are already wired into `.env.staging`, `.env.production`, and Convex!

To unlock live checkouts ("先接通回调，再开放正式收款入口") and 1-click authenticated Customer Billing Portal sessions, inject the private secrets directly into each Convex deployment on your local machine:

1. **Inject Webhook Signing Secrets (Unlocks Studio Pro & Live Checkouts Automatically — Zero Redeploy Needed)**:
   ```bash
   # 1A. Staging (fast-tern-486 on Sandbox acct_1TWbdJRu3Ze2yenx)
   npx convex env set STRIPE_WEBHOOK_SECRET "whsec_YOUR_STAGING_SIGNING_SECRET"

   # 1B. Production (valiant-gnat-522 on Live acct_1TWbd1Rw2Vo72sFj)
   npx convex env set STRIPE_WEBHOOK_SECRET "whsec_YOUR_PROD_SIGNING_SECRET" --prod
   ```

2. **Inject Least-Privilege Restricted API Keys for Short-Lived Authenticated Billing Portal Sessions (`convex/billingActions.ts`)**:
   - In Stripe Dashboard (`Developers → API keys → + Create restricted key`), grant ONLY:
     - `Customer portal`: **Write** (creates isolated non-default Fashion Talk portal configuration & short-lived sessions)
     - `Customers`: **Read** & `Subscriptions`: **Read** & `Invoices`: **Read** (verifies cross-service Customer isolation)
   ```bash
   # 2A. Staging Sandbox Restricted Key + Dedicated Non-Default Portal Configuration ID
   npx convex env set STRIPE_RESTRICTED_KEY "rk_test_YOUR_SANDBOX_RESTRICTED_KEY"
   npx convex env set STRIPE_PORTAL_CONFIGURATION_ID "bpc_1UmD6ORu3Ze2yenx5dp3nQPM"

   # 2B. Production Live Restricted Key + Dedicated Non-Default Portal Configuration ID
   npx convex env set STRIPE_RESTRICTED_KEY "rk_live_YOUR_LIVE_RESTRICTED_KEY" --prod
   npx convex env set STRIPE_PORTAL_CONFIGURATION_ID "bpc_1UmD8wRw2Vo72sFjajHUoZoQ" --prod
   ```
