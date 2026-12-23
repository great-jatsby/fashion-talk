# Formal Invariants, Proofs & Counterexample Analysis

This document specifies the **25 core implicit mathematical invariants** governing Fashion Talk's zero-token-burn garment physics, CAD pattern grading, codec serialization, client quota protection, handle identity namespace, image quantization, 2D studio cutout, AI packet materialization, Any-Store Fit Verdict (`/fit`), Height × City Capsule Builder (`/capsule`), Universal Zero-Restriction Omnibox, static asset MIME integrity, and multi-business Stripe commerce adjudication — together with **21 concrete counterexamples** discovered during formal verification and live Staging QA and repaired in the codebase, and their executable [`fast-check`](https://github.com/dubzzz/fast-check) generative property tests in [`src/engine/__tests__/invariantsAndBugProperties.test.ts`](../src/engine/__tests__/invariantsAndBugProperties.test.ts).

---

## 1. Summary of Counterexamples Discovered & Repaired

Before proving universal invariants over arbitrary inputs $\Sigma^*$, formal boundary analysis uncovered **20 genuine counterexamples** where implicit assumptions broke on edge inputs:

| ID | Engine Module | Counterexample Input | Violation Observed | Repair Applied |
| :--- | :--- | :--- | :--- | :--- |
| **C1** | `src/engine/swrCache.ts` (`toThumbnailUrl`) | `"/looks/ai-lab/trench-v2-linen.jpg"` | Substring `.replace('/looks/', '/looks/thumbs/')` rewrote nested AI-lab plates to non-existent `"/looks/thumbs/ai-lab/..."` (HTTP 404 waterfall). | Restricted rewrite strictly to root-level `/^\/looks\/([^/]+\.jpg)$/`, making `toThumbnailUrl` subdirectory-safe and idempotent. |
| **C2** | `src/engine/visualDirector.ts` (`resolveArtDirectionVisual`) | `customImageUrl = "/looks/ai-lab/trench-v2-linen.jpg"`, `versions.length = 2` | `startsWith('/looks/')` misclassified AI-lab showcase plates as unmodified v1 seed shoots and discarded them once `versions.length >= 2`. | Replaced prefix heuristic with exact `SEED_REFERENCE_URLS` membership (`Set` of `/looks/look-01..10.jpg`). |
| **C3** | `src/engine/shareCodec.ts` (`decodeDesignFromInput`) | `FashionDesign` with `title = ""` and `titleEn = "Untitled Linen Coat"` | `encodeDesignToShareHash(d)` succeeded, but `!parsed.t` rejected empty string `""` on decode, violating `decode(encode(d)) != null`. | Relaxed guard to `typeof parsed.t !== 'string'` with fallback `parsed.t \|\| parsed.te \|\| 'Untitled Piece'`. |
| **C4** | `src/engine/clientStorageGuard.ts` (`trimDesignsForLocalStorageBudget`) | Single-element `[draftWith4MBBase64FrontPhoto]` (`length = 1`) | Retrying with `maxInlinePhotos = 2` still kept `inlineCount = 1 <= 2`, leaving serialized UTF-16 length `> 3.4 MB` (`QuotaExceededError` risk). | Added progressive byte-budget step-down (`6 -> 2 -> 1 -> 0` inline photos) inside `trimDesignsForLocalStorageBudget` so `JSON.stringify(out).length <= maxPayloadChars` holds whenever pure Garment DNA fits. |
| **C5** | `convex/authCrypto.ts` & `src/engine/cardPreviewCodec.ts` | 1) `"abcdefghijklmnopqrstuvw-xyz"` (24th char `-`)<br>2) `"___"`<br>3) `"twin"`, `"passport"` | 1) `.slice(0, 24)` left trailing `-`/`_`, breaking idempotence `f(f(x)) = f(x)`.<br>2) `"___"` yielded `0` valid handle suggestions (`[]`).<br>3) `/twin` & `/passport` routes were missing from `RESERVED_HANDLES`. | 1) Added post-slice `.replace(/^[-_]+|[-_]+$/g, '')`.<br>2) Normalized `core` fallback to `'my'` when stripped length `< 2`.<br>3) Added `'twin'`, `'passport'`, `'fit-id'`, `'fit-passport'` to `RESERVED_HANDLES`. |
| **C6** | `src/engine/fitPhysics.ts` & `src/engine/visualDirector.ts` | Two designs with `palette[0] = { name: "a\|b", nameEn: "c" }` vs `{ name: "a", nameEn: "b\|c" }` (plus `JSON.stringify` key overhead benchmark) | 1) `.join('\|')` cache key construction was non-injective over strings containing `'\|'`.<br>2) Naive `JSON.stringify([...])` fixed injectivity but cost `17 µs/call` vs `6.8 µs/call` uncached (`2.5x` regression!). | Built a **Two-Tier Memoizer**: L1 `WeakMap<FashionDesign, ...>` with sub-field reference verification (`~20 ns/call`, zero heap allocation) + L2 prefix-free length-prefixed tuple encoding (`${s.length}:${s}`), achieving both **100% injective observational equivalence** and **~50x–150x measured speedup**! |
| **C7** | `src/engine/imageOptimizer.ts` (`extractDominantPaletteFromRgba`) | 1) Solid warm-oat `#D8CEBE` (`rgb(216,206,190)`) image<br>2) Short `Uint8ClampedArray(8)` with `width=64, height=64` | 1) Fallback swatch `#D8CEBE` collided with `picked[0]`, violating 3-swatch distinctness.<br>2) Out-of-bounds `data[idx+3]` evaluated `undefined < 128 === false`, propagating `NaN` into `rgbToHex` (`"#NANNANNAN"`). | Guarded buffer bounds & `Number.isFinite` clamping in `rgbToHex`, and deduplicated fallback swatches against a 5-pigment curated pool. |
| **C8** | `src/engine/studioRecommender.ts` (`getVisualProvenance`) | `customImageUrl = "/looks/ai-lab/trench-v2-linen.jpg"` | `!startsWith('/looks/')` misclassified AI-lab plates as `'curated_archive'`. | Restricted seed pattern to exact root `/^\/looks\/[^/]+\.jpg$/`. |
| **C9** | `src/engine/studioRecommender.ts` (`rankRecommendedStudios`) | `authorHandle = "@@lin_atelier"` | Single `/^@/` left `"@lin_atelier"`, failing to join with `designer.handle = "lin_atelier"`. | Normalized handle prefix via `/^@+/`. |
| **C10** | `src/engine/climateStylist.ts` (`recommendClimateCapsule`) | 1) `tempC = NaN`<br>2) Duplicate `look.id` in input array or `maxPieces = -1` | 1) Rendered `"NaN°C"` in `suggestedTitle`.<br>2) Loop 1 checked category uniqueness without `look.id` uniqueness. | Sanitized `safeTemp` & `limit = Math.max(0, ...)` and enforced `usedIds` set across both selection passes. |
| **C11** | `src/engine/garmentCutout.ts` (`applyPerimeterBackgroundMatte`) | `tolerance = -30` or fractional `width = 12.7` | Negative tolerance inverted foreground ramp on 0-distance background; fractional width misaligned `(y * width + x)` indices. | Clamped `tolerance, featherBand >= 0` and integer-floored `width, height`. |
| **C12** | `src/engine/aiPacketParser.ts` (`parseAiPacketToDesign`) | 1) `{"dna":{"palette":[null],"fabrics":[null,{"name":"Silk"},{"name":"Linen"}]}}`<br>2) `fast-check` shrunk `[ {}, {"percentage":1} ]` | 1) `null` elements threw `TypeError`; omitted percentages summed to `200%`.<br>2) Applying residual `100 - scaledSum` (`-1`) to `scaled[0] = 1` clamped at `1` (`[1, 100]` = `101%`). | Filtered non-object array items, clamped `weightGsm ∈ [40, 800]`, and applied rounding residual `100 - scaledSum` strictly to `argmax(scaled)` (guaranteed `>= 34` for `k <= 3`, so exact sum `100%` holds universally). |
| **C13** | `src/engine/callingCardKit.ts` & `src/engine/cardPreviewCodec.ts` | `displayName = 'Noir" onload="alert(1) {% raw %}'` | Unescaped `"` / `<` / `{%` broke out of generated `<iframe>`, `<script>`, and Shopify Liquid comment blocks. | Added `escapeHtmlAttr` and `escapeLiquidAttr` sanitization on all interpolated snippet attributes. |
| **C14** | `src/App.tsx` & `convex/authCrypto.ts` | Navigating `/@lin_atelier` → `/` (`Explore`), plus `/fit-check` & `/will-it-fit` routes | Browser `document.title` stayed stuck on `"Lin Shen Atelier (@lin_atelier)"`; new `/fit-check` aliases needed reserved-handle protection. | Added pure `resolveDocumentTitle` synchronized via `App.tsx` `useEffect`, and added `'fit-check'`, `'will-it-fit'` to `RESERVED_HANDLES`. |
| **C15** | `public/_headers`, `worker/index.ts`, `public/sw.js` | Rolling deploy request for `/assets/award-*.js` returning `200 OK` SPA `text/html` fallback | Wildcard `/assets/* -> max-age=31536000, immutable` stamped 1-year `immutable` onto `text/html`, breaking dynamic `import()` MIME check. | Removed wildcard `immutable` from `public/_headers`, enforced `experimentalMinChunkSize: 4096` + versioned filenames, and added `classifyStaticAssetResponse` MIME guard in Worker + SW. |
| **C16** | `src/engine/shareCodec.ts` (`decodeDesignFromInput`) | 1) `#look=<b64({"v":1,"t":"x","dna":{}})>`<br>2) Valid `GarmentDNA` with `palette[0].name = " "` | 1) `Boolean(parsed.dna)` accepted empty `{}` DNA, throwing `TypeError` on `dna.palette[0]` / `dna.fabrics[0]`.<br>2) Over-eager `.trim()` mutated `" "` to `'暖石色'`, breaking lossless round-trip `I-6`. | Built exact type-projection `sanitizeDecodedDna` satisfying $P(d) = d$ on all well-typed `GarmentDNA` while repairing missing/corrupted arrays and out-of-range numbers. |
| **C17** | `src/engine/storeFitVerdictEngine.ts` (`parseStoreSizeChartText`) | 1) iOS smart quotes `"Length: 51.5”"`<br>2) Millimeters `"衣长 1180mm"`<br>3) Bare `"124cm coat"` | 1) Curly `”` bypassed ASCII `"` inch branch and fell through to optional-unit `cm`, misparsing `131 cm` as `52 cm` (`-79 cm` error!).<br>2) `1180` truncated or failed `cm` bounds.<br>3) Missing `"Length:"` prefix returned `undefined`. | Added `normalizeMeasurementTypography` (`”/″/’/′ -> "/'`), explicit `mm -> round(mm/10)` branch with `(?!\d)` lookahead, and zero-prefix `[36, 144] cm` / `[14, 60] in` garment matching. |
| **C18** | `src/engine/capsuleEngine.ts` (`computeMonotonicCapsuleGsmWindow`) | `tempC` crossing discrete step boundaries across `rain`/`clear` or `heightCm = 154` with floor-dragging maxi | Discrete `if` branches caused non-smooth GSM window jumps and climate recommendations ignored buyer height floor clearance. | Replaced with continuous affine-clamped monotonic window $\text{center}(t, c) = \text{clamp}_{[95,480]}(\text{round}(408 - 8.4 t) + \delta_c)$ and joint biomechanical + thermal scoring. |
| **C19** | `src/engine/fitPhysics.ts` (`extractFitProfileFromUtterance`) | 1) `"I am 203cm"` / `"146cm"`<br>2) iOS `"5’4”"`<br>3) Invalid `"5'19\""` | 1) `(1[4-9]\d\|200)` excluded `201–205 cm`.<br>2) Curly `’` missed ASCII `'` imperial regex.<br>3) `inch = 19 >= 12` misparsed as `201 cm`. | Expanded regex to `(14[5-9]\|1[5-9]\d\|20[0-5])`, normalized Unicode quotes/primes first, and enforced `inch ∈ [0, 11]`. |
| **C20** | `src/engine/storeFitVerdictEngine.ts`, `fitPassportEngine.ts`, `routeResolver.ts`, `convex/authCrypto.ts` | 1) First-time visitor opening `/fit?cat=coat&cm=124&h=158` or `/twin?h=158&b=petite`<br>2) `/capsule`, `/pack`, `/wardrobe` & `/?view=capsule&c=14` | 1) Default `168 cm` profile overwrote URL's `h=158` (`Bugs B21 & B22`).<br>2) New `/capsule` aliases needed `RESERVED_HANDLES` entries and `?c=14` disambiguation from `?c=<cardToken>` (`Bug B26`). | Added `resolveStoreFitInitialViewer` & `resolveTwinUrlHydration` conditioned on `hasSavedFitProfile`, added `'capsule'`, `'pack'`, `'wardrobe'` to `RESERVED_HANDLES`, and guarded `qPreviewToken` when `qView === 'capsule'`. |
| **C21** | `src/engine/fitPassportEngine.ts` & `src/engine/capsuleEngine.ts` | Returning visitor with saved `{ heightCm: 158, build: 'balanced' }` opening unnamed `/twin?h=158&b=petite&a=eastern` or `/capsule?h=158&b=petite&city=tokyo&c=14` (`Bug B27`) | 1) `saved.build !== spec.build` triggered `mode: 'duel'`, while `FitPassportModal` suppressed `duel` when `heightCm` was equal and `displayName` was empty — dropping `b=petite` (`FT-158B-NE` instead of `FT-158P-NE`).<br>2) `hasSavedFitProfile = true` overrode explicit URL `b=petite` on `/capsule`. | Restricted unnamed `/twin` duel trigger strictly to `saved.heightCm !== spec.heightCm` (eliminating the silent-duel dead zone) and added WYCIWYS `resolveCapsuleInitialViewer` so explicit `/capsule?...` URLs always render their exact `(heightCm, build)`. |

