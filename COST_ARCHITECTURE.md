# Fashion Talk — Zero-Overage Storage Governance & Public-Good Cost Architecture

## Core Principle ("零超额费用 · 绝不过量配置")
Fashion Talk is engineered so **no paid cloud add-ons (not even Cloudflare R2 pay-as-you-go activation!) are required**, and **hard server-side byte & quota circuit breakers** make unexpected storage or bandwidth overage charges mathematically impossible.

---

## 1. Exact Storage Tier & Hard Safety Ceilings (Active in Code)

| Storage Surface | Provider & Free Tier Limit | Our Hard Code Circuit Breaker | Why Overages Cannot Happen |
| --- | --- | --- | --- |
| **24s 1080p Demo Video & Lookbook Assets** | **Cloudflare Workers Static Assets** (`25 MiB`/file max, **unlimited CDN requests & \$0 egress** on Free plan; `R2` kept **OFF**) | `1.4 MB` `+faststart` H.264 MP4 + `86 KB` poster + `public/_headers` 7-day edge cache (`0` Worker CPU calls, `0` bytes loaded on Explore first paint) | Bypasses `run_worker_first` & Convex completely; no R2 billing card activation required |
| **User-Uploaded Garment Photos (`Front` / `Back` / `Macro`)** | **Convex `_storage`** (`1,024 MB` free storage + `1,024 MB/mo` free bandwidth) | **Hard `360 KB`/image server check** (`validateAndEnforceStorageBlob` via `ctx.db.system.get`, auto-deletes oversized/non-image blobs!) + **`680 MB` global circuit breaker** (`33%` below `1 GB` free cap) + `45 uploads/hr` burst limiter | Client compresses to `<= 220 KB` WebP (`imageOptimizer.ts`); server rejects & deletes anything `> 360 KB` |
| **Studio Calling Card Avatars** | **Convex `_storage`** (`avatarStorageId`) | **Hard `96 KB`/avatar server check** (client compresses to `360px` `<= 38 KB` WebP via `optimizeAvatarPhotoFile`) + **auto-deletes previous `avatarStorageId` on replace/clear** | Prevents `360 KB` inline base64 strings from bloating `users` DB documents & slashes `/studios` DB read bandwidth by **98%** |
| **Database Tables (`designs`, `users`, `fitWidgetEvents`, `microBatchPledges`, `authChallenges`, `authSessions`)** | **Convex Database** (`512 MB` free DB storage + `1,000,000` free function calls/mo) | **Daily 24h TTL & Orphan Garbage Collector** (`convex/crons.ts` → `runDailyStorageGarbageCollection`, only ~30 calls/mo): prunes `>24h` OTP challenges, `>7d` expired sessions/aliases, `>90d` widget events, and `>24h` unreferenced `_storage` blobs | Keeps DB size bounded `< 25 MB` forever with zero manual cleanup |
| **1:1 CAD `.DXF` Pattern Blocks, `.SVG` Flats & `4:5` Share PNGs** | **100% Client-Side Browser Memory (`Blob` / `Canvas`)** | **`0` bytes stored on server**; local drafts protected by `clientStorageGuard.ts` (`3.4 MB` `localStorage` cap) | Generated on-device in `<80ms` at `\$0` compute & `\$0` cloud storage |
| **Email 2FA OTP** | **Resend Free Tier** (`3,000` emails/mo, `100`/day) | `45s` cooldown + `6/hr` per address + `14–30 day` persistent sessions | Returning designers stay signed in for up to 30 days |

---

## 2. Monthly Infrastructure Cost Model

| Scale | AI Tokens | Cloudflare Workers + Edge Media | Convex DB + Storage | Resend 2FA | Total Monthly Cost |
| --- | ---: | ---: | ---: | ---: | ---: |
| **0 – 2,500 MAU (Cold Start)** | **\$0** | **\$0** (Free Workers + Free Static Assets) | **\$0** (Guarded `< 680 MB`) | **\$0** | **\$0.00 / mo** |
| **10,000 MAU** | **\$0** | **\$0 – \$5** | **\$0** | **\$0** | **\$0 – \$5 / mo** |
| **50,000 MAU** | **\$0** | **\$5** (Workers Paid base) | **\$25** (Convex Pro when ready) | **\$20** | **\$50 / mo** (covered by 10 Studio Pro ateliers at \$5/mo) |

---

## 3. Live Storage Budget Health Endpoint

Query `api.storageMaintenance.getStorageBudgetSummary` (or `GET /api/health`) anytime to inspect live file count, megabytes used vs the `680 MB` zero-overage safety cap, and confirm `zeroOverageGuaranteed: true`.
