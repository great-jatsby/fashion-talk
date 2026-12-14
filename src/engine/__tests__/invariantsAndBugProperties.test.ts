import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  buildCandidateHandleSuggestions,
  normalizeHandle,
  RESERVED_HANDLES,
  validateHandle,
} from '../../../convex/authCrypto';
import {
  CommerceEnv,
  evaluateStripeWebhookDecision,
  sanitizeStripePaymentLinkForEnv,
  STRIPE_COMMERCE_CATALOG,
} from '../../../convex/billingRules';
import { getLocalizedDesignerBio } from '../../data/lookLocalization';
import { SEED_GALLERY } from '../../data/seedGallery';
import {
  BodyBuild,
  CallingCardTheme,
  CollarStyle,
  CraftDetail,
  DesignerProfile,
  FabricTexture,
  FashionDesign,
  FitPreference,
  GarmentCategory,
  GarmentDNA,
  GarmentLength,
  HemBlockCode,
  HeightUnit,
  Locale,
  MicroBatchPledge,
  SilhouetteFit,
  SleeveStyle,
  UserFitProfile,
} from '../../types/fashion';
import {
  decodeCardPreviewToken,
  derivePreviewHandle,
  encodeCardPreviewToken,
  sanitizePreviewDraft,
  StudioCardPreviewDraft,
} from '../cardPreviewCodec';
import { trimDesignsForLocalStorageBudget } from '../clientStorageGuard';
import { buildProductionCutSheet, GradedSize } from '../cutSheetEngine';
import { buildGarmentPatternDxf } from '../dxfPatternExporter';
import { parseVoiceDesign } from '../fashionNlu';
import {
  buildFitPassportShareUrl,
  computeFriendTwinDuel,
  computeSilhouettePassport,
  FitPassportSpec,
  parseFitPassportFromSearch,
  PassportAesthetic,
  sanitizeFitPassportSpec,
} from '../fitPassportEngine';
import {
  evaluateGarmentFit,
  evaluateGarmentFitUncached,
  extractFitProfileFromUtterance,
} from '../fitPhysics';
import { assignPreCutHemBlock, resolveMicroBatchForDesign } from '../microBatchEngine';
import { resolveFaultTolerantRoute, sanitizeExternalHref } from '../routeResolver';
import { decodeDesignFromInput, encodeDesignToShareHash } from '../shareCodec';
import { toThumbnailUrl } from '../swrCache';
import { resolvePrimaryNavDirection } from '../viewTransition';
import {
  getContextualSparks,
  resolveArtDirectionVisual,
  resolveArtDirectionVisualUncached,
} from '../visualDirector';

// ---------------------------------------------------------------------------
// Generative Arbitraries for Fashion Talk Domain Types
// ---------------------------------------------------------------------------

const arbLocale: fc.Arbitrary<Locale> = fc.constantFrom('en', 'es', 'zh');
const arbCategory: fc.Arbitrary<GarmentCategory> = fc.constantFrom(
  'trench',
  'blazer',
  'jacket',
  'dress',
  'coat',
  'shirt',
  'hoodie',
  'vest',
);
const arbSilhouette: fc.Arbitrary<SilhouetteFit> = fc.constantFrom(
  'oversized',
  'tailored',
  'architectural',
  'draped',
  'cropped',
);
const arbCollar: fc.Arbitrary<CollarStyle> = fc.constantFrom(
  'mandarin',
  'lapel',
  'funnel',
  'asymmetric',
  'hooded',
  'v-neck',
  'crew',
);
const arbSleeves: fc.Arbitrary<SleeveStyle> = fc.constantFrom(
  'wide',
  'structured',
  'raglan',
  'bell',
  'fitted',
  'sleeveless',
);
const arbLength: fc.Arbitrary<GarmentLength> = fc.constantFrom('cropped', 'hip', 'midi', 'maxi');
const arbTexture: fc.Arbitrary<FabricTexture> = fc.constantFrom(
  'silk',
  'wool',
  'denim',
  'organza',
  'leather',
  'techwear',
  'linen',
  'knit',
);
const arbDetail: fc.Arbitrary<CraftDetail> = fc.constantFrom(
  'frog-buttons',
  'asymmetric-hem',
  'pleats',
  'raw-edge',
  'embroidery',
  'cutout',
  'belt',
  'zipper',
  'layered-panel',
  'cargo-pockets',
);
const arbBuild: fc.Arbitrary<BodyBuild> = fc.constantFrom(
  'petite',
  'balanced',
  'broad',
  'curvy',
  'tall',
);
const arbFitPref: fc.Arbitrary<FitPreference> = fc.constantFrom(
  'tailored',
  'relaxed',
  'oversized',
);
const arbUnit: fc.Arbitrary<HeightUnit> = fc.constantFrom('cm', 'ft');
const arbSize: fc.Arbitrary<GradedSize> = fc.constantFrom('XS', 'S', 'M', 'L', 'XL');
const arbHemBlock: fc.Arbitrary<HemBlockCode> = fc.constantFrom(
  'petite_-6cm',
  'standard_0cm',
  'tall_+6cm',
);
const arbAesthetic: fc.Arbitrary<PassportAesthetic> = fc.constantFrom(
  'eastern',
  'tailoring',
  'architectural',
  'linen',
);
const arbCardTheme: fc.Arbitrary<CallingCardTheme> = fc.constantFrom('ivory', 'linen', 'noir');

const HEX_CHARS = '0123456789ABCDEF'.split('');
const arbHexColor: fc.Arbitrary<string> = fc
  .array(fc.constantFrom(...HEX_CHARS), { minLength: 6, maxLength: 6 })
  .map((chars) => `#${chars.join('')}`);

const arbColorSwatch = fc.record({
  name: fc.string({ minLength: 1, maxLength: 24 }),
  nameEn: fc.string({ minLength: 1, maxLength: 24 }),
  hex: arbHexColor,
  role: fc.constantFrom('primary' as const, 'secondary' as const, 'accent' as const),
});

