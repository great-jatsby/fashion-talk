# Fashion Talk — Branch, Environment & Release Governance

## 1. Strict Two-Track Environment Isolation

| Track | Git Branch | Web Origin & Worker | Convex Deployment | Stripe Account & Portal Config | Policy |
| --- | --- | --- | --- | --- | --- |
| **Production (Stable Baseline)** | `main` (tagged `v3.5.0-prod` at `7500776`) | `https://fashiontalk.app` (`fashion-talk-prod`) | `valiant-gnat-522` | Live `acct_1TWbd1Rw2Vo72sFj` · `bpc_1UmD8wRw2Vo72sFjajHUoZoQ` | **Frozen stable release.** Never deploy ongoing experiments here without explicit founder sign-off (`CONFIRM_PROD_DEPLOY=1`). |
| **Staging (Active CPO Lab)** | `staging` | `https://staging.fashiontalk.app` (`fashion-talk-staging`) | `fast-tern-486` | Sandbox `acct_1TWbdJRu3Ze2yenx` · `bpc_1UmD6ORu3Ze2yenx5dp3nQPM` (`test_...` links ONLY) | **Active continuous product evolution.** All new UX, mobile polish, AI features, and conversion funnels ship & iterate here first. |

## 2. Automated Safety Guards

1. **CLI Production Freeze Gate (`scripts/guard-prod-deploy.mjs`)**:
   - `npm run convex:prod` and `npm run deploy:prod` automatically invoke `node scripts/guard-prod-deploy.mjs`.
   - Any attempt to run a production deploy from `staging`, with uncommitted files, or without `CONFIRM_PROD_DEPLOY=1` aborts immediately with exit code `1`.
2. **Zero Cross-Environment Payment Link Leakage (`convex/billingRules.ts`)**:
   - `sanitizeStripePaymentLinkForEnv` guarantees `staging` builds physically reject non-`/test_` Stripe links and `production` builds physically reject `/test_` links.
3. **Portal Default-Fallback Interception (`validatePortalConfigurationForEnv`)**:
   - Both environments validate `STRIPE_PORTAL_CONFIGURATION_ID` against the exact pinned `bpc_...` ID before calling Stripe so unrelated services and default portal configs are never touched.

## 3. Standard Staging Iteration Workflow

```bash
# 1. Verify active branch is staging
git checkout staging

# 2. Typecheck & run full unit test suite
npm run typecheck && npm test

# 3. Sync Staging Convex schema/functions & deploy Staging Worker
npm run convex:staging
npm run deploy:staging
```

## 4. Promoting a Verified Staging Milestone to Production (Founder-Approved Only)

Only when the founder explicitly approves promoting a `staging` milestone to `main`:

```bash
git checkout main
git pull origin main
git merge staging --no-edit
git push origin main
CONFIRM_PROD_DEPLOY=1 npm run convex:prod
CONFIRM_PROD_DEPLOY=1 npm run deploy:prod
git checkout staging
```