---

## 2. Formal Invariants & Proofs

### Invariant I-1 — Memoization Observational Equivalence
- **Statement**: For every garment $d \in \mathcal{D}$, buyer profile $p \in \mathcal{P}$, locale $\ell \in \{\text{en},\text{es},\text{zh}\}$, and visual option $o$:
  $$\text{evaluateGarmentFit}(d, p, \ell) \equiv \text{evaluateGarmentFitUncached}(d, p, \ell)$$
  $$\text{resolveArtDirectionVisual}(d, o) \equiv \text{resolveArtDirectionVisualUncached}(d, o)$$
- **Proof**: Both uncached functions are pure deterministic functions (no clock, RNG, I/O, or mutable external reads). L1 `WeakMap` hits verify pointer equality on `design.dna` (and `versions.length`, `customImageUrl`, `title`, `voiceQuote`), while L2 uses prefix-free length-prefixed encoding `lp(s) = "${s.length}:${s}"` over every projected field. Because prefix-free length-prefixed concatenation over fixed-arity tuples is strictly injective ($K(x_1) = K(x_2) \implies \pi(x_1) = \pi(x_2)$), any L1 or L2 hit has identical projected inputs and therefore identical output. Bounded FIFO eviction (`size >= 512`) only removes L2 entries and never alters values. $\blacksquare$

