# Contributing to Fashion Talk

Thank you for contributing to **Fashion Talk** — an open, public-good fashion design atelier, height-proportion fit physics engine, and 12-tool Open Garment DNA MCP network.

---

## Core Architectural Principles

Before proposing changes, please keep our three non-negotiable engineering invariants in mind:

1. **`$0` Platform AI Token Burn**: Core garment physics (`fitPhysics`, `storeFitVerdictEngine`, `fitPassportEngine`, `cutSheetEngine`, `dxfPatternExporter`, `fashionNlu`, `garmentCutout`) must run deterministically at `$0` platform token cost. Optional AI generation or virtual try-on must always follow a **Bring-Your-Own-Key (BYOK)** or **External MCP Agent** model.
2. **Global Trilingual Inclusivity (`EN` · `ES` · `ZH`)**: English is the default interface language, with first-class Spanish (`es`) and Simplified Chinese (`zh`) support across UI copy (`pick(locale, { en, es, zh })`) and NLU parsers.
3. **Property-Tested Pure Engines**: Every bug fix or new deterministic calculation in `src/engine/` or `convex/` should be accompanied by a generative [`fast-check`](https://github.com/dubzzz/fast-check) property test in [`src/engine/__tests__/invariantsAndBugProperties.test.ts`](./src/engine/__tests__/invariantsAndBugProperties.test.ts) (see [`docs/FORMAL_INVARIANTS.md`](./docs/FORMAL_INVARIANTS.md)).

---

## Local Development Workflow (Zero Cloud Accounts Required)

```bash
# 1. Fork & clone the repository
git clone https://github.com/<your-username>/fashion-talk.git
cd fashion-talk
npm install

# 2. Launch local dev server (http://localhost:5173)
npm run dev

# 3. Verify strict TypeScript (Frontend + Worker) & all Vitest + fast-check tests
npm run typecheck
npm test
npm run build:prod
```

---

## Branch & Pull Request Policy

- **Target Branch**: Open all Pull Requests against **`staging`** (never directly against `main`, which tracks the frozen production baseline per [`docs/RELEASE_GOVERNANCE.md`](./docs/RELEASE_GOVERNANCE.md)).
- **No Secrets or PII**: Never commit `.env.local`, API keys (`sk_...`, `rk_...`, `whsec_...`, `re_...`), or personal emails/customer data.
- **High-Impact Contribution Areas**:
  - New garment categories, collar/sleeve blocks, and `1:1 cm` `.DXF` pattern pieces (`src/engine/dxfPatternExporter.ts`, `src/components/GarmentIllustration.tsx`)
  - Additional store size-chart parsing patterns & international measurement conventions (`src/engine/storeFitVerdictEngine.ts`)
  - Verified ethical low-MOQ (`1–30 pcs`) sample rooms (`src/data/sampleRooms.ts`)
  - MCP client integrations & storefront embed plugins (`docs/MCP_AND_EMBED_SPEC.md`)

---

## Licensing of Contributions

By submitting a Pull Request, you agree that your code contributions are licensed under the **MIT License** and any contributed reference garment specifications or editorial copy are licensed under **CC-BY-4.0**, matching [`LICENSE`](./LICENSE).