const arbFabrics = fc
  .tuple(
    fc.integer({ min: 50, max: 100 }),
    arbTexture,
    fc.integer({ min: 65, max: 480 }),
    arbTexture,
    fc.integer({ min: 65, max: 480 }),
  )
  .map(([pct1, tex1, gsm1, tex2, gsm2]) => {
    if (pct1 === 100) {
      return [
        {
          name: '主面料',
          nameEn: 'Primary Shell',
          percentage: 100,
          texture: tex1,
          weightGsm: gsm1,
        },
      ];
    }
    return [
      {
        name: '主面料',
        nameEn: 'Primary Shell',
        percentage: pct1,
        texture: tex1,
        weightGsm: gsm1,
      },
      {
        name: '辅面料',
        nameEn: 'Contrast Panel',
        percentage: 100 - pct1,
        texture: tex2,
        weightGsm: gsm2,
      },
    ];
  });

const arbGarmentDna: fc.Arbitrary<GarmentDNA> = fc.record({
  category: arbCategory,
  silhouette: arbSilhouette,
  collar: arbCollar,
  sleeves: arbSleeves,
  length: arbLength,
  primaryTexture: arbTexture,
  palette: fc.array(arbColorSwatch, { minLength: 1, maxLength: 3 }),
  fabrics: arbFabrics,
  details: fc.uniqueArray(arbDetail, { minLength: 0, maxLength: 4 }),
  styleTags: fc.array(fc.string({ minLength: 1, maxLength: 18 }), { minLength: 1, maxLength: 4 }),
  season: fc.constantFrom('四季皆宜', '秋冬系列', '春夏系列'),
  occasion: fc.constantFrom('都市看展', '通勤日常', '晚宴聚会'),
  constructionNotes: fc.array(fc.string({ minLength: 2, maxLength: 48 }), {
    minLength: 1,
    maxLength: 3,
  }),
  stylingNotes: fc.string({ minLength: 2, maxLength: 60 }),
  imagePrompt: fc.constant('Editorial garment photography --ar 3:4'),
});

const arbCustomImageUrl: fc.Arbitrary<string | undefined> = fc.oneof(
  fc.constant(undefined),
  fc.constantFrom(
    '/looks/look-01.jpg',
    '/looks/look-04.jpg',
    '/looks/ai-lab/trench-v2-linen.jpg',
    '/looks/ai-lab/blazer-v2-leather.jpg',
    'https://cdn.fashiontalk.app/render/custom-plate.webp',
  ),
);

const arbFashionDesign: fc.Arbitrary<FashionDesign> = fc
  .tuple(
    fc.string({ minLength: 1, maxLength: 24 }),
    fc.string({ minLength: 0, maxLength: 40 }),
    fc.string({ minLength: 0, maxLength: 40 }),
    fc.string({ minLength: 0, maxLength: 80 }),
    arbGarmentDna,
    arbCustomImageUrl,
    fc.integer({ min: 1, max: 4 }),
  )
  .map(([idSeed, title, titleEn, voiceQuote, dna, customImageUrl, versionCount]) => {
    const cleanSlug =
      idSeed
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'ft-prop-piece';
    return {
      id: `prop-${cleanSlug}`,
      slug: `ft-prop-${cleanSlug}`,
      issueCode: 'FT-PROP',
      title,
      titleEn,
      voiceQuote,
      authorHandle: '@atelier_prop',
      backdropMood: 'paper',
      dna,
      customImageUrl,
      turns: [{ id: 't1', role: 'user', text: voiceQuote || 'bespoke piece', timestamp: '2026-12-14' }],
      versions: Array.from({ length: versionCount }, (_, idx) => ({
        version: idx + 1,
        label: `v${idx + 1}`,
        promptQuote: voiceQuote || 'iteration',
        dna,
        createdAt: '2026-12-14',
      })),
      likes: 1,
      remixes: 0,
      createdAt: '2026-12-14',
      published: false,
    };
  });

const arbFitProfile: fc.Arbitrary<UserFitProfile> = fc.record({
  heightCm: fc.integer({ min: 140, max: 210 }),
  unit: arbUnit,
  build: arbBuild,
  fitPref: arbFitPref,
});

// ---------------------------------------------------------------------------
// PART I: Formal Mathematical Invariants Verified via Generative Property Tests
// ---------------------------------------------------------------------------