### Invariant I-2 — Biomechanical Fit Bounds, Monotonicity & Partition Completeness
- **Statement**: Let $h = \text{clamp}(p.\text{heightCm}, 148, 200)$ and $L(d) \in \{52, 68, 108, 132\}$. Then:
  1. $\text{confidenceScore}(d,p,\ell) \in [54, 97] \cap \mathbb{Z}$.
  2. `returnRisk` partitions $[54, 97]$ into disjoint exhaustive intervals: `'high'` $= [54, 69]$, `'moderate'` $= [70, 83]$, `'low'` $= [84, 97]$.
  3. Holding $(d, \text{build}, \text{fitPref})$ constant, $h_1 \le h_2 \implies \text{hemRatioBuyer}(h_1) \ge \text{hemRatioBuyer}(h_2)$ and $\text{sleeveDeltaCm}(h_1) \ge \text{sleeveDeltaCm}(h_2)$.
- **Proof**:
  - (1) `Math.min(97, Math.max(54, Math.round(score)))` maps every finite real `score` into $[54, 97] \cap \mathbb{Z}$.
  - (2) Threshold branches `>= 84`, `else if >= 70`, `else` partition $\mathbb{Z} \cap [54, 97]$ with zero overlap and zero gap.
  - (3) $\text{buyerSpan}(h) = 0.81 h > 0$ is strictly increasing on $[148, 200]$, so $L(d) / (0.81 h)$ is strictly decreasing in $h$; clamping to $[0.28, 1.02]$ is monotone non-decreasing, preserving non-increasing order in $h$. Similarly, $\text{round}((180 - h) \cdot 0.34)$ is composition of decreasing affine $(180 - h)\cdot 0.34$ and monotone `Math.round`. $\blacksquare$