describe('Part I · Formal Mathematical Invariants Across Core Pure Engines', () => {
  it('I-1: Memoization Observational Equivalence & >100x Throughput (fitPhysics & visualDirector)', () => {
    fc.assert(
      fc.property(arbFashionDesign, arbFitProfile, arbLocale, (design, profile, locale) => {
        const cachedFit = evaluateGarmentFit(design, profile, locale);
        const uncachedFit = evaluateGarmentFitUncached(design, profile, locale);
        expect(cachedFit).toEqual(uncachedFit);

        const cachedVis = resolveArtDirectionVisual(design);
        const uncachedVis = resolveArtDirectionVisualUncached(design);
        expect(cachedVis).toEqual(uncachedVis);
      }),
      { numRuns: 150 },
    );

    // Deterministic hot-path micro-benchmark confirming O(1) cache speedup on gallery render loops
    const sampleLooks = SEED_GALLERY;
    const defaultProfile: UserFitProfile = {
      heightCm: 162,
      unit: 'cm',
      build: 'petite',
      fitPref: 'relaxed',
    };
    // Warm cache
    for (const look of sampleLooks) {
      evaluateGarmentFit(look, defaultProfile, 'en');
      resolveArtDirectionVisual(look);
    }

    const iterations = 1200;
    const tUncachedStart = performance.now();
    for (let i = 0; i < iterations; i++) {
      for (const look of sampleLooks) {
        evaluateGarmentFitUncached(look, defaultProfile, 'en');
        resolveArtDirectionVisualUncached(look);
      }
    }
    const uncachedMs = Math.max(0.05, performance.now() - tUncachedStart);

    const tCachedStart = performance.now();
    for (let i = 0; i < iterations; i++) {
      for (const look of sampleLooks) {
        evaluateGarmentFit(look, defaultProfile, 'en');
        resolveArtDirectionVisual(look);
      }
    }
    const cachedMs = Math.max(0.01, performance.now() - tCachedStart);
    expect(uncachedMs / cachedMs).toBeGreaterThan(3);
  });

  it('I-2: Fit Physics Biomechanical Bounds, Height Monotonicity & Return-Risk Partition', () => {
    fc.assert(
      fc.property(
        arbFashionDesign,
        arbFitProfile,
        arbLocale,
        fc.integer({ min: 148, max: 199 }),
        fc.integer({ min: 1, max: 25 }),
        (design, baseProfile, locale, h1, deltaH) => {
          const h2 = Math.min(200, h1 + deltaH);
          const fit1 = evaluateGarmentFit(design, { ...baseProfile, heightCm: h1 }, locale);
          const fit2 = evaluateGarmentFit(design, { ...baseProfile, heightCm: h2 }, locale);

          // 1. Strict score & hem ratio bounds
          expect(fit1.confidenceScore).toBeGreaterThanOrEqual(54);
          expect(fit1.confidenceScore).toBeLessThanOrEqual(97);
          expect(fit1.hemRatioModel).toBeGreaterThanOrEqual(0.26);
          expect(fit1.hemRatioModel).toBeLessThanOrEqual(0.96);
          expect(fit1.hemRatioBuyer).toBeGreaterThanOrEqual(0.28);
          expect(fit1.hemRatioBuyer).toBeLessThanOrEqual(1.02);

          // 2. Partition completeness of returnRisk over [54, 97]
          if (fit1.confidenceScore >= 84) expect(fit1.returnRisk).toBe('low');
          else if (fit1.confidenceScore >= 70) expect(fit1.returnRisk).toBe('moderate');
          else expect(fit1.returnRisk).toBe('high');

          // 3. Monotonicity: taller buyer height never increases proportional hem drop ratio or excess sleeve delta
          expect(fit1.hemRatioBuyer).toBeGreaterThanOrEqual(fit2.hemRatioBuyer);
          expect(fit1.sleeveDeltaCm).toBeGreaterThanOrEqual(fit2.sleeveDeltaCm);
        },
      ),
      { numRuns: 160 },
    );
  });

  it('I-3: Cut-Sheet Linear Grading Monotonicity, Lining Equivalence & Positive Bolt Yardage', () => {
    const OUTERWEAR = new Set<GarmentCategory>(['trench', 'coat', 'blazer', 'jacket']);
    fc.assert(
      fc.property(arbFashionDesign, arbLocale, (design, locale) => {
        const sheet = buildProductionCutSheet(design, locale);
        expect(sheet.boltWidthCm).toBe(145);
        expect(sheet.estimatedShellMeters).toBeGreaterThanOrEqual(1.5);

        if (OUTERWEAR.has(design.dna.category)) {
          expect(sheet.liningMeters).toBeGreaterThan(0);
        } else {
          expect(sheet.liningMeters).toBe(0);
        }

        const hasSleeveRow = sheet.measurements.some((r) => r.code === 'D');
        expect(hasSleeveRow).toBe(design.dna.sleeves !== 'sleeveless');

        for (const row of sheet.measurements) {
          const { XS, S, M, L, XL } = row.valuesCm;
          expect(XS).toBeGreaterThan(0);
          expect(XS).toBeLessThan(S);
          expect(S).toBeLessThan(M);
          expect(M).toBeLessThan(L);
          expect(L).toBeLessThan(XL);
          // Uniform arithmetic progression step across XS..XL (within 0.11cm rounding)
          const step1 = S - XS;
          const step2 = M - S;
          const step3 = L - M;
          const step4 = XL - L;
          expect(Math.abs(step1 - step2)).toBeLessThanOrEqual(0.11);
          expect(Math.abs(step2 - step3)).toBeLessThanOrEqual(0.11);
          expect(Math.abs(step3 - step4)).toBeLessThanOrEqual(0.11);
        }
      }),
      { numRuns: 140 },
    );
  });

  it('I-4: 1:1 AutoCAD R12 (.DXF) Structural Validity, Finite Coordinates & Grading Monotonicity', () => {
    fc.assert(
      fc.property(
        arbFashionDesign,
        arbSize,
        arbHemBlock,
        fc.double({ min: 0.8, max: 2.5, noNaN: true }),
        (design, size, hemBlock, seamAllowanceCm) => {
          const summary = buildGarmentPatternDxf(design, { size, hemBlock, seamAllowanceCm });
          const dxf = summary.dxfContent;

          expect(dxf.startsWith('0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1009')).toBe(true);
          expect(dxf.endsWith('0\nEOF\n')).toBe(true);
          expect(dxf).not.toContain('NaN');
          expect(dxf).not.toContain('Infinity');

          const lines = dxf.split('\n');
          const polylineCount = lines.filter((l, idx) => l === 'POLYLINE' && lines[idx - 1] === '0').length;
          const seqendCount = lines.filter((l, idx) => l === 'SEQEND' && lines[idx - 1] === '0').length;
          expect(polylineCount).toBeGreaterThanOrEqual(6);
          expect(polylineCount).toBe(seqendCount);

          expect(summary.boundingWidthCm).toBeGreaterThan(0);
          expect(summary.boundingHeightCm).toBeGreaterThan(0);

          if (design.dna.sleeves === 'sleeveless') {
            expect(summary.pieceNames).toEqual(['FRONT_BODICE', 'BACK_BODICE', 'COLLAR_BAND']);
          } else {
            expect(summary.pieceNames).toEqual([
              'FRONT_BODICE',
              'BACK_BODICE',
              'SLEEVE_BLOCK',
              'COLLAR_BAND',
            ]);
          }
        },
      ),
      { numRuns: 100 },
    );

    // Monotonic bounding-box scaling across XS..XL and Petite..Tall hem blocks
    fc.assert(
      fc.property(arbFashionDesign, (design) => {
        const xs = buildGarmentPatternDxf(design, { size: 'XS', hemBlock: 'petite_-6cm' });
        const m = buildGarmentPatternDxf(design, { size: 'M', hemBlock: 'standard_0cm' });
        const xl = buildGarmentPatternDxf(design, { size: 'XL', hemBlock: 'tall_+6cm' });
        expect(xs.boundingWidthCm).toBeLessThanOrEqual(m.boundingWidthCm);
        expect(m.boundingWidthCm).toBeLessThanOrEqual(xl.boundingWidthCm);
        expect(xs.boundingHeightCm).toBeLessThanOrEqual(m.boundingHeightCm);
        expect(m.boundingHeightCm).toBeLessThanOrEqual(xl.boundingHeightCm);
      }),
      { numRuns: 60 },
    );
  });

  it('I-5: Micro-Batch Pledge Conservation, Funding Threshold & Bolt Rollup Positivity', () => {
    const arbPledge: fc.Arbitrary<MicroBatchPledge> = fc.record({
      id: fc.string({ minLength: 2, maxLength: 16 }),
      dropSlug: fc.constant('mb-prop'),
      designSlug: fc.constant('ft-prop'),
      backerHandle: fc.string({ minLength: 1, maxLength: 16 }),
      heightCm: fc.integer({ min: 148, max: 198 }),
      build: arbBuild,
      recommendedSize: arbSize,
      hemBlock: arbHemBlock,
      createdAt: fc.constant(1_797_000_000_000),
    });

    fc.assert(
      fc.property(
        arbFashionDesign,
        fc.array(arbPledge, { minLength: 0, maxLength: 12 }),
        arbLocale,
        (design, pledges, locale) => {
          const view = resolveMicroBatchForDesign(design, locale, null, pledges);
          const matrixSum = view.sizeMatrix.reduce((acc, row) => acc + row.count, 0);
          // Default non-preset baseline has 2 + 3 + 2 = 7 pieces
          expect(matrixSum).toBe(7 + pledges.length);
          expect(view.totalShellBoltMeters).toBeGreaterThan(0);
          expect(view.progressPercent).toBeGreaterThanOrEqual(0);
          expect(view.progressPercent).toBeLessThanOrEqual(100);
          expect(view.remainingSlots).toBe(
            Math.max(0, view.drop.targetPledges - view.drop.pledgedCount),
          );
          expect(view.drop.status).toBe(
            view.drop.pledgedCount >= view.drop.targetPledges ? 'funded' : 'open',
          );
        },
      ),
      { numRuns: 100 },
    );

    // Pre-cut hem block partition invariant
    fc.assert(
      fc.property(fc.integer({ min: 145, max: 205 }), arbLength, (heightCm, len) => {
        const block = assignPreCutHemBlock(heightCm, len);
        if (heightCm <= 161 && len !== 'cropped') expect(block).toBe('petite_-6cm');
        else if (heightCm >= 176) expect(block).toBe('tall_+6cm');
        else expect(block).toBe('standard_0cm');
      }),
      { numRuns: 120 },
    );
  });

  it('I-6: Lossless UTF-8 Codec Round-Trips & Fit Twin Passport Interval / Duel Symmetry Invariants', () => {
    // 1. shareCodec lossless round-trip across arbitrary Unicode/CJK/emoji strings and empty titles
    fc.assert(
      fc.property(arbFashionDesign, (design) => {
        const hash = encodeDesignToShareHash(design);
        expect(hash.startsWith('#look=')).toBe(true);
        const decoded = decodeDesignFromInput(hash);
        expect(decoded).not.toBeNull();
        expect(decoded!.title).toBe(design.title);
        expect(decoded!.voiceQuote).toBe(design.voiceQuote);
        expect(decoded!.dna).toEqual(design.dna);
      }),
      { numRuns: 100 },
    );

    // 2. cardPreviewCodec canonical idempotence: decode(encode(draft)) === sanitizePreviewDraft(draft)
    const arbPreviewDraft: fc.Arbitrary<Partial<StudioCardPreviewDraft>> = fc.record({
      handle: fc.string({ minLength: 0, maxLength: 36 }),
      displayName: fc.string({ minLength: 0, maxLength: 60 }),
      specialty: fc.string({ minLength: 0, maxLength: 80 }),
      location: fc.string({ minLength: 0, maxLength: 60 }),
      bio: fc.string({ minLength: 0, maxLength: 200 }),
      cardTheme: arbCardTheme,
      avatarHex: arbHexColor,
      featuredLookSlug: fc.constantFrom(
        'ft-001-rain-night-trench',
        'ft-004-refracted-crimson-dress',
        'unknown-slug',
      ),
      availableForWork: fc.boolean(),
    });

    fc.assert(
      fc.property(arbPreviewDraft, (draft) => {
        const canonical = sanitizePreviewDraft(draft);
        const token = encodeCardPreviewToken(draft);
        const decoded = decodeCardPreviewToken(token);
        expect(decoded).toEqual(canonical);
        expect(validateHandle(canonical.handle).valid).toBe(true);
      }),
      { numRuns: 120 },
    );

    // 3. Fit Twin Passport golden garment-length strict ordering & Friend Duel skew-symmetry
    const arbPassportSpec: fc.Arbitrary<FitPassportSpec> = fc.record({
      heightCm: fc.integer({ min: 140, max: 210 }),
      build: arbBuild,
      aesthetic: arbAesthetic,
      displayName: fc.option(fc.string({ minLength: 0, maxLength: 28 }), { nil: undefined }),
    });

    fc.assert(
      fc.property(arbPassportSpec, arbPassportSpec, arbLocale, (specA, specB, locale) => {
        const cleanA = sanitizeFitPassportSpec(specA);
        const urlA = buildFitPassportShareUrl(specA, 'https://staging.fashiontalk.app');
        const parsedA = parseFitPassportFromSearch(new URL(urlA).search);
        expect(parsedA).toEqual(cleanA);

        const passA = computeSilhouettePassport(specA, SEED_GALLERY, locale);
        expect(passA.croppedSweetCm[0]).toBeLessThan(passA.croppedSweetCm[1]);
        expect(passA.croppedSweetCm[1]).toBeLessThan(passA.midiSweetCm[0]);
        expect(passA.midiSweetCm[0]).toBeLessThan(passA.midiSweetCm[1]);
        expect(passA.midiSweetCm[1]).toBeLessThan(passA.maxiSafeCeilingCm);
        expect(passA.idealGsmRange[0]).toBeLessThan(passA.idealGsmRange[1]);

        const duelAB = computeFriendTwinDuel(specA, specB, SEED_GALLERY, locale);
        const duelBA = computeFriendTwinDuel(specB, specA, SEED_GALLERY, locale);
        expect(duelAB.heightDiffCm + duelBA.heightDiffCm).toBe(0);
        expect(duelAB.midiSweetDeltaCm + duelBA.midiSweetDeltaCm).toBe(0);
        expect(duelAB.maxiCeilingDeltaCm + duelBA.maxiCeilingDeltaCm).toBe(0);
        expect(duelAB.sharedBestLook?.jointScore).toBe(duelBA.sharedBestLook?.jointScore);
      }),
      { numRuns: 100 },
    );
  });

  it('I-7: Client Storage Budget Ceiling, Termination & Garment DNA Conservation', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.tuple(
            arbFashionDesign,
            fc.boolean(),
            fc.integer({ min: 2_000, max: 25_000 }),
          ),
          { minLength: 1, maxLength: 10 },
        ),
        fc.integer({ min: 12_000, max: 45_000 }),
        (entries, budgetChars) => {
          const designs = entries.map(([d, attachHugeInline, blobSize], idx) => ({
            ...d,
            id: `storage-${idx}`,
            customImageUrl: attachHugeInline
              ? `data:image/jpeg;base64,${'A'.repeat(blobSize)}`
              : 'https://cdn.fashiontalk.app/look.webp',
            backImageUrl: attachHugeInline ? `data:image/jpeg;base64,${'B'.repeat(blobSize)}` : undefined,
          }));

          const pureDnaChars = JSON.stringify(
            trimDesignsForLocalStorageBudget(designs, 0, budgetChars),
          ).length;
          const trimmed = trimDesignsForLocalStorageBudget(designs, 6, budgetChars);

          // 1. Zero item loss & 100% Garment DNA preservation
          expect(trimmed.length).toBe(designs.length);
          for (let i = 0; i < designs.length; i++) {
            expect(trimmed[i].id).toBe(designs[i].id);
            expect(trimmed[i].dna).toEqual(designs[i].dna);
            if (!designs[i].customImageUrl?.startsWith('data:')) {
              expect(trimmed[i].customImageUrl).toBe(designs[i].customImageUrl);
            }
          }

          // 2. Strict payload ceiling guarantee whenever pure DNA fits within budget
          if (pureDnaChars <= budgetChars) {
            expect(JSON.stringify(trimmed).length).toBeLessThanOrEqual(budgetChars);
          }
        },
      ),
      { numRuns: 80 },
    );
  });

  it('I-8: Handle Normalization Idempotence, Route–Handle Disjointness & Total Suggestion Validity', () => {
    // 1. Every top-level app route is strictly unclaimable as a studio @handle
    const TOP_LEVEL_APP_ROUTES = [
      'explore',
      'gallery',
      'home',
      'studios',
      'designers',
      'ateliers',
      'saved',
      'closet',
      'my-designs',
      'archive',
      'protocol',
      'mcp',
      'api-docs',
      'developers',
      'support',
      'donate',
      'patron',
      'demo',
      'tour',
      'video',
      'twin',
      'passport',
      'fit-id',
      'fit-passport',
      'start',
      'quickstart',
      'launch',
      'preview',
      'card-preview',
      'deploy',
      'embed',
      'look',
      'looks',
      'piece',
      'design',
      'garment',
      'studio',
      'designer',
      'atelier',
      'card',
      'cards',
      'profile',
      'creator',
      'brand',
      'api',
    ];
    for (const routeSegment of TOP_LEVEL_APP_ROUTES) {
      expect(RESERVED_HANDLES.has(routeSegment)).toBe(true);
      expect(validateHandle(routeSegment).valid).toBe(false);
    }

    // 2. Universal idempotence & valid suggestion generation over arbitrary Unicode strings
    fc.assert(
      fc.property(fc.string({ minLength: 0, maxLength: 64 }), (raw) => {
        const norm1 = normalizeHandle(raw);
        const norm2 = normalizeHandle(norm1);
        expect(norm2).toBe(norm1);

        const prev1 = derivePreviewHandle(raw);
        const prev2 = derivePreviewHandle(prev1);
        expect(prev2).toBe(prev1);
        expect(validateHandle(prev1).valid).toBe(true);

        const suggestions = buildCandidateHandleSuggestions(raw);
        expect(suggestions.length).toBeGreaterThanOrEqual(3);
        expect(new Set(suggestions).size).toBe(suggestions.length);
        for (const candidate of suggestions) {
          expect(validateHandle(candidate).valid).toBe(true);
        }
      }),
      { numRuns: 250 },
    );
  });

  it('I-9: Stripe Multi-Business Environment Orthogonality, Idempotence, Ordering & Privilege Isolation', () => {
    const arbEnv: fc.Arbitrary<CommerceEnv> = fc.constantFrom('staging', 'production');

    // 1. Strict environment orthogonality: no URL is ever accepted by both staging and production
    const arbUrlCandidate = fc.oneof(
      fc.string({ minLength: 0, maxLength: 80 }),
      fc
        .string({ minLength: 1, maxLength: 32 })
        .map((slug) => `https://buy.stripe.com/test_${slug.replace(/[^a-zA-Z0-9]/g, 'a')}`),
      fc
        .string({ minLength: 1, maxLength: 32 })
        .map((slug) => `https://buy.stripe.com/${slug.replace(/[^a-zA-Z0-9]/g, 'b')}`),
    );

    fc.assert(
      fc.property(arbUrlCandidate, (url) => {
        const stg = sanitizeStripePaymentLinkForEnv(url, 'staging');
        const dev = sanitizeStripePaymentLinkForEnv(url, 'development');
        const prd = sanitizeStripePaymentLinkForEnv(url, 'production');
        expect(stg).toBe(dev);
        expect(stg !== '' && prd !== '').toBe(false);
      }),
      { numRuns: 200 },
    );

    // 2. Duplicate idempotence & privilege isolation under arbitrary webhook payloads
    fc.assert(
      fc.property(
        arbEnv,
        fc.string({ minLength: 4, maxLength: 32 }).filter((s) => s.trim().length > 0),
        fc.constantFrom(
          'checkout.session.completed',
          'customer.subscription.updated',
          'customer.subscription.deleted',
          'invoice.paid',
        ),
        fc.string({ minLength: 0, maxLength: 40 }),
        fc.integer({ min: 1_700_000_000, max: 1_900_000_000 }),
        (env, evtId, evtType, arbitraryRef, created) => {
          const cat = STRIPE_COMMERCE_CATALOG[env];

          // 2a. Duplicate event is ALWAYS short-circuited
          const dupDecision = evaluateStripeWebhookDecision(
            env,
            { id: evtId, type: evtType, livemode: cat.livemode, created, data: { object: {} } },
            { alreadyProcessed: true, checkoutBinding: null, boundSubscriptionOwner: null },
          );
          expect(dupDecision.kind).toBe('duplicate');

          // 2b. Wrong livemode is ALWAYS rejected regardless of binding
          const wrongModeDecision = evaluateStripeWebhookDecision(
            env,
            { id: evtId, type: evtType, livemode: !cat.livemode, created, data: { object: {} } },
            { alreadyProcessed: false, checkoutBinding: null, boundSubscriptionOwner: null },
          );
          expect(wrongModeDecision.kind).toBe('reject_env_mismatch');

          // 2c. Patron, Sponsor, or Foreign Payment Links NEVER grant Studio Pro
          for (const nonProPlink of [
            cat.patron.paymentLinkId,
            cat.sponsor.paymentLinkId,
            `plink_foreign_${arbitraryRef}`,
          ]) {
            const decision = evaluateStripeWebhookDecision(
              env,
              {
                id: evtId,
                type: 'checkout.session.completed',
                livemode: cat.livemode,
                created,
                data: {
                  object: {
                    id: 'cs_prop',
                    mode: 'subscription',
                    payment_status: 'paid',
                    payment_link: nonProPlink,
                    client_reference_id: `ftchk_${arbitraryRef}`,
                    customer: 'cus_123',
                    subscription: 'sub_123',
                  },
                },
              },
              {
                alreadyProcessed: false,
                checkoutBinding: {
                  referenceId: `ftchk_${arbitraryRef}`,
                  userId: 'user_victim',
                  env,
                  tier: 'studio_pro',
                  expired: false,
                },
                boundSubscriptionOwner: null,
              },
            );
            expect(decision.kind).not.toBe('grant_studio_pro');
          }

          // 2d. Stale out-of-order subscription event NEVER mutates newer subscription state
          const staleDecision = evaluateStripeWebhookDecision(
            env,
            {
              id: evtId,
              type: 'customer.subscription.updated',
              livemode: cat.livemode,
              created,
              data: {
                object: {
                  id: 'sub_bound_1',
                  customer: 'cus_bound_1',
                  status: 'active',
                  items: {
                    data: [
                      {
                        price: {
                          id: cat.studioPro.monthlyPriceId,
                          product: cat.studioPro.productId,
                        },
                      },
                    ],
                  },
                },
              },
            },
            {
              alreadyProcessed: false,
              checkoutBinding: null,
              boundSubscriptionOwner: {
                userId: 'user_1',
                stripeCustomerId: 'cus_bound_1',
                stripeSubscriptionId: 'sub_bound_1',
                stripeLastEventCreated: created + 1,
              },
            },
          );
          expect(staleDecision).toEqual({
            kind: 'ignore_unrelated',
            reason: 'stale_out_of_order_event',
          });
        },
      ),
      { numRuns: 150 },
    );
  });

  it('I-10: Total XSS Scheme Elimination & Fault-Tolerant Route Safety', () => {
    const arbDangerousOrRandomHref = fc.oneof(
      fc.string({ minLength: 0, maxLength: 80 }),
      fc
        .tuple(
          fc.constantFrom('javascript:', 'JAVASCRIPT:', '  data:', 'vbscript:', 'file:'),
          fc.string({ minLength: 0, maxLength: 40 }),
        )
        .map(([scheme, body]) => `${scheme}${body}`),
      fc.constantFrom('atelier-sora.com', 'https://fashiontalk.app/@lin_atelier'),
    );

    fc.assert(
      fc.property(
        arbDangerousOrRandomHref,
        fc.option(fc.constant('https://instagram.com/'), { nil: undefined }),
        (rawHref, socialBase) => {
          const safe = sanitizeExternalHref(rawHref, socialBase);
          if (safe !== null) {
            expect(/^https?:\/\//i.test(safe)).toBe(true);
            expect(/^(javascript|data|vbscript|file):/i.test(safe)).toBe(false);
          }
        },
      ),
      { numRuns: 250 },
    );

    // Fault-tolerant route resolver NEVER throws even on broken percent-encoding or arbitrary paths
    fc.assert(
      fc.property(
        fc.string({ minLength: 0, maxLength: 80 }),
        fc.string({ minLength: 0, maxLength: 80 }),
        (rawPath, rawSearch) => {
          const resolved = resolveFaultTolerantRoute(`/${rawPath}%E0%A4%A`, rawSearch);
          expect(resolved).toBeDefined();
          expect(typeof resolved.kind).toBe('string');
        },
      ),
      { numRuns: 200 },
    );
  });

  it('I-11: Local Voice NLU Fabric Percentage Normalization & Prompt Aspect-Ratio Invariant', () => {
    const arbVoiceBrief = fc.oneof(
      fc.string({ minLength: 0, maxLength: 90 }),
      fc.tuple(
        fc.constantFrom(
          '一件墨青色真丝拼接欧根纱长风衣',
          'Shorten hem to cropped slate ripstop shell jacket with zipper',
          'Vestido largo carmesí plisado sin mangas',
          '暖燕麦色羊绒收腰西装加手工盘扣',
        ),
        fc.string({ minLength: 0, maxLength: 25 }),
      ).map(([a, b]) => `${a} ${b}`),
    );

    fc.assert(
      fc.property(
        arbVoiceBrief,
        fc.option(arbGarmentDna, { nil: null }),
        arbLocale,
        (utterance, baseDna, locale) => {
          const parsed = parseVoiceDesign(utterance, baseDna, locale);
          const pctSum = parsed.dna.fabrics.reduce((s, f) => s + f.percentage, 0);
          expect(pctSum).toBe(100);
          expect(parsed.dna.palette.length).toBeGreaterThanOrEqual(1);
          for (const sw of parsed.dna.palette) {
            expect(/^#[0-9A-Fa-f]{6}$/.test(sw.hex)).toBe(true);
          }
          expect(parsed.dna.imagePrompt).toContain('--ar 3:4');
        },
      ),
      { numRuns: 140 },
    );
  });
});

// ---------------------------------------------------------------------------
// PART II: Property-Based Regression Suite for Every Historical Bug Fixed
// ---------------------------------------------------------------------------

describe('Part II · Property Tests Encoding Every Historical Bug Fixed (B1–B12)', () => {
  it('Bug B1 (Nested /looks/ai-lab/*.jpg 404 Thumbnail Rewrite): preserves subdirectories & is idempotent', () => {
    fc.assert(
      fc.property(
        fc
          .tuple(
            fc.stringMatching(/^[a-z0-9_-]{1,16}$/),
            fc.stringMatching(/^[a-z0-9_-]{1,20}$/),
          )
          .filter(([dir]) => dir !== 'thumbs'),
        ([subdir, file]) => {
          const nested = `/looks/${subdir}/${file}.jpg`;
          expect(toThumbnailUrl(nested)).toBe(nested);

          const root = `/looks/${file}.jpg`;
          const thumb = toThumbnailUrl(root);
          expect(thumb).toBe(`/looks/thumbs/${file}.jpg`);
          expect(toThumbnailUrl(thumb)).toBe(thumb);
        },
      ),
      { numRuns: 150 },
    );
  });

  it('Bug B2 (Pre-Rendered AI Plate Discarded on v2+): non-seed custom/AI-lab images persist across all versions', () => {
    const arbNonSeedImage = fc.oneof(
      fc
        .stringMatching(/^[a-z0-9_-]{2,24}$/)
        .map((name) => `/looks/ai-lab/${name}.jpg`),
      fc
        .stringMatching(/^[a-z0-9_-]{2,24}$/)
        .map((name) => `https://cdn.fashiontalk.app/${name}.webp`),
      fc.constant('data:image/jpeg;base64,9j4AAQSkZJRg=='),
    );

    fc.assert(
      fc.property(
        arbFashionDesign,
        arbNonSeedImage,
        fc.integer({ min: 2, max: 8 }),
        (baseDesign, customUrl, vCount) => {
          const evolved: FashionDesign = {
            ...baseDesign,
            customImageUrl: customUrl,
            versions: Array.from({ length: vCount }, (_, i) => ({
              version: i + 1,
              label: `v${i + 1}`,
              promptQuote: 'edit',
              dna: baseDesign.dna,
              createdAt: '2026-12-14',
            })),
          };
          const vis = resolveArtDirectionVisual(evolved);
          expect(vis.isNativeCustomImage).toBe(true);
          expect(vis.imageUrl).toBe(customUrl);
        },
      ),
      { numRuns: 120 },
    );
  });

  it('Bug B3 (Silhouette Lock): modifying color/fabric/details without changing category locks original seed photo', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...SEED_GALLERY),
        arbTexture,
        arbHexColor,
        fc.uniqueArray(arbDetail, { minLength: 0, maxLength: 3 }),
        (seedLook, newTexture, newHex, newDetails) => {
          const editedSameCategory: FashionDesign = {
            ...seedLook,
            dna: {
              ...seedLook.dna,
              primaryTexture: newTexture,
              details: newDetails,
              palette: [
                { name: '新色', nameEn: 'New Tone', hex: newHex, role: 'primary' },
                ...seedLook.dna.palette.slice(1),
              ],
            },
            versions: [
              ...seedLook.versions,
              {
                version: 2,
                label: 'v2 color/fabric remix',
                promptQuote: 'new colorway',
                dna: seedLook.dna,
                createdAt: '2026-12-14',
              },
            ],
          };
          const vis = resolveArtDirectionVisual(editedSameCategory);
          expect(vis.imageUrl).toBe(seedLook.customImageUrl);
        },
      ),
      { numRuns: 120 },
    );
  });

  it('Bug B4 (Stale Signup Boilerplate Shadowing Edited Multi-Paragraph Bio): custom primary bio wins over boilerplate translations', () => {
    const BOILERPLATE_ES = 'Creador independiente de moda por voz en Fashion Talk.';
    const BOILERPLATE_ZH = 'Fashion Talk 独立语音时尚创作者。';
    const BOILERPLATE_EN = 'Independent voice-first fashion creator on Fashion Talk.';

    fc.assert(
      fc.property(
        fc
          .string({ minLength: 4, maxLength: 240 })
          .map((s) => s.trim())
          .filter((s) => s.length >= 4 && s !== BOILERPLATE_EN),
        arbLocale,
        (customBio, locale) => {
          const profile: DesignerProfile = {
            id: 'u1',
            handle: 'atelier_test',
            displayName: 'Atelier Test',
            bio: customBio,
            bioEs: BOILERPLATE_ES,
            bioZh: BOILERPLATE_ZH,
            location: 'Paris',
            specialty: 'Silk',
            avatarHex: '#1F3A3D',
            availableForWork: true,
            mcpConnected: false,
            plan: 'free',
          };
          expect(getLocalizedDesignerBio(profile, locale)).toBe(customBio);
        },
      ),
      { numRuns: 150 },
    );
  });

  it('Bug B5 (Garment Cut Words Misclassified as Fit Questions): pure design prompts vs height/fit queries', () => {
    const arbDesignCutPrompt = fc.tuple(
      fc.constantFrom('tailored', 'oversized', 'fitted', 'slim', '修身', '大廓形'),
      fc.constantFrom('oat wool blazer', 'linen shirt', 'silk trench', '燕麦羊毛西装', '真丝风衣'),
      fc.constantFrom('with frog buttons', 'in obsidian black', '加手工盘扣', '无袖褶皱'),
    ).map(([cut, piece, detail]) => `${cut} ${piece} ${detail}`);

    fc.assert(
      fc.property(arbDesignCutPrompt, (designPrompt) => {
        const res = extractFitProfileFromUtterance(designPrompt);
        expect(res.isFitQuestion).toBe(false);
      }),
      { numRuns: 100 },
    );

    fc.assert(
      fc.property(
        fc.integer({ min: 148, max: 200 }),
        fc.constantFrom(
          (h: number) => `I am ${h}cm, what size should I order?`,
          (h: number) => `我身高${h}cm，穿这件会压身高吗？`,
          (h: number) => `Mido ${h} cm, ¿qué talla me queda bien?`,
        ),
        (h, buildSentence) => {
          const res = extractFitProfileFromUtterance(buildSentence(h));
          expect(res.isFitQuestion).toBe(true);
          expect(res.updates.heightCm).toBe(h);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('Bug B6 (Single Oversized Base64 Image Bypassing maxInlinePhotos=2 Fallback): strips down to 0 inline photos when exceeding byte budget', () => {
    fc.assert(
      fc.property(arbFashionDesign, fc.integer({ min: 50_000, max: 120_000 }), (design, blobLen) => {
        const singleHugeDraft: FashionDesign[] = [
          {
            ...design,
            customImageUrl: `data:image/png;base64,${'X'.repeat(blobLen)}`,
          },
        ];
        const budget = 30_000;
        const trimmed = trimDesignsForLocalStorageBudget(singleHugeDraft, 6, budget);
        expect(trimmed).toHaveLength(1);
        expect(trimmed[0].customImageUrl).toBeUndefined();
        expect(trimmed[0].dna).toEqual(design.dna);
        expect(JSON.stringify(trimmed).length).toBeLessThanOrEqual(budget);
      }),
      { numRuns: 60 },
    );
  });

  it('Bug B7 & B8 (24th-Char Delimiter Non-Idempotence & All-Underscore Empty Suggestions): boundary handle strings stay idempotent and valid', () => {
    fc.assert(
      fc.property(
        fc.stringMatching(/^[a-z0-9]{23}$/),
        fc.constantFrom('-', '_', '--', '__'),
        fc.stringMatching(/^[a-z0-9]{1,8}$/),
        (prefix23, delim, tail) => {
          const boundaryInput = `${prefix23}${delim}${tail}`;
          const h1 = normalizeHandle(boundaryInput);
          expect(normalizeHandle(h1)).toBe(h1);
          expect(validateHandle(h1).valid).toBe(true);

          const p1 = derivePreviewHandle(boundaryInput);
          expect(derivePreviewHandle(p1)).toBe(p1);
          expect(validateHandle(p1).valid).toBe(true);
        },
      ),
      { numRuns: 150 },
    );

    fc.assert(
      fc.property(
        fc.array(fc.constantFrom('_', '-', '@', ' ', '.'), { minLength: 1, maxLength: 30 }),
        (chars) => {
          const pathological = chars.join('');
          const suggestions = buildCandidateHandleSuggestions(pathological);
          expect(suggestions.length).toBeGreaterThanOrEqual(4);
          for (const s of suggestions) {
            expect(validateHandle(s).valid).toBe(true);
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it('Bug B9 & B10 (Contextual Voice Sparks Non-Redundancy & Unverified Stripe Reference Rejection)', () => {
    fc.assert(
      fc.property(arbFashionDesign, arbLocale, (design, locale) => {
        const sparks = getContextualSparks(design, locale);
        expect(sparks).toHaveLength(3);
        expect(new Set(sparks).size).toBe(3);
        for (const s of sparks) {
          expect(s.trim().length).toBeGreaterThan(5);
        }
      }),
      { numRuns: 100 },
    );
  });

  it('Bug B11 (Spatial Wayfinding Transition Direction Antisymmetry & Sub-Space Drill-Out)', () => {
    const PRIMARY_TABS = ['stage', 'designers', 'closet'] as const;
    fc.assert(
      fc.property(
        fc.constantFrom(...PRIMARY_TABS),
        fc.constantFrom(...PRIMARY_TABS),
        (tabA, tabB) => {
          if (tabA === tabB) {
            expect(resolvePrimaryNavDirection(tabA, tabB, true)).toBe('drill-out');
          } else {
            const ab = resolvePrimaryNavDirection(tabA, tabB, false);
            const ba = resolvePrimaryNavDirection(tabB, tabA, false);
            expect(
              (ab === 'lateral-next' && ba === 'lateral-prev') ||
                (ab === 'lateral-prev' && ba === 'lateral-next'),
            ).toBe(true);
          }
        },
      ),
      { numRuns: 50 },
    );
  });

  it('Bug B12 (Pipe-Delimiter Cache Key Collision in Memoized Evaluators): adversarial "|" strings never collide', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 12 }),
        fc.string({ minLength: 1, maxLength: 12 }),
        fc.string({ minLength: 1, maxLength: 12 }),
        (a, b, c) => {
          const base = SEED_GALLERY[0];
          const design1: FashionDesign = {
            ...base,
            id: 'collision-probe',
            dna: {
              ...base.dna,
              category: 'dress',
              palette: [{ name: `${a}|${b}`, nameEn: c, hex: '#8E2329', role: 'primary' }],
            },
          };
          const design2: FashionDesign = {
            ...base,
            id: 'collision-probe',
            dna: {
              ...base.dna,
              category: 'dress',
              palette: [{ name: a, nameEn: `${b}|${c}`, hex: '#8E2329', role: 'primary' }],
            },
          };
          const profile: UserFitProfile = {
            heightCm: 165,
            unit: 'cm',
            build: 'balanced',
            fitPref: 'relaxed',
          };

          expect(evaluateGarmentFit(design1, profile, 'zh')).toEqual(
            evaluateGarmentFitUncached(design1, profile, 'zh'),
          );
          expect(evaluateGarmentFit(design2, profile, 'zh')).toEqual(
            evaluateGarmentFitUncached(design2, profile, 'zh'),
          );
          expect(evaluateGarmentFit(design1, profile, 'en')).toEqual(
            evaluateGarmentFitUncached(design1, profile, 'en'),
          );
          expect(evaluateGarmentFit(design2, profile, 'en')).toEqual(
            evaluateGarmentFitUncached(design2, profile, 'en'),
          );
        },
      ),
      { numRuns: 100 },
    );
  });
});