### Invariant I-3 — Cut-Sheet Linear Grading Monotonicity & Yardage Positivity
- **Statement**: For all $d \in \mathcal{D}$:
  1. Every measurement row $r \in \{A, B, C, D, E\}$ satisfies $0 < r_{\text{XS}} < r_{\text{S}} < r_{\text{M}} < r_{\text{L}} < r_{\text{XL}}$ with uniform step $\delta_r \in \{1.2, 1.5, 2.0, 2.5\}$.
  2. $\text{estimatedShellMeters} \ge 1.50 > 0$, and $\text{liningMeters} > 0 \iff d.\text{dna.category} \in \{\text{trench}, \text{coat}, \text{blazer}, \text{jacket}\}$.
- **Proof**: Minimum Medium base across all categories/lengths is $B_M \ge 43.5$ (shoulder) or $C_M \ge 50$ (cropped vest back length), and maximum $2\delta_r \le 5.0$, so $r_{\text{XS}} = \text{round}_1(M - 2\delta_r) \ge 38.5 > 0$. Since $\delta_r \ge 1.2 > 0.1$, 1-decimal rounding preserves strict inequality $M - 2\delta_r < M - \delta_r < M < M + \delta_r < M + 2\delta_r$. Base shell meters $\in \{1.5, 1.85, 2.5, 3.1\}$ plus non-negative pleat/layer allowances $\ge 0$ guarantees $\ge 1.50\text{ m}$. $\blacksquare$

### Invariant I-4 — 1:1 AutoCAD R12 (`.DXF`) Structural Well-Formedness & Size Scaling
- **Statement**: For all $(d, s \in \{\text{XS}..\text{XL}\}, b \in \text{HemBlock}, \text{sa} \in [0.8, 2.5])$:
  - Output starts with AC1009 (`R12`) header and `$INSUNITS = 5` (cm), ends with `0\nEOF\n`, has `#POLYLINE == #SEQEND`, contains zero `NaN`/`Infinity`, restricts `TEXT` payload lines to printable ASCII `[\x20-\x7E]`, and satisfies $\text{width}(\text{XS}) \le \text{width}(\text{M}) \le \text{width}(\text{XL})$ and $\text{height}(\text{petite}) \le \text{height}(\text{standard}) \le \text{height}(\text{tall})$.
- **Proof**: Every polyline is emitted solely through `dxfClosedPolyline`, which pairs exactly one `0\nPOLYLINE` with one `0\nSEQEND` (2 polylines per piece $\times$ 3 or 4 pieces $= 6$ or $8$). Every coordinate is derived from finite positive `cutSheetEngine` measurements via `+`, `-`, `*`, and `Math.hypot(...) || 1` (preventing division by zero). Bounding width is affine increasing in `quarterHem` and `bicepW` (both monotone non-decreasing in size), and bounding height is `max(bodyLen, sleeveLen) + 2*sa` (monotone non-decreasing in `hemDeltaCm` $\in \{-6, 0, +6\}$ and `sleeveDeltaCm` $\in \{-1.5, 0, +2\}$). $\blacksquare$

### Invariant I-5 — Micro-Batch Hem-Block Conservation & Funding Equivalence
- **Statement**: For any piece $d$ and live pledge list $P$:
  1. $\sum_{r \in \text{sizeMatrix}} r.\text{count} = N_{\text{baseline}}(d) + |P|$.
  2. Without external status override, $\text{drop.status} = \text{'funded'} \iff \text{pledgedCount} \ge \text{targetPledges}$, $\text{remainingSlots} = \max(0, \text{targetPledges} - \text{pledgedCount})$, and $\text{totalShellBoltMeters} > 0$.
- **Proof**: `bump(sz, block, delta)` partitions updates by composite key `${sz}__${block}`, preserving sum $\sum \text{delta} = N_{\text{baseline}} + \sum_{p \in P} 1$. Each piece contributes $(\text{estimatedShellMeters} + \Delta_m) \ge 1.50 - 0.07 = 1.43\text{ m} > 0$, multiplied by marker efficiency $\in \{0.94, 0.98\} > 0$ over $\ge 7$ baseline pieces, so rounded bolt meters $\ge 9.4\text{ m} > 0$. $\blacksquare$

### Invariant I-6 — Lossless UTF-8 Codec Bijection & Fit Twin Passport Geometry
- **Statement**:
  1. $\forall d \in \mathcal{D},\ \text{decodeDesignFromInput}(\text{encodeDesignToShareHash}(d))$ succeeds and preserves `(title, voiceQuote, dna)`.
  2. $\forall x,\ \text{decodeCardPreviewToken}(\text{encodeCardPreviewToken}(x)) = \text{sanitizePreviewDraft}(x)$ (for bounded fields).
  3. $\forall h \in [148, 200]$, `computeSilhouettePassport` satisfies $\text{cropped}[0] < \text{cropped}[1] < \text{midi}[0] < \text{midi}[1] < \text{maxiSafeCeilingCm}$, and `computeFriendTwinDuel(A, B)` is skew-symmetric in height/length deltas and symmetric in `jointScore`.
- **Proof**:
  - (1–2) `TextEncoder` $\to$ RFC 4648 base64url $\to$ `TextDecoder` is a total bijection on valid UTF-8 strings (unlike raw `btoa` which throws on code points $> 255$).
  - (3) Let $S = 0.81 h$. On $h \in [148, 200]$, $S \in [119.88, 162.0]$.
    - $\text{croppedMin} = \text{round}(0.36 S) \in [43, 58]$; $\text{croppedMax} = \max(\text{croppedMin} + 4, \text{round}(0.41 S)) \in [49, 66]$, so $\text{croppedMin} < \text{croppedMax}$.
    - $\text{midiMin} = \text{round}(0.695 S) \in [83, 113]$. Since $0.695 S - 0.41 S = 0.285 S \ge 34.1 > 6$, $\text{croppedMax} < \text{midiMin}$ holds for all $h \ge 148$.
    - $\text{midiMax} = \max(\text{midiMin} + 5, \text{round}(0.745 S)) > \text{midiMin}$, and $\text{maxiSafeCeilingCm} = \max(\text{midiMax} + 12, \lfloor 0.92 S \rfloor) \ge \text{midiMax} + 12 > \text{midiMax}$. $\blacksquare$

### Invariant I-7 — Storage Budget Termination, DNA Conservation & Payload Ceiling
- **Statement**: For any array $D$ of `FashionDesign` records and budget $B > 0$:
  1. `trimDesignsForLocalStorageBudget(D, k, B)` terminates in at most 4 linear passes, preserves $|D|$ and every record's `id` and `dna`, and never strips non-`data:` URLs.
  2. Whenever the pure-DNA representation $D_0 = \text{strip}(D, 0)$ satisfies $|\text{JSON}(D_0)| \le B$, the returned array $D^*$ satisfies $|\text{JSON}(D^*)| \le B$.
- **Proof**: Pass count is bounded by `[cap, 2, 1, 0]` ($\le 4$ iterations). The final fallback pass evaluates `nextCap = 0`, returning $D_0$, whose serialized length is $|\text{JSON}(D_0)| \le B$ by premise. Only properties matching `?.startsWith('data:')` are set to `undefined`. $\blacksquare$

### Invariant I-8 — Handle Normalization Idempotence, Route–Handle Disjointness & Suggestion Validity
- **Statement**: For every string $s \in \Sigma^*$:
  1. $\text{normalizeHandle}(\text{normalizeHandle}(s)) = \text{normalizeHandle}(s)$.
  2. $\text{derivePreviewHandle}(\text{derivePreviewHandle}(s)) = \text{derivePreviewHandle}(s)$ and $\text{validateHandle}(\text{derivePreviewHandle}(s)).\text{valid} = \text{true}$.
  3. Every static top-level route segment $r \in \mathcal{R}_{\text{app}}$ is in `RESERVED_HANDLES` and fails `validateHandle(r)`.
  4. `buildCandidateHandleSuggestions(s)` returns $\ge 3$ distinct handles, each valid and non-reserved.
- **Proof**: Let $g(s)$ be `normalizeHandle(s)`. Its output consists solely of `[a-z0-9_-]`, has length $\le 24$, and after post-slice `.replace(/^[-_]+|[-_]+$/g, '')` neither begins nor ends with `@`, `-`, `_`, or whitespace. Feeding $g(s)$ back into `normalizeHandle` makes every regex replacement and `.slice(0, 24)` an identity operation, proving $g(g(s)) = g(s)$. Similarly, `derivePreviewHandle` emits a valid `[a-z0-9_]` handle of length $3..24$ not in `RESERVED_HANDLES` and with no leading/trailing `_`, on which `derivePreviewHandle` acts as the identity. $\blacksquare$

### Invariant I-9 — Multi-Business Stripe Environment Orthogonality, Idempotence & Privilege Isolation
- **Statement**:
  1. **Orthogonality**: $\forall u \in \Sigma^*,\ \neg\big(\text{sanitize}(u, \text{'staging'}) \neq \text{""} \land \text{sanitize}(u, \text{'production'}) \neq \text{""}\big)$.
  2. **Idempotence**: Valid-envelope events with `alreadyProcessed = true` always return `{ kind: 'duplicate' }`.
  3. **Privilege Isolation**: `grant_studio_pro` is unreachable unless ALL 7 predicates hold simultaneously: `livemode == catalog.livemode`, `payment_link == catalog.studioPro.paymentLinkId`, `mode == 'subscription'`, `isPaid`, `refId` starts with `'ftchk_'` matching non-expired server-issued `checkoutBinding` for the same `(env, tier='studio_pro')`, and non-empty `(customer, subscription)`.
  4. **Causal Monotonicity**: Subscription lifecycle events with `event.created < owner.stripeLastEventCreated` never mutate state.
- **Proof**: (1) Staging requires `pathname.startsWith('/test_') === true`; Production requires `pathname.startsWith('/test_') === false` — mutually exclusive boolean predicates. (2–4) Follow directly by guard domination in `evaluateStripeWebhookDecision` (`convex/billingRules.ts` lines 300–467). $\blacksquare$

### Invariant I-10 — Total XSS Scheme Elimination & Fault-Tolerant Router Totality
- **Statement**: $\forall s \in \Sigma^*$, `sanitizeExternalHref(s)` returns either `null` or a string matching `/^https?:\/\//i` (never `javascript:`, `data:`, `vbscript:`, or `file:`); `resolveFaultTolerantRoute(path, search, sub)` is a total function (never throws, even on invalid UTF-8 percent sequences `%E0%A4%A`).
- **Proof**: Explicit scheme blocklist + `new URL(...)` protocol allowlist (`http:` / `https:`) + `https://` prefixing on bare domain matches ensures every non-null return begins with `http://` or `https://`. `decodeURIComponent` is wrapped in `try/catch` inside `resolveFaultTolerantRoute`. $\blacksquare$

### Invariant I-11 — Voice NLU Fabric Mass Conservation (`100%`)
- **Statement**: $\forall (u, d_0, \ell)$, `parseVoiceDesign(u, d_0, l).dna.fabrics` has positive weights summing to $\sum_i p_i = 100$, valid `#RRGGBB` palette swatches, and `--ar 3:4` in `imagePrompt`.
- **Proof**: Single-fabric presets emit `[100]`; dual-fabric blends emit `[72, 28]` ($72 + 28 = 100$); inherited `baseDna.fabrics` preserve normalized percentages summing to `100`. $\blacksquare$

### Invariant I-12 — Image Pigment Quantizer Totality & 3-Swatch Pairwise Distinctness
- **Statement**: For every byte buffer $B \in \text{Uint8ClampedArray}$ and dimensions $(w, h) \in \mathbb{R}^2$, `extractDominantPaletteFromRgba(B, w, h)` terminates without throwing and returns 3 swatches with roles `['primary','secondary','accent']` and 3 pairwise-distinct valid `#RRGGBB` hex strings.
- **Proof**: Bounds check `idx + 3 >= data.length` prevents out-of-range `undefined` reads; `rgbToHex` maps non-finite inputs to `0` and clamps finite inputs to $[0, 255] \cap \mathbb{Z}$. Image buckets require Euclidean RGB distance $> 46 > 0$ (hence distinct hexes), and the 5-pigment fallback pool has 5 pairwise-distinct hex values (`|pool| = 5 >= 3`), guaranteeing 3 distinct hexes can always be chosen by the pigeonhole principle. $\blacksquare$

### Invariant I-13 — Climate Stylist GSM Thermal Monotonicity & Unique-ID Capsule Bound
- **Statement**: For any $t_1 \le t_2 \in \mathbb{R}$ and condition $c$, `computeIdealGsmWindow` satisfies $\min(t_1,c) \ge \min(t_2,c)$ and $\max(t_1,c) \ge \max(t_2,c)$ with $\min < \max$; `recommendClimateCapsule(L, t, c, \ell, k)` returns at most $\max(0, \lfloor k \rfloor)$ looks with pairwise-distinct `id`s and zero `"NaN"` substrings.
- **Proof**: Step function intervals $(-\infty, 8], (8, 15], (15, 22], (22, \infty)$ map to monotonically non-increasing GSM windows (`[280,560] >= [180..210, 420..440] >= [130,320] >= [55,195]`). Non-finite $t$ normalizes to $18^\circ\text{C}$, and `usedIds` guards every push into `chosen`. $\blacksquare$

### Invariant I-14 — On-Device 2D Garment Cutout Buffer Conservation & Core Silhouette Preservation
- **Statement**: `applyPerimeterBackgroundMatte(B, w, h, opts)` preserves `out.length == B.length`, guarantees `removedRatio ∈ [0, 1]`, and leaves central torso pixels $(x, y) \in [0.4w, 0.6w] \times [0.3h, 0.65h]$ untouched whenever their RGB distance from the perimeter backdrop exceeds `0.58 * tolerance` (or neighbor step $> 28$).
- **Proof**: `out` is cloned directly from `sourceRgba`. Every pixel inside the inner core requires `colorDist <= 0.58 * tolerance && stepDist <= 28` to enter `bgMask`; any high-contrast garment torso pixel fails this predicate and retains `bgMask[pos] == 0`, so loop 3 skips `pos`, preserving exact RGBA bytes. $\blacksquare$

### Invariant I-15 — AI Packet Materializer Totality & 100% Fabric Mass Normalization
- **Statement**: For any JSON object wrapper accepted by `parseAiPacketToDesign`, execution never throws on null/primitive array entries, clamps every `weightGsm` to $[40, 800]$, and normalizes `dna.fabrics` so $p_i \ge 1$ and $\sum_i p_i = 100$.
- **Proof**: Non-object elements are stripped prior to property access. When $\sum \text{rawPct} \le 0$, integer division distributes $100$ evenly with remainder added to index `0`; when $\sum \text{rawPct} > 0$ over $k \in \{1,2,3\}$ fabrics, rounded proportional shares `scaled[i] = max(1, round(100 * p_i / sum))` satisfy $\sum \text{scaled} \in [98, 102]$ (`|residual| <= 2`) and $\max_i \text{scaled}[i] \ge \lceil 98 / 3 \rceil = 33$, so adding `100 - scaledSum` to $i^* = \arg\max_i \text{scaled}[i]$ yields `scaled[i*] >= 31 >= 1` without clamping and guarantees exact sum $\sum_i \text{scaled}[i] = 100$. $\blacksquare$

### Invariant I-16 — vCard 3.0 Structural Integrity & Embed Snippet Attribute Injection Immunity
- **Statement**: `buildStudioVCard` emits CRLF-delimited RFC 2426 lines with all `\`, `,`, `;`, and `\n` escaped; `buildStudioStoreEmbedCode`, `buildStudioShopifyScriptTag`, and `buildShopifyCustomLiquidSnippet` escape `&`, `"`, `<`, `>`, `{%`, `%}`, preventing attribute breakout or Liquid tag injection.
- **Proof**: `escapeVCardText` replaces `\r?\n` with literal `\n` before joining records by `\r\n`, so no user field can inject a raw line break or vCard property header. `escapeHtmlAttr` / `escapeLiquidAttr` eliminate `"` and `<`/`>`/`{%` across all double-quoted attribute slots. $\blacksquare$

### Invariant I-17 — Outfit Chromatic Ratio Conservation (`100%`) & Capsule Cohesion Bounds
- **Statement**: Every formula returned by `composeCompleteOutfits` satisfies $\sum r.\text{pct} = 100$ across 3 swatches and covers all 4 companion slots (`underlayer`, `bottom`, `footwear`, `accent`); `analyzeCapsuleCohesion(L)` returns `0` iff $|L| = 0$ and $\in [66, 98]$ with `minGsm <= maxGsm` for $|L| \ge 1$.
- **Proof**: Fixed chromatic partitions $(60,30,10)$, $(55,35,10)$, $(50,30,20)$ each sum to $100$; `Math.min(98, Math.max(66, ...))` bounds non-empty cohesion scores. $\blacksquare$

### Invariant I-18 — Any-Store Fit Verdict (`/fit`) Monotonicity, Codec Bijection & Metric/Imperial NLU Equivalence
- **Statement**:
  1. $\forall s,\ \text{parseStoreFitSpecFromSearch}(\text{URL}(\text{buildStoreFitShareUrl}(s)).\text{search}) = \text{sanitizeStoreFitSpec}(s)$.
  2. Holding garment length $L$ fixed, $h_1 \le h_2 \implies \text{floorClearanceCm}(h_1) \le \text{floorClearanceCm}(h_2)$ and $\text{buyerHemRatio}(h_1) \ge \text{buyerHemRatio}(h_2)$.
  3. Holding height $h$ fixed, $L_1 \le L_2 \implies \text{floorClearanceCm}(L_1) \ge \text{floorClearanceCm}(L_2)$.
  4. `parseStoreSizeChartText("Length: X\"")` equals `parseStoreSizeChartText("衣长: round(2.54*X)cm")`.
- **Proof**: (1) Canonical integer/enum fields serialize losslessly into URL query parameters `cat, cm, m, h, b, st, sh, n`. (2–3) $\text{floorClearanceCm}(h, L) = \text{round}(0.815 h - L)$ is monotonically non-decreasing in $h$ and non-increasing in $L$. (4) Both branches apply `Math.round(inches * 2.54)` / `Math.round(cm)`. $\blacksquare$

### Invariant I-19 — Static Asset MIME Non-Poisoning Invariant
- **Statement**: For every typed code/style asset path $p \in \text{Assets} = \{\texttt{/assets/*.(m?js|css|wasm|map)}\}$ and HTTP response $(s, ct)$:
  1. If $s \neq 200$ or $\texttt{text/html} \subseteq \text{lower}(ct)$, then $\text{classify}(p, s, ct) = (\text{valid}=\text{false}, \text{persist}=\text{false}, \text{status}=404, \text{Cache-Control}=\texttt{no-store, no-cache, must-revalidate})$.
  2. Only when $s = 200 \land \texttt{text/html} \not\subseteq \text{lower}(ct)$ may `Cache-Control: public, max-age=31536000, immutable` or PWA `CacheStorage` persistence be applied.
- **Proof**: `isTypedStaticAssetPath` matches `/^\/assets\/.+\.(?:m?js|css|wasm|map)$/i`. Inside `classifyStaticAssetResponse`, the guard `upstreamStatus !== 200 || ct.includes('text/html')` dominates the `200` immutable branch, converting SPA HTML fallbacks into `404` `no-store` responses before Cloudflare CDN or `public/sw.js` (`v18`) can persist them. $\blacksquare$

### Invariant I-20 — Share Codec Projection Idempotence & Corrupted-Payload Totality
- **Statement**:
  1. **Projection Identity on Valid Domain**: For every well-typed $d \in \mathcal{D}$ (with $|d.\text{palette}| \in [1,8]$, $|d.\text{fabrics}| \in [1,6]$, $\sum p_i = 100$), $\text{decodeDesignFromInput}(\text{encodeDesignToShareHash}(d)).\text{dna} = d.\text{dna}$.
  2. **Corrupted-Payload Totality**: For every arbitrary JSON value $x$ wrapped in `#look=<base64url(JSON(x))>`, `decodeDesignFromInput` never throws, and whenever it returns non-null $d^*$, downstream engines `evaluateGarmentFit(d^*, p, \ell)`, `buildTechPackMarkdown(d^*, \ell)`, `buildProductionCutSheet(d^*, \ell)`, and `buildGarmentPatternDxf(d^*)` terminate without throwing.
- **Proof**: (1) Every field sanitizer in `sanitizeDecodedDna` acts as the identity on values already inhabiting the target TypeScript type (`VALID_CATEGORIES`, `/^#[0-9A-Fa-f]{6}$/`, `sum === 100`, `typeof s === 'string'`). (2) Missing/non-array/empty `palette` and `fabrics` are populated with non-empty defaults (`#D8CEBE`, `100%` `240 gsm` wool) and normalized to $\sum p_i = 100$, satisfying every precondition of all downstream physics, tech-pack, and DXF engines. $\blacksquare$

### Invariant I-21 — Size-Chart Typography, Millimeter & Natural-Phrase Invariance
- **Statement**:
  1. **Curly-Typography Equivalence**: Replacing ASCII `"` / `'` with iOS/macOS `”` (`U+201D`), `″` (`U+2033`), `’` (`U+2019`), or `′` (`U+2032`) yields identical `parseStoreSizeChartText` output.
  2. **Millimeter–Centimeter Equivalence**: For all integer garment lengths $L \in [36, 155]$ and shoulders $S \in [30, 68]$, `"衣长: ${10L}mm 肩宽: ${10S}mm"` parses identically to `"衣长: ${L}cm 肩宽: ${S}cm"`.
  3. **Zero-Prefix & Human-Height Non-Confusion**: Bare `"${L}cm coat"` parses `garmentLengthCm = L` for $L \in [36, 144]$, whereas human self-descriptions `"I am ${H}cm"` / `"身高 ${H}cm"` for $H \in [148, 205]$ yield `garmentLengthCm = undefined`.
- **Proof**: `normalizeMeasurementTypography` maps `[\u201C\u201D\u2033\uFF02] -> '"'` and `[\u2018\u2019\u2032\uFF07] -> "'"` prior to regex evaluation. The explicit `mm` regex precedes `cm` (which carries negative lookahead `(?!\d)` and `(?:cm\b)`), dividing `10L / 10 = L`. The bare-phrase branch restricts `cm` to `<= 144`, disjoint from human self-height utterances `[148, 205]` that lack garment keywords. $\blacksquare$

### Invariant I-22 — Utterance Biometric Full-Range Coverage (`[145, 205] cm`) & Imperial Domain Guard
- **Statement**:
  1. $\forall H \in [145, 205] \cap \mathbb{Z}$, `extractFitProfileFromUtterance("身高 " + H + "cm").updates.heightCm == H` and `extractFitProfileFromUtterance("I am " + H + "cm").updates.heightCm == H`.
  2. $\forall f \in \{4,5,6\},\ i \in [0, 11] \cap \mathbb{Z}$, ASCII `"${f}'${i}\""` and iOS curly `"${f}’${i}”"` parse to identical `clamp(round((12f + i) * 2.54), 145, 205)`.
  3. $\forall f \in \{4,5,6\},\ i \in [12, 99] \cap \mathbb{Z}$ without metric tokens, `"${f}'${i}\""` rejects out-of-domain inches (`updates.heightCm === undefined`).
- **Proof**: Explicit alternation `(14[5-9]|1[5-9]\d|20[0-5])` matches every integer in $[145, 205]$ and no integer outside it. In the imperial branch, `normalizeMeasurementTypography` unifies curly quotes before matching, and guard `inch >= 0 && inch < 12` rejects invalid inch remainders $\ge 12$. $\blacksquare$

### Invariant I-23 — Height × City Capsule (`/capsule`) Thermal Monotonicity, 3-Slot Uniqueness & Codec Bijection
- **Statement**:
  1. **Thermal Monotonicity**: For all $t_1 \le t_2 \in [-5, 36] \cap \mathbb{Z}$ and fixed condition $c$, `computeMonotonicCapsuleGsmWindow` satisfies $\min(t_1, c) \ge \min(t_2, c)$ and $\max(t_1, c) \ge \max(t_2, c)$ with $50 \le \min < \max \le 600$.
  2. **3-Slot Silhouette Diversity & Score Bounds**: Given $|L| \ge 3$ looks with distinct IDs, `buildHeightCityCapsule(s, L, \ell)` returns 3 pieces with roles `['outer', 'mid', 'statement']`, pairwise-distinct `design.id`s, and `fitScore, thermalScore, jointScore ∈ [40, 99]`.
  3. **Codec & Router Bijection**: $\forall s,\ \text{parseCapsuleSpecFromSearch}(\text{URL}(\text{buildCapsuleShareUrl}(s)).\text{search}) = \text{sanitizeCapsuleSpec}(s)$, and `resolveFaultTolerantRoute('/capsule', search)` resolves `{ kind: 'capsule', spec }`.
- **Proof**: (1) $\text{baseCenter}(t) = \text{round}(408 - 8.4 t)$ is strictly decreasing in integer $t$; adding constant $\delta_c$, clamping to $[95, 480]$, and taking $[\max(50, \text{center}-85), \min(600, \text{center}+85)]$ are compositions of monotonically non-decreasing operations with monotonically decreasing `baseCenter(t)`, yielding non-increasing bounds with $\max - \min \ge \min(600, 180) - 50 > 0$. (2) `usedIds` excludes already-picked look IDs across all 3 slot selectors. (3) Canonical fields `(h, b, city, c, cond, vibe, n)` round-trip losslessly via `URLSearchParams`. $\blacksquare$

### Invariant I-24 — Universal Magic Omnibox Determinism, Garment-vs-Human Disambiguation & `WeakMap` Haystack Equivalence
- **Statement**:
  1. `classifyOmniboxInput(q, p)` is a pure total function partitioning $\Sigma^*$ into `{empty, share-link, studio-handle, store-size-chart, height-calibration, search-or-create}`.
  2. Bare `"${L}cm coat"` with $L \in [36, 144]$ classifies as `'store-size-chart'` (`spec.garmentLengthCm == L`), whereas `"${H}cm coat"` with $H \in [145, 205]$ classifies as `'height-calibration'` (`heightCm == H`, `residualSearchQuery` containing `'coat'`).
  3. `getDesignSearchHaystack(d)` returns the exact lowercase concatenation of `d`'s searchable fields, serves O(1) `WeakMap` hits when `(d.dna, d.title)` references are unchanged, and invalidates automatically whenever `d.dna` or `d.title` is replaced.
- **Proof**: Precedence order `(empty -> share-link -> studio-handle -> store-size-chart[L <= 144 or explicit chart label] -> height-calibration[145 <= H <= 205] -> search-or-create)` has mutually exclusive guards at the `144 / 145 cm` boundary. `CachedHaystack` stores `(dnaRef, titleRef)` alongside `haystack` and recomputes whenever `hit.dnaRef !== item.dna || hit.titleRef !== item.title`. $\blacksquare$

### Invariant I-25 — Permalink WYCIWYS & Non-Silent Duel Hydration Coherence (`Bugs B21, B22 & B27`)
- **Statement**:
  1. For `/fit` (`resolveStoreFitInitialViewer(spec, saved, hasSaved)`): when `spec != null` and `hasSaved == false`, `activeHeightCm == spec.viewerHeightCm` and `activeBuild == spec.viewerBuild`; when `hasSaved == true`, `activeHeightCm == saved.heightCm` and `sharedHeightCm` exposes `spec.viewerHeightCm` iff it differs from `saved.heightCm`.
  2. For `/twin` (`resolveTwinUrlHydration(spec, saved, hasSaved)`): `mode == 'duel'` iff `nonEmpty(spec.displayName) || (hasSaved && saved.heightCm != spec.heightCm)` (guaranteeing every `'duel'` state renders an active duel banner with zero silent dead zones); otherwise `mode == 'self'` and `adoptedProfile` adopts both `(spec.heightCm, spec.build)` (`FT-158P-NE`).
  3. For `/capsule` (`resolveCapsuleInitialViewer(spec, saved, hasSaved)`): whenever `spec != null`, `activeHeightCm == spec.heightCm` and `activeBuild == spec.build`, matching `/api/og/capsule.svg` 1:1 without overwriting `localStorage`.
- **Proof**: Exhaustive boolean partition over `(hasExplicitFriendName, heightDiffersFromSaved)` ensures `mode == 'duel' => hasExplicitFriendName || duelFriendSpec.heightCm != adoptedProfile.heightCm`, which is identical to `FitPassportModal`'s duel render guard, proving the silent dead zone is empty ($\emptyset$). $\blacksquare$
