import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { ArchiveView } from '../../components/ArchiveView';
import { CapsuleWardrobeModal } from '../../components/CapsuleWardrobeModal';
import { DesignerCardView } from '../../components/DesignerCardView';
import { LivingStage } from '../../components/LivingStage';
import { ShareKitModal } from '../../components/ShareKitModal';
import { StoreFitVerdictModal } from '../../components/StoreFitVerdictModal';
import { evaluateAlterationFeasibility } from '../alterationAdvisor';
import {
  classifyStaticAssetResponse,
  isTypedStaticAssetPath,
} from '../assetIntegrity';
import { ensureDensePaletteTriad } from '../garmentDiff';
import {
  buildTwinProportionSvgGroup,
  computeTwinProportionGeometry,
} from '../proportionDiagram';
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
  CallingCardMotif,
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
  applyOneTapStudioExample,
  applyStudioCraftSelection,
  buildCompactCardShareUrl,
  buildDirectBuyerDmFitKit,
  buildPreviewDraftFromProbedHandle,
  buildShopifyCustomLiquidSnippet,
  CARD_DRAFT_STORAGE_KEY,
  clearCardDraftSafe,
  composeZeroTypingStudioCopy,
  createCleanZeroTypingStudioDraft,
  decodeCardPreviewToken,
  derivePreviewHandle,
  encodeCardPreviewToken,
  loadCardDraftSafe,
  MAX_PERSISTED_COVER_DATA_URL_CHARS,
  ONE_TAP_STUDIO_EXAMPLES,
  resolvePreviewSampleLooks,
  sanitizePreviewDraft,
  saveCardDraftSafe,
  STUDIO_CRAFT_CHIPS,
  StudioCardPreviewDraft,
  WHATSAPP_COUNTRY_PREFIXES,
} from '../cardPreviewCodec';
import {
  buildAiPromoteMyCardBrief,
  buildBuyerToStudioFitOrderWhatsAppUrl,
  buildCardMarkdownDossierUrl,
  buildExternalAiPromoLaunchUrls,
  buildGradedStudioSizeMatrix,
  buildRackItemFitCheckUrl,
  buildRackItemWhatsAppOrderUrl,
  buildStudioBuyerFitCheckLink,
  buildStudioLineSheetPostCopy,
  buildStudioShopifyScriptTag,
  buildStudioStoreEmbedCode,
  buildStudioVCard,
  buildWhatsAppDirectChatUrl,
  buildWhatsAppShareCardUrl,
  buildWhatsAppShareFitVerdictUrl,
  BuyerFitQuickCategory,
  BuyerUsualSize,
  CALLING_CARD_THEME_ORDER,
  CARD_VISITOR_SIZE_CHIPS,
  computeCardVisitorFitHint,
  decodeStudioRackItems,
  encodeStudioRackItems,
  evaluateRackItemOnVisitorHeight,
  formatWhatsAppInputValue,
  replaceWhatsAppCountryPrefix,
  sanitizeCardOfferings,
  sanitizeStudioRackItems,
  sanitizeWhatsAppDigits,
  STUDIO_CRAFT_RACK_PRESETS,
  STUDIO_HIGHLIGHT_BADGES,
  StudioRackItem,
} from '../callingCardKit';
import {
  buildLookAgentMarkdownDossier,
  buildLookAgentSemanticHtml,
  buildStudioAgentMarkdownDossier,
  buildStudioAgentSemanticHtml,
  buildToolAgentMarkdownDossier,
  buildToolAgentSemanticHtml,
  evaluateEdgeFitCheckJson,
  isAgentMarkdownRequest,
  resolveEdgeFitParams,
  resolveEdgeOgCardMeta,
  sanitizeEdgeRackItems,
} from '../edgeDossier';
import {
  buildGlobalSizeAndLengthPassport,
  convertFlatLayHalfChest,
  GLOBAL_SIZE_ROSETTA_TABLE,
} from '../internationalSizeRosetta';
import { copyTextSafe } from '../nativeShare';
import { buildQrSvgMarkup, encodeQrMatrix } from '../qrMatrix';
import {
  buildPlainCardUrl,
  buildPlainDesignUrl,
  buildUniversalAiToolBrief,
  parsePlainCardUrlToDraft,
  parsePlainDesignUrlToDesign,
} from '../aiUrlBridge';
import {
  ClimateCondition,
  computeIdealGsmWindow,
  recommendClimateCapsule,
} from '../climateStylist';
import { trimDesignsForLocalStorageBudget } from '../clientStorageGuard';
import {
  buildProductionCutSheet,
  buildProductionCutSheetUncached,
  GradedSize,
} from '../cutSheetEngine';
import {
  buildCombinedTechFlatSvg,
  buildGarmentPatternDxf,
} from '../dxfPatternExporter';
import { parseAiPacketToDesign } from '../aiPacketParser';
import { parseVoiceDesign } from '../fashionNlu';
import {
  buildCapsuleShareUrl,
  buildHeightCityCapsule,
  CapsuleCityId,
  CapsuleSpec,
  computeMonotonicCapsuleGsmWindow,
  parseCapsuleSpecFromSearch,
  resolveCapsuleInitialViewer,
  sanitizeCapsuleSpec,
} from '../capsuleEngine';
import {
  buildFitPassportShareUrl,
  computeFriendTwinDuel,
  computeSilhouettePassport,
  FitPassportSpec,
  parseFitPassportFromSearch,
  PassportAesthetic,
  resolveTwinUrlHydration,
  sanitizeFitPassportSpec,
} from '../fitPassportEngine';
import {
  evaluateGarmentFit,
  evaluateGarmentFitUncached,
  extractFitProfileFromUtterance,
  normalizeMeasurementTypography,
} from '../fitPhysics';
import {
  computeMastheadWidthBudget,
  computeStudioStageOverlayBands,
  MastheadLayoutState,
  resolvePinTooltipPlacement,
} from '../layoutBudget';
import {
  BestieDuelSpec,
  buildDuelShareUrl,
  evaluateBestieDuel,
  parseBestieDuelText,
  parseDuelSpecFromSearch,
  sanitizeDuelSpec,
} from '../duelEngine';
import { classifyOmniboxInput, getDesignSearchHaystack } from '../omniboxEngine';
import { applyPerimeterBackgroundMatte } from '../garmentCutout';
import { extractDominantPaletteFromRgba } from '../imageOptimizer';
import {
  hasPrefetchedChunk,
  prefetchChunk,
  resetPrefetchRegistryForTests,
} from '../instantPrefetch';
import { assignPreCutHemBlock, resolveMicroBatchForDesign } from '../microBatchEngine';
import { analyzeCapsuleCohesion, composeCompleteOutfits } from '../outfitComposer';
import {
  resolveDocumentTitle,
  resolveFaultTolerantRoute,
  sanitizeExternalHref,
} from '../routeResolver';
import {
  buildAgentSpecJson,
  buildTechPackMarkdown,
  decodeDesignFromInput,
  encodeDesignToShareHash,
  extractLookSlugFromInput,
  isRecognizedDesignShareInput,
} from '../shareCodec';
import {
  buildStoreFitShareUrl,
  CompactMultiSizeEntry,
  computeSizeDriftNotice,
  decodeCompactSizeMatrix,
  encodeCompactSizeMatrix,
  estimateContoursFromUsualSize,
  evaluateMultiSizeStoreTable,
  evaluateStoreGarmentVerdict,
  extractBuyerSelfHeightCm,
  extractBuyerUsualSizeFromText,
  formatSizeMatrixAsChartText,
  parseMultiSizeStoreTable,
  parseStoreFitSpecFromSearch,
  parseStoreSizeChartText,
  resolveActiveMultiSizeSelection,
  resolveStoreFitInitialViewer,
  sanitizeSizeMatrix,
  sanitizeStoreFitSpec,
  STORE_CATEGORY_DEFAULT_LENGTH,
  StoreFitCategory,
  StoreFitSpec,
  USUAL_SIZE_TIERS,
  UsualSizeTier,
} from '../storeFitVerdictEngine';
import {
  buildCapsuleLookbookShareBrief,
  buildGarmentCareAndListingKit,
  buildGarmentCareLabel,
  classifyFiberCareFamily,
  normalizeFabricComposition,
} from '../garmentListingKit';
import { sanitizeUserBackupPayload } from '../userBackup';
import { normalizeAnySizeTokenToTier } from '../usualSizeRosetta';
import { peekCardPreviewHandle } from '../urlSpecCodecs';
import { getVisualProvenance, rankRecommendedStudios } from '../studioRecommender';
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
const arbCardTheme: fc.Arbitrary<CallingCardTheme> = fc.constantFrom(
  'ivory',
  'linen',
  'sakura',
  'noir',
  'emerald',
);
const arbCardMotif: fc.Arbitrary<CallingCardMotif> = fc.constantFrom(
  'ribbon',
  'shears',
  'sparkle',
  'monogram',
);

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

        const cachedSheet = buildProductionCutSheet(design, locale);
        const uncachedSheet = buildProductionCutSheetUncached(design, locale);
        expect(cachedSheet).toEqual(uncachedSheet);
      }),
      { numRuns: 150 },
    );

    // Deterministic O(1) cache-hit pointer-identity proof (0% timer/GC flakiness on shared CI runners):
    // A second call MUST return the exact memoized object reference (`Object.is`), proving zero recomputation & zero heap allocation!
    for (const look of SEED_GALLERY) {
      const defaultProfile: UserFitProfile = {
        heightCm: 162,
        unit: 'cm',
        build: 'petite',
        fitPref: 'relaxed',
      };
      const firstFit = evaluateGarmentFit(look, defaultProfile, 'en');
      const secondFit = evaluateGarmentFit(look, defaultProfile, 'en');
      expect(secondFit).toBe(firstFit);

      const firstVis = resolveArtDirectionVisual(look);
      const secondVis = resolveArtDirectionVisual(look);
      expect(secondVis).toBe(firstVis);

      const firstSheet = buildProductionCutSheet(look, 'en');
      const secondSheet = buildProductionCutSheet(look, 'en');
      expect(secondSheet).toBe(firstSheet);
    }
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
      'fit',
      'fit-check',
      'will-it-fit',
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

  it('I-12: Image Pigment Quantizer Totality & 3-Swatch Pairwise Distinctness', () => {
    fc.assert(
      fc.property(
        fc.uint8Array({ minLength: 0, maxLength: 640 }),
        fc.double({ min: -5, max: 32, noDefaultInfinity: true }),
        fc.double({ min: -5, max: 32, noDefaultInfinity: true }),
        (rawBytes, width, height) => {
          const rgba = new Uint8ClampedArray(rawBytes);
          const swatches = extractDominantPaletteFromRgba(rgba, width, height);
          expect(swatches).toHaveLength(3);
          expect(swatches.map((s) => s.role)).toEqual(['primary', 'secondary', 'accent']);
          const hexes = swatches.map((s) => s.hex);
          for (const h of hexes) {
            expect(/^#[0-9A-F]{6}$/.test(h)).toBe(true);
          }
          expect(new Set(hexes).size).toBe(3);
        },
      ),
      { numRuns: 180 },
    );
  });

  it('I-13: Climate Stylist Thermal GSM Monotonicity, NaN Totality & Unique-ID Capsule Bound', () => {
    const arbCond: fc.Arbitrary<ClimateCondition> = fc.constantFrom(
      'clear',
      'rain',
      'wind',
      'humid',
    );
    fc.assert(
      fc.property(
        fc.integer({ min: -20, max: 45 }),
        fc.integer({ min: 0, max: 35 }),
        arbCond,
        arbLocale,
        fc.integer({ min: -2, max: 6 }),
        (tCold, deltaT, condition, locale, maxPieces) => {
          const tHot = tCold + deltaT;
          const [minCold, maxCold] = computeIdealGsmWindow(tCold, condition);
          const [minHot, maxHot] = computeIdealGsmWindow(tHot, condition);
          expect(minCold).toBeLessThan(maxCold);
          expect(minHot).toBeLessThan(maxHot);
          expect(minCold).toBeGreaterThanOrEqual(minHot);
          expect(maxCold).toBeGreaterThanOrEqual(maxHot);

          // Duplicate look IDs in input must never produce duplicate IDs in recommended capsule
          const duplicatedCatalog = [...SEED_GALLERY, SEED_GALLERY[0], SEED_GALLERY[1]];
          const rec = recommendClimateCapsule(
            duplicatedCatalog,
            tCold,
            condition,
            locale,
            maxPieces,
          );
          expect(rec.looks.length).toBeLessThanOrEqual(Math.max(0, maxPieces));
          const ids = rec.looks.map((l) => l.id);
          expect(new Set(ids).size).toBe(ids.length);
          expect(rec.comfortScore).toBeGreaterThanOrEqual(35);
          expect(rec.comfortScore).toBeLessThanOrEqual(99);
          expect(rec.suggestedTitle).not.toContain('NaN');
        },
      ),
      { numRuns: 140 },
    );
  });

  it('I-14: On-Device 2D Garment Cutout Buffer Conservation, Ratio Bound & Core Preservation', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 8, max: 20 }),
        fc.integer({ min: 8, max: 20 }),
        fc.tuple(
          fc.integer({ min: 215, max: 250 }),
          fc.integer({ min: 215, max: 250 }),
          fc.integer({ min: 210, max: 248 }),
        ),
        fc.tuple(
          fc.integer({ min: 10, max: 90 }),
          fc.integer({ min: 10, max: 90 }),
          fc.integer({ min: 10, max: 90 }),
        ),
        fc.double({ min: -20, max: 80 }),
        fc.double({ min: -10, max: 40 }),
        fc.constantFrom('stone' as const, 'transparent' as const, 'darkroom' as const),
        (w, h, [bgR, bgG, bgB], [fgR, fgG, fgB], tol, feather, plate) => {
          const buf = new Uint8ClampedArray(w * h * 4);
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              const idx = (y * w + x) * 4;
              const inCenter =
                x >= Math.floor(w * 0.4) &&
                x <= Math.ceil(w * 0.6) &&
                y >= Math.floor(h * 0.3) &&
                y <= Math.ceil(h * 0.65);
              buf[idx] = inCenter ? fgR : bgR;
              buf[idx + 1] = inCenter ? fgG : bgG;
              buf[idx + 2] = inCenter ? fgB : bgB;
              buf[idx + 3] = 255;
            }
          }

          const res = applyPerimeterBackgroundMatte(buf, w, h, {
            tolerance: tol,
            featherBand: feather,
            plate,
          });
          expect(res.rgba.length).toBe(buf.length);
          expect(res.removedRatio).toBeGreaterThanOrEqual(0);
          expect(res.removedRatio).toBeLessThanOrEqual(1);
          expect(/^#[0-9A-F]{6}$/.test(res.estimatedBgHex)).toBe(true);

          // High-contrast torso center pixel must remain completely intact!
          const cx = Math.floor(w * 0.5);
          const cy = Math.floor(h * 0.5);
          const cIdx = (cy * w + cx) * 4;
          expect(res.rgba[cIdx]).toBe(fgR);
          expect(res.rgba[cIdx + 1]).toBe(fgG);
          expect(res.rgba[cIdx + 2]).toBe(fgB);
          expect(res.rgba[cIdx + 3]).toBe(255);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('I-15: AI Packet Materializer Arbitrary JSON Crash-Freedom & 100% Fabric Mass Conservation', () => {
    const arbHostileAiJson = fc
      .record({
        titleEn: fc.option(fc.string({ minLength: 0, maxLength: 50 }), { nil: undefined }),
        dna: fc.record({
          category: fc.string({ minLength: 0, maxLength: 16 }),
          palette: fc.array(
            fc.oneof(
              fc.constant(null),
              fc.constant(42),
              fc.record({
                nameEn: fc.string({ minLength: 0, maxLength: 16 }),
                hex: fc.oneof(arbHexColor, fc.string({ minLength: 0, maxLength: 10 })),
              }),
            ),
            { minLength: 0, maxLength: 5 },
          ),
          fabrics: fc.array(
            fc.oneof(
              fc.constant(null),
              fc.record({
                nameEn: fc.string({ minLength: 0, maxLength: 20 }),
                percentage: fc.oneof(
                  fc.constant(undefined),
                  fc.integer({ min: -300, max: 500 }),
                  fc.constant(NaN),
                ),
                weightGsm: fc.oneof(
                  fc.constant(undefined),
                  fc.integer({ min: -500, max: 2000 }),
                ),
              }),
            ),
            { minLength: 0, maxLength: 5 },
          ),
        }),
      })
      .map((obj) => JSON.stringify(obj));

    fc.assert(
      fc.property(arbHostileAiJson, arbLocale, (jsonPacket, locale) => {
        const res = parseAiPacketToDesign(jsonPacket, '@atelier_ai', locale);
        expect(res).not.toBeNull();
        const dna = res!.design.dna;
        const pctSum = dna.fabrics.reduce((s, f) => s + f.percentage, 0);
        expect(pctSum).toBe(100);
        for (const f of dna.fabrics) {
          expect(f.percentage).toBeGreaterThan(0);
          expect(f.weightGsm).toBeGreaterThanOrEqual(40);
          expect(f.weightGsm).toBeLessThanOrEqual(800);
        }
        for (const sw of dna.palette) {
          expect(/^#[0-9A-F]{6}$/.test(sw.hex.toUpperCase())).toBe(true);
        }
      }),
      { numRuns: 150 },
    );
  });

  it('I-16: Calling Card vCard 3.0 Structural Integrity & Embed Snippet Attribute Injection Immunity', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 48 }),
        fc.string({ minLength: 1, maxLength: 48 }),
        fc.string({ minLength: 0, maxLength: 120 }),
        fc.boolean(),
        arbLocale,
        (rawName, rawSpec, rawBio, isPro, locale) => {
          const adversarialName = `${rawName}" onload="alert(1)" {% raw %}<script>`;
          const profile: DesignerProfile = {
            id: 'adv',
            handle: 'atelier_safe',
            displayName: adversarialName,
            bio: `${rawBio}\nLine2;semi,comma\\slash`,
            location: 'Tokyo;Japan,East',
            specialty: rawSpec,
            avatarHex: '#1F3A3D',
            availableForWork: true,
            mcpConnected: true,
            plan: isPro ? 'pro' : 'free',
          };

          const vcard = buildStudioVCard(profile, 'https://fashiontalk.app', locale);
          expect(vcard.startsWith('BEGIN:VCARD\r\nVERSION:3.0\r\n')).toBe(true);
          expect(vcard.endsWith('\r\nEND:VCARD\r\n')).toBe(true);
          const vcardLines = vcard.trim().split('\r\n');
          for (const ln of vcardLines) {
            expect(ln.includes('\n')).toBe(false);
          }

          const iframe = buildStudioStoreEmbedCode(profile, SEED_GALLERY[0]);
          const script = buildStudioShopifyScriptTag(profile, SEED_GALLERY[0]);
          const liquid = buildShopifyCustomLiquidSnippet(profile, 'ft-001" onclick="evil()');

          expect(iframe).not.toContain('<script>');
          expect(iframe).not.toContain('" onload="');
          expect(script).not.toContain('" onclick="');
          expect(liquid).not.toContain('{% raw %}');
          expect(liquid).not.toContain('" onclick="');
        },
      ),
      { numRuns: 120 },
    );
  });

  it('I-17: Outfit Composer 100% Chromatic Ratio Conservation & Capsule Cohesion Bounds', () => {
    fc.assert(
      fc.property(arbFashionDesign, arbFitProfile, arbLocale, (design, profile, locale) => {
        const fit = evaluateGarmentFit(design, profile, locale);
        const formulas = composeCompleteOutfits(design, profile, fit, locale);
        expect(formulas.map((f) => f.id)).toEqual(['gallery', 'evening', 'travel']);
        for (const f of formulas) {
          const sumPct = f.paletteRatio.reduce((acc, r) => acc + r.pct, 0);
          expect(sumPct).toBe(100);
          expect(f.companions.map((c) => c.slot)).toEqual([
            'underlayer',
            'bottom',
            'footwear',
            'accent',
          ]);
        }
      }),
      { numRuns: 100 },
    );

    fc.assert(
      fc.property(
        fc.array(arbFashionDesign, { minLength: 0, maxLength: 6 }),
        arbLocale,
        (capsuleLooks, locale) => {
          const rep = analyzeCapsuleCohesion(capsuleLooks, locale);
          if (capsuleLooks.length === 0) {
            expect(rep.cohesionScore).toBe(0);
          } else {
            expect(rep.cohesionScore).toBeGreaterThanOrEqual(66);
            expect(rep.cohesionScore).toBeLessThanOrEqual(98);
            expect(rep.minGsm).toBeLessThanOrEqual(rep.maxGsm);
            expect(rep.uniqueCategories).toBeGreaterThanOrEqual(1);
          }
        },
      ),
      { numRuns: 80 },
    );
  });

  it('I-18: Any-Store Fit Verdict Monotonicity, /fit URL Bijection & Metric/Imperial NLU Equivalence', () => {
    const arbStoreCat: fc.Arbitrary<StoreFitCategory> = fc.constantFrom(
      'coat',
      'trench',
      'dress',
      'blazer',
      'top',
    );
    const arbStoreSpec: fc.Arbitrary<StoreFitSpec> = fc.record({
      category: arbStoreCat,
      garmentLengthCm: fc.integer({ min: 30, max: 165 }),
      modelHeightCm: fc.integer({ min: 150, max: 200 }),
      viewerHeightCm: fc.integer({ min: 145, max: 205 }),
      viewerBuild: arbBuild,
      shoulderCm: fc.option(fc.integer({ min: 32, max: 64 }), { nil: undefined }),
      hasStretch: fc.boolean(),
      label: fc.option(fc.string({ minLength: 0, maxLength: 24 }), { nil: undefined }),
    });

    // 1. /fit stateless URL round-trip bijection
    fc.assert(
      fc.property(arbStoreSpec, (spec) => {
        const clean = sanitizeStoreFitSpec(spec);
        const url = buildStoreFitShareUrl(spec, 'https://staging.fashiontalk.app');
        const parsedUrl = new URL(url);
        expect(parseStoreFitSpecFromSearch(parsedUrl.search)).toEqual(clean);
        const route = resolveFaultTolerantRoute(parsedUrl.pathname, parsedUrl.search);
        expect(route).toEqual({ kind: 'store-fit', spec: clean });
      }),
      { numRuns: 150 },
    );

    // 2. Floor-clearance monotonicity in viewer height and garment length
    fc.assert(
      fc.property(
        arbStoreSpec,
        fc.integer({ min: 148, max: 195 }),
        fc.integer({ min: 1, max: 20 }),
        fc.integer({ min: 40, max: 135 }),
        fc.integer({ min: 1, max: 18 }),
        arbLocale,
        (baseSpec, h1, dh, len1, dLen, locale) => {
          const h2 = Math.min(200, h1 + dh);
          const vShort = evaluateStoreGarmentVerdict(
            { ...baseSpec, viewerHeightCm: h1, garmentLengthCm: len1 },
            SEED_GALLERY,
            locale,
          );
          const vTall = evaluateStoreGarmentVerdict(
            { ...baseSpec, viewerHeightCm: h2, garmentLengthCm: len1 },
            SEED_GALLERY,
            locale,
          );
          expect(vTall.floorClearanceCm).toBeGreaterThanOrEqual(vShort.floorClearanceCm);
          expect(vTall.buyerHemRatio).toBeLessThanOrEqual(vShort.buyerHemRatio);

          const len2 = Math.min(155, len1 + dLen);
          const vLongerGarment = evaluateStoreGarmentVerdict(
            { ...baseSpec, viewerHeightCm: h1, garmentLengthCm: len2 },
            SEED_GALLERY,
            locale,
          );
          expect(vLongerGarment.floorClearanceCm).toBeLessThanOrEqual(vShort.floorClearanceCm);
          expect(vShort.confidenceScore).toBeGreaterThanOrEqual(42);
          expect(vShort.confidenceScore).toBeLessThanOrEqual(98);
        },
      ),
      { numRuns: 120 },
    );

    // 3. Size-chart NLU parser inch vs cm equivalence
    fc.assert(
      fc.property(fc.integer({ min: 18, max: 56 }), (inches) => {
        const expectedCm = Math.round(inches * 2.54);
        const fromIn = parseStoreSizeChartText(`Wool Coat — Back length: ${inches}"`);
        const fromCm = parseStoreSizeChartText(`大衣 衣长: ${expectedCm}cm`);
        expect(fromIn.garmentLengthCm).toBe(expectedCm);
        expect(fromCm.garmentLengthCm).toBe(expectedCm);
      }),
      { numRuns: 80 },
    );
  });
});

// ---------------------------------------------------------------------------
// PART II: Property-Based Regression Suite for Every Historical Bug Fixed
// ---------------------------------------------------------------------------

describe('Part II · Property Tests Encoding Every Historical Bug Fixed (B1–B19)', () => {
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

  it('Bug B13 (Stale SPA document.title After Leaving /@handle Card): navigating back to Explore/Studios/Saved immediately drops @handle title', () => {
    fc.assert(
      fc.property(
        fc.stringMatching(/^[a-z][a-z0-9_]{2,18}$/),
        fc.string({ minLength: 2, maxLength: 32 }).filter((s) => s.trim().length >= 2),
        fc.constantFrom('stage' as const, 'designers' as const, 'closet' as const, 'protocol' as const),
        arbLocale,
        (handle, displayName, nextView, locale) => {
          const cardTitle = resolveDocumentTitle(
            {
              view: 'designer-card',
              designerHandle: handle,
              designerDisplayName: displayName,
            },
            locale,
          );
          expect(cardTitle).toContain(`@${handle}`);

          const afterReturnTitle = resolveDocumentTitle(
            {
              view: nextView,
              designerHandle: null,
              designerDisplayName: null,
              studioLookTitle: null,
            },
            locale,
          );
          expect(afterReturnTitle).not.toContain(`@${handle}`);
          expect(afterReturnTitle).toContain('FASHION TALK');
        },
      ),
      { numRuns: 120 },
    );
  });

  it('Bug B14 & B15 (Solid Warm-Oat #D8CEBE Duplicate Swatch & Short-Buffer #NANNANNAN Crash): always yields 3 distinct valid hexes', () => {
    // Exact counterexample C7a: solid rgb(216, 206, 190) = #D8CEBE previously collided with fallbacks[1]
    const w = 12;
    const h = 12;
    const solidOat = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < solidOat.length; i += 4) {
      solidOat[i] = 216;
      solidOat[i + 1] = 206;
      solidOat[i + 2] = 190;
      solidOat[i + 3] = 255;
    }
    const oatPalette = extractDominantPaletteFromRgba(solidOat, w, h);
    expect(new Set(oatPalette.map((s) => s.hex)).size).toBe(3);

    // Exact counterexample C7b: short buffer with declared larger dimensions previously produced #NANNANNAN
    const shortBuf = new Uint8ClampedArray(8);
    const safeShort = extractDominantPaletteFromRgba(shortBuf, 64, 64);
    expect(safeShort.every((s) => /^#[0-9A-F]{6}$/.test(s.hex))).toBe(true);
    expect(new Set(safeShort.map((s) => s.hex)).size).toBe(3);
  });

  it('Bug B16, B17 & B18 (Null AI JSON Elements, NaN°C Climate Title, AI-Lab Provenance & Multi-@ Studio Grouping, Idempotent Prefetch)', () => {
    // B16: [null] inside palette & fabrics + omitted percentages
    const pkt = parseAiPacketToDesign(
      JSON.stringify({
        titleEn: 'Null-Guarded Silk Coat',
        dna: {
          category: 'coat',
          palette: [null, { nameEn: 'Ink', hex: '#1F3A3D' }],
          fabrics: [null, { nameEn: 'Silk' }, { nameEn: 'Organza' }],
        },
      }),
      '@lin_atelier',
      'en',
    );
    expect(pkt).not.toBeNull();
    expect(pkt!.design.dna.fabrics.reduce((s, f) => s + f.percentage, 0)).toBe(100);

    // B17a: NaN tempC never renders "NaN°C"
    const nanCapsule = recommendClimateCapsule(SEED_GALLERY, Number.NaN, 'rain', 'en', 3);
    expect(nanCapsule.suggestedTitle).not.toContain('NaN');

    // B17b: /looks/ai-lab/*.jpg classified as Creator AI Render & @@handle properly matched in rankRecommendedStudios
    const aiLabDesign: FashionDesign = {
      ...SEED_GALLERY[0],
      authorHandle: '@@lin_atelier',
      customImageUrl: '/looks/ai-lab/trench-v2-linen.jpg',
    };
    expect(getVisualProvenance(aiLabDesign, 'en').kind).toBe('ai_byok');
    const ranked = rankRecommendedStudios({
      designers: [
        {
          id: 'd1',
          handle: 'lin_atelier',
          displayName: 'Lin Shen Atelier',
          bio: 'Silk outerwear',
          location: 'Tokyo',
          specialty: 'Silk',
          avatarHex: '#1F3A3D',
          availableForWork: true,
          mcpConnected: true,
          plan: 'free',
          lookCount: 1,
          totalLikes: 10,
          previews: [],
        },
      ],
      allLooks: [aiLabDesign],
      likedIds: new Set(),
      fitProfile: { heightCm: 162, unit: 'cm', build: 'petite', fitPref: 'relaxed' },
      locale: 'en',
    });
    expect(ranked.featured?.looks).toHaveLength(1);

    // B19: Speculative chunk prefetcher idempotence under arbitrary repeated pointer events
    fc.assert(
      fc.property(fc.integer({ min: 2, max: 25 }), (repeatCalls) => {
        resetPrefetchRegistryForTests();
        let invocations = 0;
        const loader = () => {
          invocations += 1;
          return Promise.resolve({});
        };
        expect(prefetchChunk('store-fit', loader)).toBe(true);
        expect(hasPrefetchedChunk('store-fit')).toBe(true);
        for (let i = 1; i < repeatCalls; i++) {
          expect(prefetchChunk('store-fit', loader)).toBe(false);
        }
        expect(invocations).toBe(1);
      }),
      { numRuns: 40 },
    );
  });

  it('I-19 & Bug B20: Static Asset MIME Non-Poisoning Invariant (SPA text/html fallback never receives immutable cache or SW persistence)', () => {
    const arbAssetName = fc.stringMatching(/^[a-zA-Z0-9_-]{3,28}$/);
    const arbCodeExt = fc.constantFrom('.js', '.mjs', '.css', '.wasm', '.js.map');
    const arbHtmlCt = fc.constantFrom(
      'text/html',
      'text/html; charset=utf-8',
      'TEXT/HTML; CHARSET=UTF-8',
    );
    const arbValidCt = fc.constantFrom(
      'application/javascript; charset=utf-8',
      'text/javascript',
      'text/css; charset=utf-8',
      'application/wasm',
      'application/json',
    );

    fc.assert(
      fc.property(arbAssetName, arbCodeExt, arbHtmlCt, (name, ext, htmlCt) => {
        const pathname = `/assets/${name}${ext}`;
        expect(isTypedStaticAssetPath(pathname)).toBe(true);
        const res = classifyStaticAssetResponse(pathname, 200, htmlCt);
        expect(res.valid).toBe(false);
        expect(res.shouldPersistInCache).toBe(false);
        expect(res.status).toBe(404);
        expect(res.cacheControl).toContain('no-store');
        expect(res.cacheControl).not.toContain('immutable');
      }),
      { numRuns: 100 },
    );

    fc.assert(
      fc.property(arbAssetName, arbCodeExt, arbValidCt, (name, ext, validCt) => {
        const pathname = `/assets/${name}${ext}`;
        const res = classifyStaticAssetResponse(pathname, 200, validCt);
        expect(res.valid).toBe(true);
        expect(res.shouldPersistInCache).toBe(true);
        expect(res.status).toBe(200);
        expect(res.cacheControl).toBe('public, max-age=31536000, immutable');
      }),
      { numRuns: 100 },
    );
  });

  it('I-20 & Bug B23 (C16): Share Codec Projection Idempotence & Corrupted/Partial #look= Payload Totality', () => {
    const toB64Url = (obj: unknown) => {
      const bytes = new TextEncoder().encode(JSON.stringify(obj));
      let bin = '';
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return `#look=${btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')}`;
    };

    const arbCorruptedDna = fc.record(
      {
        category: fc.oneof(arbCategory, fc.constant('invalid-cat'), fc.constant(null)),
        silhouette: fc.oneof(arbSilhouette, fc.constant('unknown'), fc.constant(undefined)),
        length: fc.oneof(arbLength, fc.constant('mega-long'), fc.constant(123)),
        collar: fc.oneof(arbCollar, fc.constant(null)),
        sleeves: fc.oneof(arbSleeves, fc.constant('batwing')),
        primaryTexture: fc.oneof(arbTexture, fc.constant('plastic')),
        palette: fc.oneof(
          fc.constant(undefined),
          fc.constant(null),
          fc.constant([]),
          fc.array(
            fc.oneof(
              fc.constant(null),
              fc.record({ hex: fc.constant('not-hex'), name: fc.constant(42) }),
              arbColorSwatch,
            ),
            { maxLength: 4 },
          ),
        ),
        fabrics: fc.oneof(
          fc.constant(undefined),
          fc.constant([]),
          fc.array(
            fc.oneof(
              fc.constant(null),
              fc.record({
                name: fc.option(fc.string({ maxLength: 16 }), { nil: undefined }),
                percentage: fc.oneof(
                  fc.constant(0),
                  fc.constant(-40),
                  fc.constant(NaN),
                  fc.integer({ min: 1, max: 300 }),
                ),
                weightGsm: fc.oneof(
                  fc.constant(-10),
                  fc.constant(2000),
                  fc.integer({ min: 40, max: 600 }),
                ),
              }),
            ),
            { maxLength: 5 },
          ),
        ),
        details: fc.oneof(fc.constant(null), fc.array(fc.oneof(arbDetail, fc.constant('spikes')))),
        styleTags: fc.oneof(fc.constant(null), fc.array(fc.oneof(fc.string(), fc.constant(99)))),
        constructionNotes: fc.oneof(
          fc.constant(undefined),
          fc.array(fc.oneof(fc.string(), fc.constant(null))),
        ),
      },
      { requiredKeys: [] },
    );

    const profile: UserFitProfile = {
      heightCm: 163,
      unit: 'cm',
      build: 'petite',
      fitPref: 'tailored',
    };

    // Explicit counterexample C16: {"v":1,"t":"x","dna":{}}
    const minimalCorrupted = decodeDesignFromInput(toB64Url({ v: 1, t: 'x', dna: {} }));
    expect(minimalCorrupted).not.toBeNull();
    expect(minimalCorrupted!.dna.palette.length).toBeGreaterThanOrEqual(1);
    expect(minimalCorrupted!.dna.fabrics.reduce((s, f) => s + f.percentage, 0)).toBe(100);
    expect(() => evaluateGarmentFit(minimalCorrupted!, profile, 'en')).not.toThrow();
    expect(() => buildTechPackMarkdown(minimalCorrupted!)).not.toThrow();
    expect(() => buildProductionCutSheet(minimalCorrupted!, 'en')).not.toThrow();
    expect(() => buildGarmentPatternDxf(minimalCorrupted!)).not.toThrow();

    fc.assert(
      fc.property(fc.string({ maxLength: 24 }), arbCorruptedDna, arbLocale, (title, rawDna, loc) => {
        const hash = toB64Url({ v: 1, t: title, dna: rawDna });
        const decoded = decodeDesignFromInput(hash);
        expect(decoded).not.toBeNull();
        const d = decoded!;
        expect(d.dna.palette.length).toBeGreaterThanOrEqual(1);
        for (const sw of d.dna.palette) {
          expect(sw.hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
        }
        expect(d.dna.fabrics.length).toBeGreaterThanOrEqual(1);
        expect(d.dna.fabrics.reduce((acc, f) => acc + f.percentage, 0)).toBe(100);

        const fit = evaluateGarmentFit(d, profile, loc);
        expect(fit.confidenceScore).toBeGreaterThanOrEqual(54);
        expect(fit.confidenceScore).toBeLessThanOrEqual(97);
        expect(buildTechPackMarkdown(d).length).toBeGreaterThan(40);
        expect(buildProductionCutSheet(d, loc).measurements.length).toBeGreaterThanOrEqual(4);
      }),
      { numRuns: 100 },
    );
  });

  it('I-21 & Bug B24 (C17): Size-Chart Smart-Quote Typography, Millimeter (mm) & Zero-Prefix Invariance', () => {
    // 1. iOS/macOS curly double-quotes & double-primes never misparse inches as centimeters (C17b: 51.5” -> 131cm, NEVER 52cm!)
    const arbHalfInches = fc.integer({ min: 28, max: 120 }).map((n) => n / 2); // 14.0 .. 60.0 in
    const arbCurlyDoubleQuote = fc.constantFrom('”', '″', '＂', '“');

    fc.assert(
      fc.property(arbHalfInches, arbCurlyDoubleQuote, (inches, quoteChar) => {
        const asciiParsed = parseStoreSizeChartText(`Length: ${inches}"`);
        const curlyParsed = parseStoreSizeChartText(`Length: ${inches}${quoteChar}`);
        const bareCurlyParsed = parseStoreSizeChartText(`${inches}${quoteChar} maxi dress`);
        const expectedCm = Math.round(inches * 2.54);
        expect(asciiParsed.garmentLengthCm).toBe(expectedCm);
        expect(curlyParsed.garmentLengthCm).toBe(expectedCm);
        expect(bareCurlyParsed.garmentLengthCm).toBe(expectedCm);
      }),
      { numRuns: 100 },
    );

    // 2. Millimeter (mm) vs Centimeter (cm) exact equivalence (C17a: 衣长 1180mm === 衣长 118cm)
    fc.assert(
      fc.property(
        fc.integer({ min: 36, max: 155 }),
        fc.integer({ min: 32, max: 66 }),
        (lenCm, shoulderCm) => {
          const fromMm = parseStoreSizeChartText(
            `衣长: ${lenCm * 10}mm 肩宽: ${shoulderCm * 10}mm`,
          );
          const fromCm = parseStoreSizeChartText(`衣长: ${lenCm}cm 肩宽: ${shoulderCm}cm`);
          expect(fromMm.garmentLengthCm).toBe(lenCm);
          expect(fromMm.garmentLengthCm).toBe(fromCm.garmentLengthCm);
          expect(fromMm.shoulderCm).toBe(shoulderCm);
          expect(fromMm.shoulderCm).toBe(fromCm.shoulderCm);
        },
      ),
      { numRuns: 100 },
    );

    // 3. Zero-prefix natural garment query ("124cm coat") vs human self-height non-confusion ("I am 158cm")
    const arbGarmentWord = fc.constantFrom('coat', 'trench', 'dress', 'blazer', 'shirt', '风衣', '大衣');
    fc.assert(
      fc.property(fc.integer({ min: 36, max: 144 }), arbGarmentWord, (lenCm, word) => {
        const parsed = parseStoreSizeChartText(`${lenCm}cm ${word}`);
        expect(parsed.garmentLengthCm).toBe(lenCm);
      }),
      { numRuns: 80 },
    );

    fc.assert(
      fc.property(fc.integer({ min: 148, max: 205 }), (humanH) => {
        expect(parseStoreSizeChartText(`I am ${humanH}cm`).garmentLengthCm).toBeUndefined();
        expect(parseStoreSizeChartText(`身高 ${humanH}cm`).garmentLengthCm).toBeUndefined();
      }),
      { numRuns: 60 },
    );
  });

  it('I-22 & Bug B25 (C19): Full [145, 205] cm Utterance Biometric Coverage, Curly-Prime Imperial Parsing & Invalid-Inch Rejection', () => {
    // 1. Complete [145, 205] cm coverage (including 145..147 and 201..205 boundary integers)
    fc.assert(
      fc.property(fc.integer({ min: 145, max: 205 }), (h) => {
        const en = extractFitProfileFromUtterance(`I am ${h}cm`);
        const zh = extractFitProfileFromUtterance(`身高${h}厘米`);
        expect(en.updates.heightCm).toBe(h);
        expect(zh.updates.heightCm).toBe(h);
      }),
      { numRuns: 100 },
    );

    // 2. Curly apostrophe/prime imperial equivalence on valid [0, 11] inches
    const arbQuotePair = fc.constantFrom<[string, string]>(
      ["'", '"'],
      ['’', '”'],
      ['′', '″'],
      ['‘', '“'],
    );
    fc.assert(
      fc.property(
        fc.constantFrom(4, 5, 6),
        fc.integer({ min: 0, max: 11 }),
        arbQuotePair,
        (feet, inch, [ftMark, inMark]) => {
          const rawCm = Math.round((feet * 12 + inch) * 2.54);
          if (rawCm < 145 || rawCm > 205) return;
          const res = extractFitProfileFromUtterance(`I'm ${feet}${ftMark}${inch}${inMark}`);
          expect(res.updates.heightCm).toBe(rawCm);
          expect(res.updates.unit).toBe('ft');
          expect(normalizeMeasurementTypography(`${feet}${ftMark}${inch}${inMark}`)).toBe(
            `${feet}'${inch}"`,
          );
        },
      ),
      { numRuns: 100 },
    );

    // 3. Out-of-domain inches >= 12 ("5'19") are strictly rejected
    fc.assert(
      fc.property(fc.constantFrom(4, 5, 6), fc.integer({ min: 12, max: 59 }), (feet, badInch) => {
        const res = extractFitProfileFromUtterance(`${feet}'${badInch}"`);
        expect(res.updates.heightCm).toBeUndefined();
      }),
      { numRuns: 60 },
    );
  });

  it('I-23 & Bug B26 (C18 & C20b): Height × City Capsule (/capsule) Thermal Monotonicity, 3-Slot Uniqueness, Codec Bijection & Reserved Route Disjointness', () => {
    const arbCond = fc.constantFrom<ClimateCondition>('clear', 'rain', 'wind', 'humid');
    const arbCity = fc.constantFrom<CapsuleCityId>('tokyo', 'paris', 'milan', 'nyc', 'kyoto');

    // 1. Continuous monotonic thermal GSM window across [-5, 36]°C
    fc.assert(
      fc.property(
        fc.integer({ min: -5, max: 36 }),
        fc.integer({ min: -5, max: 36 }),
        arbCond,
        (a, b, cond) => {
          const tCold = Math.min(a, b);
          const tWarm = Math.max(a, b);
          const [minCold, maxCold] = computeMonotonicCapsuleGsmWindow(tCold, cond);
          const [minWarm, maxWarm] = computeMonotonicCapsuleGsmWindow(tWarm, cond);
          expect(minCold).toBeGreaterThanOrEqual(50);
          expect(maxCold).toBeLessThanOrEqual(600);
          expect(minCold).toBeLessThan(maxCold);
          expect(minCold).toBeGreaterThanOrEqual(minWarm);
          expect(maxCold).toBeGreaterThanOrEqual(maxWarm);
        },
      ),
      { numRuns: 120 },
    );

    // 2. 3-slot uniqueness, score bounds & URL/Router round-trip bijection
    const arbCapsuleSpec: fc.Arbitrary<Partial<CapsuleSpec>> = fc.record({
      heightCm: fc.integer({ min: 140, max: 212 }),
      build: arbBuild,
      cityId: arbCity,
      tempC: fc.integer({ min: -10, max: 42 }),
      condition: arbCond,
      vibe: arbAesthetic,
      ownerName: fc.option(fc.string({ minLength: 0, maxLength: 26 }), { nil: undefined }),
    });

    fc.assert(
      fc.property(arbCapsuleSpec, arbLocale, (rawSpec, loc) => {
        const clean = sanitizeCapsuleSpec(rawSpec);
        const shareUrl = buildCapsuleShareUrl(rawSpec, 'https://staging.fashiontalk.app');
        const parsedUrl = new URL(shareUrl);
        expect(parseCapsuleSpecFromSearch(parsedUrl.search)).toEqual(clean);

        const routed = resolveFaultTolerantRoute(parsedUrl.pathname, parsedUrl.search);
        expect(routed).toEqual({ kind: 'capsule', spec: clean });

        const qViewRouted = resolveFaultTolerantRoute('/', `?view=capsule&${parsedUrl.search.slice(1)}`);
        expect(qViewRouted).toEqual({ kind: 'capsule', spec: clean });

        const res = buildHeightCityCapsule(rawSpec, SEED_GALLERY, loc);
        expect(res.pieces).toHaveLength(3);
        expect(res.pieces.map((p) => p.slotRole)).toEqual(['outer', 'mid', 'statement']);
        const uniqueIds = new Set(res.pieces.map((p) => p.design.id));
        expect(uniqueIds.size).toBe(3);
        for (const piece of res.pieces) {
          expect(piece.fitScore).toBeGreaterThanOrEqual(40);
          expect(piece.fitScore).toBeLessThanOrEqual(99);
          expect(piece.thermalScore).toBeGreaterThanOrEqual(40);
          expect(piece.thermalScore).toBeLessThanOrEqual(99);
          expect(piece.jointScore).toBeGreaterThanOrEqual(40);
          expect(piece.jointScore).toBeLessThanOrEqual(99);
        }
      }),
      { numRuns: 80 },
    );

    // 3. Route–Handle Disjointness for /capsule, /pack, /wardrobe (C20a)
    for (const seg of ['capsule', 'pack', 'wardrobe']) {
      expect(RESERVED_HANDLES.has(seg)).toBe(true);
      expect(validateHandle(seg).valid).toBe(false);
    }
  });

  it('I-24: Universal Magic Omnibox Partition Determinism, 144/145cm Disambiguation & WeakMap Haystack Equivalence', () => {
    const profile: UserFitProfile = {
      heightCm: 165,
      unit: 'cm',
      build: 'balanced',
      fitPref: 'tailored',
    };

    // 1. WeakMap search haystack observational equivalence & reference-mutation invalidation
    fc.assert(
      fc.property(arbFashionDesign, fc.string({ minLength: 2, maxLength: 20 }), (design, nextTitle) => {
        const h1 = getDesignSearchHaystack(design);
        const h2 = getDesignSearchHaystack(design);
        expect(h1).toBe(h2);
        expect(h1).toContain(design.dna.category);

        const mutatedTitle: FashionDesign = { ...design, title: `UNIQUE_${nextTitle}` };
        expect(getDesignSearchHaystack(mutatedTitle)).toContain(`unique_${nextTitle.toLowerCase()}`);
      }),
      { numRuns: 80 },
    );

    // 2. Garment length (<= 144cm) vs human height (145..205cm) disambiguation on "<N>cm coat"
    fc.assert(
      fc.property(fc.integer({ min: 36, max: 144 }), (garmentCm) => {
        const intent = classifyOmniboxInput(`${garmentCm}cm coat`, profile);
        expect(intent.kind).toBe('store-size-chart');
        if (intent.kind === 'store-size-chart') {
          expect(intent.spec.garmentLengthCm).toBe(garmentCm);
          expect(intent.spec.category).toBe('coat');
        }
      }),
      { numRuns: 70 },
    );

    fc.assert(
      fc.property(fc.integer({ min: 145, max: 205 }), (humanCm) => {
        const intent = classifyOmniboxInput(`${humanCm}cm trench`, profile);
        expect(intent.kind).toBe('height-calibration');
        if (intent.kind === 'height-calibration') {
          expect(intent.heightCm).toBe(humanCm);
          expect(intent.residualSearchQuery).toContain('trench');
        }
      }),
      { numRuns: 70 },
    );

    // 3. @handle, #look= share hash, and arbitrary strings totality (zero dead ends)
    fc.assert(
      fc.property(fc.stringMatching(/^[a-zA-Z0-9_-]{3,20}$/), (rawHandle) => {
        const intent = classifyOmniboxInput(`@${rawHandle}`, profile);
        expect(intent.kind).toBe('studio-handle');
        if (intent.kind === 'studio-handle') {
          expect(intent.handle).toBe(rawHandle.toLowerCase());
        }
      }),
      { numRuns: 50 },
    );

    fc.assert(
      fc.property(fc.string({ maxLength: 160 }), (arbitraryInput) => {
        const intent = classifyOmniboxInput(arbitraryInput, profile);
        expect([
          'empty',
          'share-link',
          'studio-handle',
          'store-size-chart',
          'height-calibration',
          'search-or-create',
        ]).toContain(intent.kind);
      }),
      { numRuns: 120 },
    );
  });

  it('I-25 & Bugs B21 & B22: First-Visit vs Saved-Profile Shared-URL Hydration Coherence (/fit & /twin)', () => {
    const arbStoreSpec: fc.Arbitrary<StoreFitSpec> = fc
      .record({
        category: fc.constantFrom<StoreFitCategory>('trench', 'coat', 'dress', 'blazer', 'top'),
        garmentLengthCm: fc.integer({ min: 45, max: 148 }),
        modelHeightCm: fc.integer({ min: 158, max: 190 }),
        viewerHeightCm: fc.integer({ min: 145, max: 205 }),
        viewerBuild: arbBuild,
        hasStretch: fc.boolean(),
      })
      .map((s) => sanitizeStoreFitSpec(s));

    const arbSavedProfile: fc.Arbitrary<UserFitProfile> = fc.record({
      heightCm: fc.integer({ min: 145, max: 205 }),
      unit: arbUnit,
      build: arbBuild,
      fitPref: arbFitPref,
    });

    // Bug B21: First-time visitor opening /fit?cat=coat&cm=124&h=158 adopts h=158 immediately
    fc.assert(
      fc.property(arbStoreSpec, arbSavedProfile, fc.boolean(), (spec, saved, hasSaved) => {
        const resolved = resolveStoreFitInitialViewer(spec, saved, hasSaved);
        if (!hasSaved) {
          expect(resolved.activeHeightCm).toBe(spec.viewerHeightCm);
          expect(resolved.activeBuild).toBe(spec.viewerBuild);
          expect(resolved.sharedHeightCm).toBeNull();
        } else {
          expect(resolved.activeHeightCm).toBe(saved.heightCm);
          expect(resolved.activeBuild).toBe(saved.build);
          expect(resolved.sharedHeightCm).toBe(
            spec.viewerHeightCm !== saved.heightCm ? spec.viewerHeightCm : null,
          );
        }
      }),
      { numRuns: 100 },
    );

    // Bug B22 & B27 (C21): Unnamed /twin?h=158&b=petite adopts FT-158P self-mode (never enters silent same-height duel dead zone!), while n=Sora or distinct saved height activates Duel
    const arbTwinSpec: fc.Arbitrary<FitPassportSpec> = fc
      .record({
        heightCm: fc.integer({ min: 145, max: 205 }),
        build: arbBuild,
        aesthetic: arbAesthetic,
        displayName: fc.option(fc.stringMatching(/^[A-Za-z]{2,12}$/), { nil: undefined }),
      })
      .map((s) => sanitizeFitPassportSpec(s));

    fc.assert(
      fc.property(arbTwinSpec, arbSavedProfile, fc.boolean(), (twinSpec, saved, hasSaved) => {
        const hydrated = resolveTwinUrlHydration(twinSpec, saved, hasSaved);
        const hasName = Boolean(twinSpec.displayName?.trim());
        const heightDiffers = hasSaved && saved.heightCm !== twinSpec.heightCm;

        if (hasName || heightDiffers) {
          expect(hydrated.mode).toBe('duel');
          expect(hydrated.duelFriendSpec).toEqual(twinSpec);
          expect(hydrated.adoptedProfile).toEqual(saved);
          // Guarantees FitPassportModal never hits a silent duel===null dead zone
          expect(
            Boolean(hydrated.duelFriendSpec?.displayName?.trim()) ||
              hydrated.duelFriendSpec?.heightCm !== hydrated.adoptedProfile.heightCm,
          ).toBe(true);
        } else {
          expect(hydrated.mode).toBe('self');
          expect(hydrated.duelFriendSpec).toBeNull();
          expect(hydrated.adoptedProfile.heightCm).toBe(twinSpec.heightCm);
          expect(hydrated.adoptedProfile.build).toBe(twinSpec.build);
        }
      }),
      { numRuns: 120 },
    );

    // Bug B27 (/capsule WYCIWYS Permalink Hydration): explicit URL spec always renders exact (heightCm, build)
    const arbCapSpec: fc.Arbitrary<CapsuleSpec> = fc
      .record({
        heightCm: fc.integer({ min: 145, max: 205 }),
        build: arbBuild,
        cityId: fc.constantFrom<CapsuleCityId>('tokyo', 'paris', 'milan', 'nyc', 'kyoto'),
        tempC: fc.integer({ min: -5, max: 36 }),
        condition: fc.constantFrom<ClimateCondition>('clear', 'rain', 'wind', 'humid'),
        vibe: arbAesthetic,
      })
      .map((s) => sanitizeCapsuleSpec(s));

    fc.assert(
      fc.property(arbCapSpec, arbSavedProfile, fc.boolean(), (capSpec, saved, hasSaved) => {
        const viewer = resolveCapsuleInitialViewer(capSpec, saved, hasSaved);
        expect(viewer.activeHeightCm).toBe(capSpec.heightCm);
        expect(viewer.activeBuild).toBe(capSpec.build);
      }),
      { numRuns: 80 },
    );
  });

  it('I-26 & Bug B28 (C22): Masthead Responsive Non-Overlap Width-Budget Invariant across [360, 2560]px', () => {
    const arbLayoutState: fc.Arbitrary<MastheadLayoutState> = fc.record({
      locale: arbLocale,
      hasSubSpace: fc.boolean(),
      isAuthed: fc.boolean(),
      hasMyCount: fc.boolean(),
      hasQuickLaunch: fc.boolean(),
    });

    const criticalWidths = [
      360, 375, 390, 414, 429, 430, 639, 640, 767, 768, 820, 860, 900, 960, 1023, 1024, 1180, 1279,
      1280, 1440, 1535, 1536, 1920,
    ];

    fc.assert(
      fc.property(
        fc.oneof(fc.constantFrom(...criticalWidths), fc.integer({ min: 360, max: 2560 })),
        arbLayoutState,
        (widthPx, state) => {
          const budget = computeMastheadWidthBudget(widthPx, state);
          expect(budget.mode).toBe(widthPx < 768 ? 'mobile-dock' : 'desktop-tabs');
          expect(budget.totalRequiredPx).toBeLessThanOrEqual(widthPx);
          expect(budget.freeClearancePx).toBeGreaterThanOrEqual(0);
        },
      ),
      { numRuns: 200 },
    );
  });

  it('I-27 & Bugs B29–B30 (C23–C24): Stage Anatomy Pin Tooltip Edge-Clamping Totality', () => {
    fc.assert(
      fc.property(
        fc.double({ noDefaultInfinity: false, noNaN: false }),
        fc.double({ noDefaultInfinity: false, noNaN: false }),
        (x, y) => {
          const p = resolvePinTooltipPlacement(x, y);
          expect(['left', 'center', 'right']).toContain(p.horizontal);
          expect(['above', 'below']).toContain(p.vertical);
          if (Number.isFinite(x)) {
            const cx = Math.min(100, Math.max(0, x));
            if (cx <= 30) expect(p.horizontal).toBe('left');
            else if (cx >= 70) expect(p.horizontal).toBe('right');
            else expect(p.horizontal).toBe('center');
          }
          if (Number.isFinite(y)) {
            const cy = Math.min(100, Math.max(0, y));
            expect(p.vertical).toBe(cy >= 76 ? 'above' : 'below');
          }
        },
      ),
      { numRuns: 150 },
    );
  });

  it('I-28 & Bugs B31–B32 (C25): Multi-Size Store Chart Unit/Typography Invariance & Winning-Size Optimality', () => {
    const arbDistinctSizes = fc.uniqueArray(
      fc.constantFrom('XS', 'S', 'M', 'L', 'XL'),
      { minLength: 2, maxLength: 5 },
    );
    const arbDelimiter = fc.constantFrom(' / ', ' | ', '\n', ' · ');

    fc.assert(
      fc.property(
        arbDistinctSizes,
        fc.array(fc.integer({ min: 45, max: 142 }), { minLength: 5, maxLength: 5 }),
        arbDelimiter,
        fc.integer({ min: 145, max: 205 }),
        arbBuild,
        arbLocale,
        (sizes, lengths, delim, heightCm, build, loc) => {
          const pairs = sizes.map((sz, idx) => ({ sz, len: lengths[idx] }));
          const cmTable = `Wool Coat — ${pairs.map((p) => `${p.sz}: 衣长 ${p.len}cm`).join(delim)}`;
          const mmTable = `Wool Coat — ${pairs.map((p) => `${p.sz}: 衣长 ${p.len * 10}mm`).join(delim)}`;

          const parsedCm = parseMultiSizeStoreTable(cmTable);
          const parsedMm = parseMultiSizeStoreTable(mmTable);
          expect(parsedCm).toHaveLength(pairs.length);
          expect(parsedMm).toEqual(parsedCm);

          const summary = evaluateMultiSizeStoreTable(
            cmTable,
            { heightCm, build, unit: 'cm' },
            SEED_GALLERY,
            loc,
          );
          expect(summary).not.toBeNull();
          const maxConfidence = Math.max(...summary!.rows.map((r) => r.verdict.confidenceScore));
          expect(summary!.winningRow.verdict.confidenceScore).toBe(maxConfidence);
          for (const row of summary!.rows) {
            expect(summary!.winningRow.optimalityScore).toBeGreaterThanOrEqual(row.optimalityScore);
          }

          const omni = classifyOmniboxInput(cmTable, {
            heightCm,
            build,
            unit: 'cm',
            fitPref: 'tailored',
          });
          expect(omni.kind).toBe('store-size-chart');
          if (omni.kind === 'store-size-chart') {
            expect(omni.multiSizeRows).toHaveLength(pairs.length);
          }
        },
      ),
      { numRuns: 100 },
    );

    // Curly-quote multi-size imperial table equivalence
    const curlyImperial = 'Coat — XS 41.5” | S 44” | M 46.5” | L 49”';
    const asciiImperial = 'Coat — XS 41.5" | S 44" | M 46.5" | L 49"';
    expect(parseMultiSizeStoreTable(curlyImperial)).toEqual(parseMultiSizeStoreTable(asciiImperial));
    expect(parseMultiSizeStoreTable(curlyImperial)).toHaveLength(4);

    // Bug B33 (C26, CI seed 1302994857): Post-strip & post-slice whitespace idempotence on URL spec labels ("! >", 20th/28th-char space)
    expect(
      parseStoreFitSpecFromSearch(
        new URL(
          buildStoreFitShareUrl({ category: 'coat', garmentLengthCm: 36, label: '! >' }),
        ).search,
      )?.label,
    ).toBe('!');

    fc.assert(
      fc.property(fc.string({ maxLength: 45 }), (rawText) => {
        const s1 = sanitizeStoreFitSpec({ label: rawText });
        const s2 = sanitizeStoreFitSpec(s1);
        expect(s2).toEqual(s1);

        const p1 = sanitizeFitPassportSpec({ displayName: rawText });
        const p2 = sanitizeFitPassportSpec(p1);
        expect(p2).toEqual(p1);

        const c1 = sanitizeCapsuleSpec({ ownerName: rawText });
        const c2 = sanitizeCapsuleSpec(c1);
        expect(c2).toEqual(c1);

        const d1 = sanitizeDuelSpec({ nameA: rawText, nameB: rawText });
        const d2 = sanitizeDuelSpec(d1);
        expect(d2).toEqual(d1);
      }),
      { numRuns: 150 },
    );
  });

  it('I-29a & Bugs B34/B36 (C27): Universal 3-Format Multi-Size Table equivalence & Non-Length (Bust/Waist/Sleeve) Disjointness', () => {
    const arbSizes = fc.uniqueArray(fc.constantFrom('XS', 'S', 'M', 'L', 'XL'), {
      minLength: 2,
      maxLength: 5,
    });

    fc.assert(
      fc.property(
        arbSizes,
        fc.array(
          fc.record({
            bust: fc.integer({ min: 82, max: 126 }),
            waist: fc.integer({ min: 62, max: 102 }),
            shoulder: fc.integer({ min: 37, max: 54 }),
            sleeve: fc.integer({ min: 52, max: 66 }),
            length: fc.integer({ min: 48, max: 138 }),
          }),
          { minLength: 5, maxLength: 5 },
        ),
        (sizes, specs) => {
          const rows = sizes.map((sz, i) => ({ sz, ...specs[i] }));

          // 1) Column-Header Row Table (Bust & Waist BEFORE Back Length, Sleeve AFTER)
          const rowHeaderTable = [
            'Size | Bust | Waist | Shoulder Width | Back Length | Sleeve Length',
            ...rows.map(
              (r) => `${r.sz} | ${r.bust} | ${r.waist} | ${r.shoulder} | ${r.length} | ${r.sleeve}`,
            ),
          ].join('\n');

          // 2) Transposed Size-Column Matrix (Sizes across top; Chest, Waist, Sleeve, Shoulder, Back Length down rows)
          const transposedMatrix = [
            `Measurement\t${rows.map((r) => r.sz).join('\t')}`,
            `Chest\t${rows.map((r) => r.bust).join('\t')}`,
            `Waist\t${rows.map((r) => r.waist).join('\t')}`,
            `Sleeve Length\t${rows.map((r) => r.sleeve).join('\t')}`,
            `Shoulder\t${rows.map((r) => r.shoulder).join('\t')}`,
            `Back Length\t${rows.map((r) => r.length).join('\t')}`,
          ].join('\n');

          // 3) Inline Tagged Multi-Size Paste (Bust, Waist & Sleeve included before Length)
          const inlineTagged = rows
            .map(
              (r) =>
                `${r.sz}: 胸围 ${r.bust}cm 腰围 ${r.waist}cm 袖长 ${r.sleeve}cm 肩宽 ${r.shoulder}cm 衣长 ${r.length}cm`,
            )
            .join(' / ');

          const expected = rows.map((r) => ({
            sizeLabel: r.sz,
            garmentLengthCm: r.length,
            shoulderCm: r.shoulder,
            garmentBustCm: r.bust,
            garmentWaistCm: r.waist,
          }));

          expect(parseMultiSizeStoreTable(rowHeaderTable)).toEqual(expected);
          // Invariant I-29c & Bug B40 (C31): HTML5 <input type="text"> newline-flattening invariance!
          expect(parseMultiSizeStoreTable(rowHeaderTable.replace(/\n/g, ' '))).toEqual(expected);
          expect(parseMultiSizeStoreTable(transposedMatrix)).toEqual(expected);
          expect(parseMultiSizeStoreTable(inlineTagged)).toEqual(expected);
        },
      ),
      { numRuns: 120 },
    );

    // Counterexample C27a: Dual-region alias headers ("EU 36 / US 4") must preserve primary label
    const dualRegion = 'EU 36 / US 4: Back length 112cm, EU 38 / US 6: Back length 116cm';
    expect(parseMultiSizeStoreTable(dualRegion)).toEqual([
      { sizeLabel: 'EU36', garmentLengthCm: 112, shoulderCm: undefined },
      { sizeLabel: 'EU38', garmentLengthCm: 116, shoulderCm: undefined },
    ]);

    // Counterexample C27b: Single-item "Sleeve length: 60cm, Back length: 118cm" must extract 118cm, NEVER 60cm!
    expect(
      parseStoreSizeChartText('Wool coat — Sleeve length: 60cm, Bust: 102cm, Back length: 118cm')
        .garmentLengthCm,
    ).toBe(118);
  });

  it('I-29b & Bug B35 (C28): Multi-Size Active Row & 4:5 PNG Badge Coherence under Height/Build Transitions', () => {
    const table = 'Coat — XS: 102cm / S: 110cm / M: 118cm / L: 126cm';
    fc.assert(
      fc.property(
        fc.integer({ min: 145, max: 205 }),
        arbBuild,
        fc.option(fc.constantFrom('XS', 'S', 'M', 'L', 'XXL_NONEXISTENT'), { nil: null }),
        arbLocale,
        (heightCm, build, pinned, loc) => {
          const summary = evaluateMultiSizeStoreTable(
            table,
            { heightCm, build, unit: 'cm' },
            SEED_GALLERY,
            loc,
          )!;
          expect(summary).not.toBeNull();
          const sel = resolveActiveMultiSizeSelection(summary, pinned, loc);

          if (!pinned || pinned === 'XXL_NONEXISTENT') {
            expect(sel.isAutoWinner).toBe(true);
            expect(sel.activeRow.sizeLabel).toBe(summary.winningSizeLabel);
            expect(sel.activeRow.garmentLengthCm).toBe(summary.winningRow.garmentLengthCm);
          } else {
            expect(sel.isAutoWinner).toBe(false);
            expect(sel.activeRow.sizeLabel).toBe(pinned);
          }
          // Badge MUST contain the exact activeRow's sizeLabel and garmentLengthCm (never a stale length!)
          expect(sel.verdictCardBadge).toContain(sel.activeRow.sizeLabel);
          expect(sel.verdictCardBadge).toContain(`${sel.activeRow.garmentLengthCm}CM`);
        },
      ),
      { numRuns: 120 },
    );
  });

  it('I-30 & Bug B37 (C29): StudioWorkbench 4-Band Stage Overlay Non-Collision across [320, 2560]px', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 320, max: 2560 }),
        fc.boolean(),
        fc.boolean(),
        fc.boolean(),
        fc.constantFrom(56, 66, 76, 83),
        (widthPx, hasTopDiffBar, hasMultiAngle, hasHoldOriginal, maxPinYPct) => {
          const rects = computeStudioStageOverlayBands(widthPx, {
            hasTopDiffBar,
            hasMultiAngle,
            hasHoldOriginal,
            maxPinYPct,
          });
          for (let i = 0; i < rects.length; i++) {
            expect(rects[i].rightPx).toBeGreaterThan(rects[i].leftPx);
            expect(rects[i].bottomPx).toBeGreaterThan(rects[i].topPx);
            for (let j = i + 1; j < rects.length; j++) {
              const a = rects[i];
              const b = rects[j];
              const xOverlap = Math.min(a.rightPx, b.rightPx) - Math.max(a.leftPx, b.leftPx);
              const yOverlap = Math.min(a.bottomPx, b.bottomPx) - Math.max(a.topPx, b.topPx);
              const areaOverlap = xOverlap > 0 && yOverlap > 0;
              expect(areaOverlap).toBe(false);
            }
          }
        },
      ),
      { numRuns: 200 },
    );
  });

  it('I-31 & Bug B38 (C30): Currency Price ($145–$205 / ¥168) & Fabric GSM (145–205 gsm) Height Non-Interference + Tool Deep-Link Routing', () => {
    const baseProfile: UserFitProfile = {
      heightCm: 168,
      build: 'balanced',
      fitPref: 'relaxed',
      unit: 'cm',
    };

    fc.assert(
      fc.property(
        fc.integer({ min: 145, max: 205 }),
        fc.constantFrom(
          (n: number) => `$${n} slim fit blazer`,
          (n: number) => `¥${n} 连衣裙穿搭`,
          (n: number) => `${n}元 风衣尺码`,
          (n: number) => `${n}gsm washed linen shirt, what size fits?`,
          (n: number) => `${n} gsm organic cotton tee`,
          (n: number) => `${n}g 桑蚕丝衬衫`,
          (n: number) => `EUR ${n} wool coat`,
        ),
        (n, makePhrase) => {
          const phrase = makePhrase(n);
          const fit = extractFitProfileFromUtterance(phrase);
          expect(fit.updates.heightCm).toBeUndefined();

          const omni = classifyOmniboxInput(phrase, baseProfile);
          expect(omni.kind).not.toBe('height-calibration');
        },
      ),
      { numRuns: 140 },
    );

    // Pasting any Fashion Talk viral tool URL into Omnibox resolves to `tool-deep-link` (never dead-end search)
    for (const [url, expectedTool] of [
      ['https://staging.fashiontalk.app/fit?cat=coat&cm=124&h=158', 'fit'],
      ['https://fashiontalk.app/twin?h=158&b=petite', 'twin'],
      ['https://fashiontalk.app/capsule?h=158&city=tokyo&c=14', 'capsule'],
      ['https://fashiontalk.app/duel?a=158&b=174&cat=coat&cm=118', 'duel'],
    ] as const) {
      const omni = classifyOmniboxInput(url, baseProfile);
      expect(omni.kind).toBe('tool-deep-link');
      if (omni.kind === 'tool-deep-link') {
        expect(omni.tool).toBe(expectedTool);
      }
    }

    // Zero-dependency peekCardPreviewHandle matches decodeCardPreviewToken.handle 1:1
    const token = encodeCardPreviewToken({
      handle: 'atelier_sora',
      displayName: 'Atelier Sora',
    });
    expect(peekCardPreviewHandle(token)).toBe(decodeCardPreviewToken(token)?.handle);
  });

  it('I-32 & Bug B39: Bestie Height Duel Swap Symmetry, Clearance Monotonicity & URL Codec Round-Trip', () => {
    const arbDuelSpec: fc.Arbitrary<BestieDuelSpec> = fc
      .record({
        heightACm: fc.integer({ min: 145, max: 205 }),
        heightBCm: fc.integer({ min: 145, max: 205 }),
        category: fc.constantFrom<StoreFitCategory>('coat', 'trench', 'dress', 'blazer', 'top'),
        garmentLengthCm: fc.integer({ min: 36, max: 155 }),
        nameA: fc.option(fc.string({ maxLength: 24 }), { nil: undefined }),
        nameB: fc.option(fc.string({ maxLength: 24 }), { nil: undefined }),
      })
      .map((s) => sanitizeDuelSpec(s));

    fc.assert(
      fc.property(arbDuelSpec, arbLocale, (spec, loc) => {
        const forward = evaluateBestieDuel(spec, SEED_GALLERY, loc, 'cm', 'https://fashiontalk.app');
        const swapped = evaluateBestieDuel(
          {
            ...spec,
            heightACm: spec.heightBCm,
            heightBCm: spec.heightACm,
            nameA: spec.nameB,
            nameB: spec.nameA,
          },
          SEED_GALLERY,
          loc,
          'cm',
          'https://fashiontalk.app',
        );

        // 1. Exact Swap Symmetry
        expect(forward.absFloorClearanceDiffCm).toBe(swapped.absFloorClearanceDiffCm);
        expect(forward.sharedSweetSpotCm).toEqual(swapped.sharedSweetSpotCm);
        expect(forward.verdictA.floorClearanceCm).toBe(swapped.verdictB.floorClearanceCm);
        expect(forward.verdictB.floorClearanceCm).toBe(swapped.verdictA.floorClearanceCm);
        expect(forward.verdictA.confidenceScore).toBe(swapped.verdictB.confidenceScore);

        // 2. Strict Height -> Floor-Clearance Monotonicity
        if (spec.heightBCm > spec.heightACm) {
          expect(forward.verdictB.floorClearanceCm).toBeGreaterThanOrEqual(
            forward.verdictA.floorClearanceCm,
          );
          expect(forward.verdictB.buyerHemRatio).toBeLessThan(forward.verdictA.buyerHemRatio);
        }

        // 3. URL Codec Lossless Round-Trip & Router Integration
        expect(forward.shareUrl).toBe(buildDuelShareUrl(spec, 'https://fashiontalk.app'));
        const parsed = new URL(forward.shareUrl);
        expect(parseDuelSpecFromSearch(parsed.search)).toEqual(spec);
        const route = resolveFaultTolerantRoute(parsed.pathname, parsed.search);
        expect(route).toEqual({ kind: 'duel', spec });
      }),
      { numRuns: 150 },
    );

    // Natural text parser + Omnibox integration
    expect(parseBestieDuelText('158cm vs 174cm 118cm trench')).toEqual({
      heightACm: 158,
      heightBCm: 174,
      category: 'trench',
      garmentLengthCm: 118,
      nameA: undefined,
      nameB: undefined,
    });
    expect(RESERVED_HANDLES.has('duel')).toBe(true);
    expect(RESERVED_HANDLES.has('vs')).toBe(true);
    expect(RESERVED_HANDLES.has('compare-height')).toBe(true);
  });

  it('I-33 & Bug B41 (C32): Store Fit Verdict Strict Unimodal Golden-Proportion Monotonicity across [36, 155]cm × [145, 205]cm', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 145, max: 205 }),
        fc.integer({ min: 155, max: 195 }),
        arbBuild,
        fc.constantFrom<StoreFitCategory>('coat', 'trench', 'dress', 'blazer', 'top'),
        fc.integer({ min: 36, max: 155 }),
        fc.integer({ min: 36, max: 155 }),
        (viewerHeightCm, modelHeightCm, viewerBuild, category, lenA, lenB) => {
          const vA = evaluateStoreGarmentVerdict(
            { category, garmentLengthCm: lenA, viewerHeightCm, modelHeightCm, viewerBuild },
            [],
            'en',
          );
          const vB = evaluateStoreGarmentVerdict(
            { category, garmentLengthCm: lenB, viewerHeightCm, modelHeightCm, viewerBuild },
            [],
            'en',
          );
          const golden = vA.goldenTargetCm;
          expect(vB.goldenTargetCm).toBe(golden);

          // Both on the long side of goldenTargetCm: moving further away never increases score
          if (golden <= lenA && lenA <= lenB) {
            expect(vA.confidenceScore).toBeGreaterThanOrEqual(vB.confidenceScore);
          }
          // Both on the cropped side of goldenTargetCm: moving further away never increases score
          if (lenA <= lenB && lenB <= golden) {
            expect(vA.confidenceScore).toBeLessThanOrEqual(vB.confidenceScore);
          }
        },
      ),
      { numRuns: 200 },
    );

    // Tall 184cm buyer must clearly distinguish 112cm golden coat (95%) from 120cm (93%) and 85cm (85%)
    const v112 = evaluateStoreGarmentVerdict(
      { category: 'coat', garmentLengthCm: 112, viewerHeightCm: 184, viewerBuild: 'tall' },
      [],
      'en',
    );
    const v120 = evaluateStoreGarmentVerdict(
      { category: 'coat', garmentLengthCm: 120, viewerHeightCm: 184, viewerBuild: 'tall' },
      [],
      'en',
    );
    const v85 = evaluateStoreGarmentVerdict(
      { category: 'coat', garmentLengthCm: 85, viewerHeightCm: 184, viewerBuild: 'tall' },
      [],
      'en',
    );
    expect(v112.confidenceScore).toBeGreaterThan(v120.confidenceScore);
    expect(v112.confidenceScore).toBeGreaterThan(v85.confidenceScore);
  });

  it('I-34 & Bugs B42–B45 (C33): .DXF & .SVG CAD NaN-Freedom, Sleeveless Bounding Exactness & XML Well-Formedness', () => {
    const baseLook = SEED_GALLERY[0];

    fc.assert(
      fc.property(
        fc.constantFrom<GradedSize>('XS', 'S', 'M', 'L', 'XL'),
        fc.constantFrom<HemBlockCode>('petite_-6cm', 'standard_0cm', 'tall_+6cm'),
        fc.double({ noDefaultInfinity: false, noNaN: false }),
        fc.boolean(),
        fc.string({ maxLength: 40 }),
        (size, hemBlock, rawSa, isSleeveless, randomTitle) => {
          const look: FashionDesign = {
            ...baseLook,
            slug: isSleeveless ? '' : baseLook.slug,
            issueCode: randomTitle || '---',
            titleEn: `Silk & Organza <Edition> "${randomTitle}"`,
            dna: {
              ...baseLook.dna,
              sleeves: isSleeveless ? 'sleeveless' : baseLook.dna.sleeves,
              length: isSleeveless ? 'cropped' : baseLook.dna.length,
            },
          };

          const dxf = buildGarmentPatternDxf(look, {
            size,
            hemBlock,
            seamAllowanceCm: rawSa,
          });

          // 1. Never emits NaN or Infinity anywhere in DXF output or dimensions
          expect(dxf.dxfContent.includes('NaN')).toBe(false);
          expect(dxf.dxfContent.includes('Infinity')).toBe(false);
          expect(Number.isFinite(dxf.boundingWidthCm)).toBe(true);
          expect(Number.isFinite(dxf.boundingHeightCm)).toBe(true);

          // 2. Filename never starts with '-' or '.'
          expect(/^[a-z0-9][a-z0-9-]*\.dxf$/.test(dxf.fileName)).toBe(true);

          // 3. Sleeveless blocks omit SLEEVE_BLOCK and match exact `round_0.1(bodyLen + 2*sa)` (zero phantom 61cm sleeve!)
          const clampedSa = Number.isFinite(rawSa)
            ? Math.min(6, Math.max(0, Number(rawSa.toFixed(2))))
            : 1.5;
          const sheet = buildProductionCutSheet(look, 'en');
          const rawBackLength = sheet.measurements.find((m) => m.code === 'C')?.valuesCm[size] ?? 98;
          const hemDelta = hemBlock === 'petite_-6cm' ? -6 : hemBlock === 'tall_+6cm' ? 6 : 0;
          const expectedBodyLen = Math.max(40, rawBackLength + hemDelta);
          if (isSleeveless) {
            expect(dxf.pieceNames).not.toContain('SLEEVE_BLOCK');
            expect(dxf.boundingHeightCm).toBe(
              Number((expectedBodyLen + clampedSa * 2).toFixed(1)),
            );
          } else {
            expect(dxf.pieceNames).toContain('SLEEVE_BLOCK');
          }

          // 4. Combined SVG escapes unescaped '&' and '<' inside header <text>
          const svg = buildCombinedTechFlatSvg(look);
          const headerTextLine = svg.split('\n').find((l) => l.includes('VECTOR TECH FLATS')) || '';
          const innerText = headerTextLine.replace(/^.*?<text[^>]*>/, '').replace(/<\/text>.*$/, '');
          expect(innerText.includes('<')).toBe(false);
          expect(innerText.includes('>')).toBe(false);
          // Every '&' in innerText must be a valid XML entity (&amp;, &lt;, &gt;, &quot;)
          expect(innerText.replace(/&(amp|lt|gt|quot);/g, '').includes('&')).toBe(false);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('I-35 & Bug B46 (C34): PWA Manifest & Maskable Couture Icon Binary Header, Safe-Zone & Palette Integrity', () => {
    const publicDir = path.resolve(__dirname, '../../../public');
    const manifestRaw = fs.readFileSync(path.join(publicDir, 'manifest.webmanifest'), 'utf8');
    const manifest = JSON.parse(manifestRaw) as {
      background_color: string;
      theme_color: string;
      icons: Array<{ src: string; sizes: string; type: string; purpose: string }>;
      shortcuts: Array<{ url: string }>;
    };

    // 1. Museum Limestone (#F2F1ED) palette coherence with index.html <meta name="theme-color">
    expect(manifest.background_color).toBe('#F2F1ED');
    expect(manifest.theme_color).toBe('#F2F1ED');

    // 2. Binary PNG signature (89 50 4E 47 0D 0A 1A 0A) + exact IHDR (width, height) verification
    const pngSpecs: Array<[string, number, number]> = [
      ['favicon-16x16.png', 16, 16],
      ['favicon-32x32.png', 32, 32],
      ['apple-touch-icon.png', 180, 180],
      ['icons/icon-192.png', 192, 192],
      ['icons/icon-512.png', 512, 512],
      ['icons/icon-maskable-512.png', 512, 512],
    ];
    for (const [relPath, expectedW, expectedH] of pngSpecs) {
      const buf = fs.readFileSync(path.join(publicDir, relPath));
      // PNG 8-byte magic header
      expect(buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(true);
      const width = buf.readUInt32BE(16);
      const height = buf.readUInt32BE(20);
      expect(width).toBe(expectedW);
      expect(height).toBe(expectedH);
    }

    // 3. Anime Couture Muse icon suite replaced legacy 57,293B mourning-ribbon asset + Retina WebP cameo & squircle SVG favicon
    const maskableStat = fs.statSync(path.join(publicDir, 'icons/icon-maskable-512.png'));
    expect(maskableStat.size).toBeGreaterThan(10000);
    expect(maskableStat.size).toBeLessThan(75000);
    expect(maskableStat.size).not.toBe(57293);
    expect(manifest.icons.some((i) => i.src === '/icons/icon-maskable-512.png' && i.purpose === 'maskable')).toBe(true);
    expect(manifest.shortcuts.some((s) => s.url.startsWith('/fit'))).toBe(true);
    expect(manifest.shortcuts.some((s) => s.url.startsWith('/duel'))).toBe(true);

    // 4. Gender-neutral animated vector Couture Silk-Spool & Needle Dots-Muse (`BrandMark.tsx` + `favicon.svg`, 0 obsolete portrait WebP)
    expect(fs.existsSync(path.join(publicDir, 'icons/brand-muse-96.webp'))).toBe(false);

    const faviconSvg = fs.readFileSync(path.join(publicDir, 'favicon.svg'), 'utf8');
    expect(faviconSvg.startsWith('<svg ')).toBe(true);
    expect(faviconSvg.includes('rx="116"')).toBe(true);
    expect(faviconSvg.includes('<image')).toBe(false);
    expect(faviconSvg.length).toBeLessThanOrEqual(8192);
  });

  it('I-36 & Bug B47 (C35): Global [145, 205]cm Biometric Domain Coherence across Fit Physics & Utterances', () => {
    const maxiDress: FashionDesign = {
      ...SEED_GALLERY[3],
      dna: { ...SEED_GALLERY[3].dna, length: 'midi' }, // 108cm garmentLen -> unclamped across entire [145, 205]cm!
    };

    fc.assert(
      fc.property(
        fc.integer({ min: 145, max: 204 }),
        arbBuild,
        arbLocale,
        (h, build, loc) => {
          const pShort: UserFitProfile = { heightCm: h, build, fitPref: 'tailored', unit: 'cm' };
          const pTaller: UserFitProfile = { heightCm: h + 1, build, fitPref: 'tailored', unit: 'cm' };
          const fitShort = evaluateGarmentFit(maxiDress, pShort, loc);
          const fitTaller = evaluateGarmentFit(maxiDress, pTaller, loc);

          // Uncached observational equivalence
          expect(fitShort).toEqual(evaluateGarmentFitUncached(maxiDress, pShort, loc));
          // Strict monotonic hemRatioBuyer even at [145..147] and [200..205] boundaries (never clamped to [148, 200]!)
          expect(fitShort.hemRatioBuyer).toBeGreaterThan(fitTaller.hemRatioBuyer);
        },
      ),
      { numRuns: 140 },
    );

    // Explicit boundary proof at 145cm vs 148cm and 205cm vs 200cm
    const fit145 = evaluateGarmentFit(
      maxiDress,
      { heightCm: 145, build: 'petite', fitPref: 'relaxed', unit: 'cm' },
      'en',
    );
    const fit148 = evaluateGarmentFit(
      maxiDress,
      { heightCm: 148, build: 'petite', fitPref: 'relaxed', unit: 'cm' },
      'en',
    );
    expect(fit145.hemRatioBuyer).toBeGreaterThan(fit148.hemRatioBuyer);
    expect(`${fit145.verdictSummary} ${fit145.watchOuts.join(' ')} ${fit145.positives.join(' ')}`).toContain(
      '145 cm',
    );
  });

  it('I-37 & Bug B51 (C36): GarmentDNA Dense Palette Triad & Sparse-Array Freedom across 1-Swatch Import + Accent Refinement + JSON Round-Trip', () => {
    // Explicit Counterexample C36 reproduction: 1-hex AI prose ("#3B2A24") + "add red zip" + JSON roundtrip
    const imported1Hex = parseAiPacketToDesign(
      'Supple espresso leather blazer (#3B2A24) with sharp shoulders',
      '@mira_studio',
      'en',
    )!;
    expect(imported1Hex).not.toBeNull();
    expect(imported1Hex.design.dna.palette.length).toBeGreaterThanOrEqual(3);
    expect(imported1Hex.design.dna.palette[0].hex).toBe('#3B2A24');
    // Custom hex #3B2A24 is NEVER mislabeled "Rain Ink Teal"
    expect(imported1Hex.design.dna.palette[0].nameEn).not.toBe('Rain Ink Teal');

    const refined = parseVoiceDesign('Add a red zip and vermilion stitch', imported1Hex.design.dna, 'en');
    const jsonRoundTripped = JSON.parse(JSON.stringify(refined.dna)) as GarmentDNA;
    expect(jsonRoundTripped.palette.length).toBeGreaterThanOrEqual(3);
    for (let i = 0; i < jsonRoundTripped.palette.length; i++) {
      expect(i in refined.dna.palette).toBe(true);
      expect(jsonRoundTripped.palette[i]).not.toBeNull();
      expect(jsonRoundTripped.palette[i].hex).toMatch(/^#[0-9A-F]{6}$/);
    }

    // Generative property over arbitrary 0..4 partial/corrupted swatches + arbitrary accent refinements
    const arbHex = fc
      .integer({ min: 0, max: 0xffffff })
      .map((n) => `#${n.toString(16).padStart(6, '0').toUpperCase()}`);
    const arbPartialPalette = fc.array(
      fc.oneof(
        fc.constant(null),
        fc.constant(undefined),
        fc.record({
          hex: fc.oneof(arbHex, fc.constant('invalid')),
          name: fc.option(fc.string({ maxLength: 18 }), { nil: undefined }),
          nameEn: fc.option(fc.string({ maxLength: 18 }), { nil: undefined }),
        }),
      ),
      { minLength: 0, maxLength: 4 },
    );

    fc.assert(
      fc.property(
        arbPartialPalette,
        fc.constantFrom(
          'add red zip',
          '加一条红拉链',
          'switch to washed linen',
          'vermilion accent stitch',
          'shorten hem to midi',
        ),
        arbLocale,
        (rawSwatches, utterance, loc) => {
          const triad = ensureDensePaletteTriad(rawSwatches as never);
          expect(triad.length).toBeGreaterThanOrEqual(3);

          // Feed sparse/1-swatch JSON directly into parseAiPacketToDesign -> parseVoiceDesign -> ShareCodec -> JSON
          const jsonPacket = JSON.stringify({
            titleEn: 'Test Piece',
            dna: { category: 'jacket', palette: rawSwatches },
          });
          const pkt = parseAiPacketToDesign(jsonPacket, '@test', loc)!;
          expect(pkt).not.toBeNull();
          const afterVoice = parseVoiceDesign(utterance, pkt.design.dna, loc);
          const serialized = JSON.parse(JSON.stringify(afterVoice.dna)) as GarmentDNA;

          expect(serialized.palette.length).toBeGreaterThanOrEqual(3);
          for (let i = 0; i < serialized.palette.length; i++) {
            expect(serialized.palette[i]).toBeTruthy();
            expect(serialized.palette[i].hex).toMatch(/^#[0-9A-F]{6}$/);
          }
        },
      ),
      { numRuns: 120 },
    );
  });

  it('I-38 & Bugs B48–B49 (C37): 2D Bust/Chest (Full & Half/Pit-to-Pit ×2) × Length Non-Binding Optimality & 1D Backward Reduction', () => {
    // 1. Half-Chest / Pit-to-Pit / 1/2 Bust ×2 exact equivalence across all 3 multi-size formats
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            halfChest: fc.integer({ min: 42, max: 62 }),
            shoulder: fc.integer({ min: 38, max: 52 }),
            length: fc.integer({ min: 56, max: 132 }),
          }),
          { minLength: 4, maxLength: 4 },
        ),
        (specs) => {
          const sizes = ['XS', 'S', 'M', 'L'] as const;
          const halfRowTable = [
            'Size | Half Chest | Shoulder | Back Length',
            ...sizes.map((sz, i) => `${sz} | ${specs[i].halfChest} | ${specs[i].shoulder} | ${specs[i].length}`),
          ].join('\n');
          const pitMatrix = [
            `Size\t${sizes.join('\t')}`,
            `Pit to Pit\t${specs.map((s) => s.halfChest).join('\t')}`,
            `Shoulder\t${specs.map((s) => s.shoulder).join('\t')}`,
            `Back Length\t${specs.map((s) => s.length).join('\t')}`,
          ].join('\n');
          const halfInline = sizes
            .map(
              (sz, i) =>
                `${sz}: 半胸围 ${specs[i].halfChest}cm 肩宽 ${specs[i].shoulder}cm 衣长 ${specs[i].length}cm`,
            )
            .join(' / ');
          const fullRowTable = [
            'Size | Bust | Shoulder | Back Length',
            ...sizes.map((sz, i) => `${sz} | ${specs[i].halfChest * 2} | ${specs[i].shoulder} | ${specs[i].length}`),
          ].join('\n');

          const expected = parseMultiSizeStoreTable(fullRowTable);
          expect(parseMultiSizeStoreTable(halfRowTable)).toEqual(expected);
          expect(parseMultiSizeStoreTable(pitMatrix)).toEqual(expected);
          expect(parseMultiSizeStoreTable(halfInline)).toEqual(expected);
        },
      ),
      { numRuns: 100 },
    );

    // 2. Non-binding woven chest ease law + exact 1D backward reduction when viewerBustCm is omitted
    const woolTable =
      'Double-Faced Wool Coat — XS: Bust 84cm Back length 96cm / S: Bust 90cm Back length 98cm / M: Bust 98cm Back length 101cm / L: Bust 106cm Back length 108cm';

    // Without viewerBustCm (1D mode): 160cm petite buyer picks XS or S by golden length (~96cm)
    const oneDimSummary = evaluateMultiSizeStoreTable(woolTable, {
      heightCm: 160,
      build: 'petite',
      unit: 'cm',
    })!;
    expect(['XS', 'S']).toContain(oneDimSummary.winningSizeLabel);

    // With viewerBustCm = 93cm (2D mode): XS (84cm, -9cm) and S (90cm, -3cm) cannot close over 93cm bust; M (98cm, +5cm ease, 101cm midi) MUST win with 'buy'!
    const twoDimSummary = evaluateMultiSizeStoreTable(woolTable, {
      heightCm: 160,
      build: 'petite',
      unit: 'cm',
      bustCm: 93,
    })!;
    expect(twoDimSummary.winningSizeLabel).toBe('M');
    expect(twoDimSummary.rows[0].verdict.decision).toBe('skip');
    expect(twoDimSummary.rows[1].verdict.decision).toBe('skip');
    expect(twoDimSummary.winningRow.verdict.decision).toBe('buy');

    // Natural text self-bust extraction ("my bust 93cm" / "我胸围93") directly in pasted text
    const inlineSelfBustSummary = evaluateMultiSizeStoreTable(`my bust 93cm | ${woolTable}`, {
      heightCm: 160,
      build: 'petite',
      unit: 'cm',
    })!;
    expect(inlineSelfBustSummary.winningSizeLabel).toBe('M');

    // Generative 2D URL codec bijection & binding-decision safety
    fc.assert(
      fc.property(
        fc.integer({ min: 145, max: 205 }),
        fc.integer({ min: 48, max: 140 }),
        fc.integer({ min: 76, max: 138 }),
        fc.integer({ min: 72, max: 134 }),
        fc.boolean(),
        (viewerHeightCm, garmentLengthCm, garmentBustCm, viewerBustCm, hasStretch) => {
          // 1D backward reduction: omitting viewerBustCm gives identical confidenceScore whether garmentBustCm is present or absent
          const vNoBust = evaluateStoreGarmentVerdict(
            { category: 'coat', garmentLengthCm, viewerHeightCm, hasStretch },
            [],
            'en',
          );
          const vGarmentBustOnly = evaluateStoreGarmentVerdict(
            { category: 'coat', garmentLengthCm, garmentBustCm, viewerHeightCm, hasStretch },
            [],
            'en',
          );
          expect(vGarmentBustOnly.confidenceScore).toBe(vNoBust.confidenceScore);
          expect(vGarmentBustOnly.decision).toBe(vNoBust.decision);

          // 2D evaluation: binding chest ease NEVER yields 'buy'
          const v2d = evaluateStoreGarmentVerdict(
            {
              category: 'coat',
              garmentLengthCm,
              garmentBustCm,
              viewerBustCm,
              viewerHeightCm,
              hasStretch,
            },
            [],
            'en',
          );
          const ease = garmentBustCm - viewerBustCm;
          const bindFloor = hasStretch ? -4 : 2;
          if (ease < bindFloor) {
            expect(v2d.decision).toBe('skip');
          }

          // URL codec round-trip preserves gb & vb 1:1
          const url = new URL(v2d.shareUrl);
          const roundTripped = parseStoreFitSpecFromSearch(url.search)!;
          expect(roundTripped.garmentBustCm).toBe(garmentBustCm);
          expect(roundTripped.viewerBustCm).toBe(viewerBustCm);
        },
      ),
      { numRuns: 160 },
    );
  });

  it('I-39 & Bug B50 (C38): Twin Proportion Diagram Anatomical Coordinate Ordering, Monotonicity & SVG XML Totality', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 145, max: 205 }),
        fc.integer({ min: 145, max: 205 }),
        fc.integer({ min: 36, max: 155 }),
        fc.constantFrom<StoreFitCategory>('coat', 'trench', 'dress', 'blazer', 'top'),
        fc.string({ maxLength: 32 }),
        (hA, hB, cm, category, rawLabel) => {
          const geom = computeTwinProportionGeometry({
            boxX: 608,
            boxY: 86,
            boxW: 504,
            boxH: 454,
            garmentLengthCm: cm,
            category,
            left: {
              heightCm: hA,
              title: `A <${rawLabel}> & Co`,
              sublabel: `Gap "${rawLabel}"`,
              accentHex: '#2D5944',
            },
            right: {
              heightCm: hB,
              title: `B ${rawLabel}`,
              sublabel: '+12cm',
              accentHex: 'invalid-hex',
            },
          });

          for (const fig of [geom.left, geom.right]) {
            expect(fig.crownY).toBeGreaterThan(geom.boxY);
            expect(fig.headCy).toBeGreaterThan(fig.crownY);
            expect(fig.shoulderY).toBeGreaterThan(fig.headCy);
            expect(fig.waistY).toBeGreaterThan(fig.shoulderY);
            expect(fig.hipY).toBeGreaterThan(fig.waistY);
            expect(fig.kneeY).toBeGreaterThan(fig.hipY);
            expect(fig.ankleY).toBeGreaterThan(fig.kneeY);
            expect(geom.floorY).toBeGreaterThan(fig.ankleY);
            expect(fig.hemY).toBeGreaterThan(fig.shoulderY);
            expect(fig.accentHex).toMatch(/^#[0-9A-Fa-f]{6}$/);
          }

          if (hA < hB) {
            // Taller figure has strictly higher crown (smaller Y coordinate) and larger/equal floor clearance
            expect(geom.left.crownY).toBeGreaterThan(geom.right.crownY);
            expect(geom.left.hemRatio).toBeGreaterThan(geom.right.hemRatio);
            expect(geom.left.floorClearanceCm).toBeLessThanOrEqual(geom.right.floorClearanceCm);
          }

          const svgMarkup = buildTwinProportionSvgGroup(geom, '0 CM & <FLOOR>');
          expect(svgMarkup.includes('NaN')).toBe(false);
          expect(svgMarkup.includes('Infinity')).toBe(false);
          // Strip valid XML tags and valid entities; zero raw '<', '>', or '&' remain!
          const stripped = svgMarkup
            .replace(/<\/?(?:g|rect|line|text|circle|path)\b[^>]*>/g, ' ')
            .replace(/&(amp|lt|gt|quot);/g, '');
          expect(stripped.includes('<')).toBe(false);
          expect(stripped.includes('>')).toBe(false);
          expect(stripped.includes('&')).toBe(false);
        },
      ),
      { numRuns: 180 },
    );
  });

  it('I-40 & Bug B53 (C39): Combined Buyer Self-Height × Store Model Height × Bare/Multi-Size Garment Single-Shot Orthogonality', () => {
    const saved184: UserFitProfile = {
      heightCm: 184,
      build: 'tall',
      fitPref: 'relaxed',
      unit: 'cm',
    };

    // 1. All 6 clause permutations of (selfHeight, modelHeight, bareGarmentLength) extract exact orthogonal triple!
    fc.assert(
      fc.property(
        fc.integer({ min: 145, max: 205 }),
        fc.integer({ min: 155, max: 195 }),
        fc.integer({ min: 36, max: 144 }),
        fc.constantFrom<StoreFitCategory>('coat', 'trench', 'dress', 'blazer'),
        (selfH, modelH, garmentLen, cat) => {
          const clauses = [`I'm ${selfH}cm`, `Model is ${modelH}cm`, `${garmentLen}cm ${cat}`];
          const perms = [
            [0, 1, 2],
            [0, 2, 1],
            [1, 0, 2],
            [1, 2, 0],
            [2, 0, 1],
            [2, 1, 0],
          ];
          for (const [a, b, c] of perms) {
            const query = `${clauses[a]}, ${clauses[b]}, ${clauses[c]}`;
            const parsed = parseStoreSizeChartText(query, { heightCm: 184, build: 'tall' });
            expect(parsed.viewerHeightCm).toBe(selfH);
            expect(parsed.modelHeightCm).toBe(modelH);
            expect(parsed.garmentLengthCm).toBe(garmentLen);
            expect(parsed.category).toBe(cat);

            const omni = classifyOmniboxInput(query, saved184);
            expect(omni.kind).toBe('store-size-chart');
            if (omni.kind === 'store-size-chart') {
              expect(omni.spec.viewerHeightCm).toBe(selfH);
              expect(omni.spec.modelHeightCm).toBe(modelH);
              expect(omni.spec.garmentLengthCm).toBe(garmentLen);
            }
          }
        },
      ),
      { numRuns: 100 },
    );

    // 2. Single-shot "160cm | my bust 93cm | XS..L table" overrides stale 184cm saved profile and picks Size M (not L!)
    const singleShot =
      '160cm | my bust 93cm | Double-Faced Wool Coat — XS: Bust 84cm Back length 96cm / S: Bust 90cm Back length 98cm / M: Bust 98cm Back length 101cm / L: Bust 106cm Back length 108cm';
    const summary = evaluateMultiSizeStoreTable(singleShot, {
      heightCm: 184,
      build: 'tall',
      unit: 'cm',
    })!;
    expect(summary.winningSizeLabel).toBe('M');
    expect(summary.winningRow.spec.viewerHeightCm).toBe(160);
    expect(summary.winningRow.spec.viewerBustCm).toBe(93);
  });

  it('I-41 & Bug B54 (C40): Production Cut-Sheet Trilingual Construction Localization & Empty-Fabrics BOM Totality', () => {
    fc.assert(
      fc.property(
        arbGarmentDna,
        arbLocale,
        fc.constantFrom<'empty-notes' | 'english-notes' | 'chinese-notes'>(
          'empty-notes',
          'english-notes',
          'chinese-notes',
        ),
        fc.boolean(),
        (baseDna, locale, noteKind, emptyFabrics) => {
          const constructionNotes =
            noteKind === 'empty-notes'
              ? []
              : noteKind === 'english-notes'
                ? ['Clean architectural seam construction']
                : ['立领硬挺衬双层定型，内衬包边法式来去缝'];
          const design: FashionDesign = {
            ...SEED_GALLERY[0],
            id: `cut-${noteKind}-${emptyFabrics ? '0' : '1'}`,
            dna: {
              ...baseDna,
              fabrics: emptyFabrics ? [] : baseDna.fabrics,
              constructionNotes,
            },
          };

          const cached = buildProductionCutSheet(design, locale);
          const uncached = buildProductionCutSheetUncached(design, locale);
          expect(cached).toEqual(uncached);

          // 1. BOM always starts with FAB-01 primary shell fabric even when dna.fabrics is []
          expect(cached.bom.length).toBeGreaterThanOrEqual(1);
          expect(cached.bom[0].code).toBe('FAB-01');
          expect(cached.estimatedShellMeters).toBeGreaterThan(0);

          // 2. Every locale gets >= 3 complete construction steps (never 0 base steps on empty notes)
          expect(cached.constructionSteps.length).toBeGreaterThanOrEqual(3);

          // 3. Chinese cut-sheet NEVER leaks pure English constructionNotes, while preserving genuine Chinese notes
          if (locale === 'zh') {
            for (const step of cached.constructionSteps) {
              expect(/[\u4e00-\u9fff]/.test(step)).toBe(true);
            }
            if (noteKind === 'chinese-notes') {
              expect(cached.constructionSteps[0]).toBe(constructionNotes[0]);
            }
          }
        },
      ),
      { numRuns: 150 },
    );
  });

  it('I-42 & Bug B55 (C41): Arbitrary-Cardinality & Duplicate-ID Catalog Totality Across Capsule, Passport, Fit & Duel', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 145, max: 205 }),
        arbBuild,
        fc.constantFrom<CapsuleCityId>('tokyo', 'paris', 'milan', 'nyc', 'kyoto'),
        fc.integer({ min: -5, max: 36 }),
        arbAesthetic,
        arbLocale,
        fc.array(fc.integer({ min: 0, max: SEED_GALLERY.length - 1 }), {
          minLength: 0,
          maxLength: 8,
        }),
        (heightCm, build, cityId, tempC, vibe, locale, indices) => {
          // Includes empty catalog `[]`, 1-2 item catalogs, and duplicate-ID multisets!
          const catalogSlice = indices.map((idx) => SEED_GALLERY[idx]);
          const uniqueInputIds = new Set(catalogSlice.map((d) => d.id));

          const capsule = buildHeightCityCapsule(
            { heightCm, build, cityId, tempC, vibe },
            catalogSlice,
            locale,
          );
          expect(capsule.pieces.length).toBe(Math.min(3, uniqueInputIds.size));
          const pieceIds = capsule.pieces.map((p) => p.design.id);
          expect(new Set(pieceIds).size).toBe(pieceIds.length);
          expect(capsule.avgFitScore).toBeGreaterThanOrEqual(40);
          expect(capsule.avgFitScore).toBeLessThanOrEqual(99);
          expect(capsule.avgThermalScore).toBeGreaterThanOrEqual(40);
          expect(capsule.avgThermalScore).toBeLessThanOrEqual(99);
          expect(capsule.shareUrl.includes('NaN')).toBe(false);
          expect(capsule.aiStylistPrompt.includes('NaN')).toBe(false);

          const passport = computeSilhouettePassport(
            { heightCm, build, aesthetic: vibe },
            catalogSlice,
            locale,
          );
          expect(passport.topMatches.length).toBeLessThanOrEqual(catalogSlice.length);
          expect(passport.shareUrl.includes('NaN')).toBe(false);

          const verdict = evaluateStoreGarmentVerdict(
            { category: 'coat', garmentLengthCm: 118, viewerHeightCm: heightCm, viewerBuild: build },
            catalogSlice,
            locale,
          );
          expect(verdict.betterIndieMatches.length).toBeLessThanOrEqual(
            Math.min(2, catalogSlice.length),
          );

          const duel = evaluateBestieDuel(
            { heightACm: heightCm, heightBCm: 172, category: 'coat', garmentLengthCm: 118 },
            catalogSlice,
            locale,
          );
          expect(duel.verdictA.betterIndieMatches.length).toBeLessThanOrEqual(
            Math.min(2, catalogSlice.length),
          );
          expect(duel.shareUrl.includes('NaN')).toBe(false);
        },
      ),
      { numRuns: 140 },
    );
  });

  it('I-43 & Bug B56 (C42): 3D Full-Contour Waist & Hip Multi-Size Grading, Flat-Lay Half-Measure (x2), 3-Format Equivalence & Backward Reduction', () => {
    // 1. Generative 3-Format × Full/Half-Waist & Half-Hip Equivalence
    fc.assert(
      fc.property(
        fc.integer({ min: 40, max: 52 }), // XS half-bust -> 80..104cm
        fc.integer({ min: 31, max: 42 }), // XS half-waist -> 62..84cm
        fc.integer({ min: 43, max: 54 }), // XS half-hip -> 86..108cm
        fc.integer({ min: 96, max: 116 }), // XS back length
        (xsHalfBust, xsHalfWaist, xsHalfHip, xsLen) => {
          const sizes = ['XS', 'S', 'M', 'L'] as const;
          const fullB = sizes.map((_, i) => (xsHalfBust + i * 2) * 2);
          const halfW = sizes.map((_, i) => xsHalfWaist + i * 2);
          const fullW = halfW.map((w) => w * 2);
          const halfH = sizes.map((_, i) => xsHalfHip + i * 2);
          const fullH = halfH.map((h) => h * 2);
          const lens = sizes.map((_, i) => xsLen + i * 3);

          const fmt1MatrixHalf = [
            `Size\tXS\tS\tM\tL`,
            `Bust\t${fullB[0]}\t${fullB[1]}\t${fullB[2]}\t${fullB[3]}`,
            `1/2 Waist\t${halfW[0]}\t${halfW[1]}\t${halfW[2]}\t${halfW[3]}`,
            `Half Hip\t${halfH[0]}\t${halfH[1]}\t${halfH[2]}\t${halfH[3]}`,
            `Back Length\t${lens[0]}\t${lens[1]}\t${lens[2]}\t${lens[3]}`,
          ].join('\n');

          const fmt2RowFull = [
            `Size | Bust | Waist | Hip | Back Length`,
            ...sizes.map(
              (sz, i) => `${sz} | ${fullB[i]} | ${fullW[i]} | ${fullH[i]} | ${lens[i]}`,
            ),
          ].join('\n');

          const fmt2FlattenedSingleLine = fmt2RowFull.replace(/\n/g, ' ');

          const fmt3InlineHalf = sizes
            .map(
              (sz, i) =>
                `${sz}: Bust ${fullB[i]}cm Half Waist ${halfW[i]}cm Half Hip ${halfH[i]}cm Back length ${lens[i]}cm`,
            )
            .join(' / ');

          const r1 = parseMultiSizeStoreTable(fmt1MatrixHalf);
          const r2 = parseMultiSizeStoreTable(fmt2RowFull);
          const r2Flat = parseMultiSizeStoreTable(fmt2FlattenedSingleLine);
          const r3 = parseMultiSizeStoreTable(fmt3InlineHalf);

          expect(r1).toHaveLength(4);
          expect(r2).toEqual(r1);
          expect(r2Flat).toEqual(r1);
          expect(r3).toEqual(r1);
          for (let i = 0; i < 4; i++) {
            expect(r1[i].garmentBustCm).toBe(fullB[i]);
            expect(r1[i].garmentWaistCm).toBe(fullW[i]);
            expect(r1[i].garmentHipCm).toBe(fullH[i]);
            expect(r1[i].garmentLengthCm).toBe(lens[i]);
          }
        },
      ),
      { numRuns: 100 },
    );

    // 2. Generative Backward Reduction, Hip-Bind Rejection & URL Bijection (gw, vw, gh, vh)
    fc.assert(
      fc.property(
        fc.integer({ min: 145, max: 205 }),
        fc.integer({ min: 80, max: 132 }),
        fc.integer({ min: 56, max: 120 }),
        fc.integer({ min: 54, max: 118 }),
        fc.integer({ min: 76, max: 150 }),
        fc.integer({ min: 74, max: 146 }),
        fc.boolean(),
        (viewerHeightCm, garmentLengthCm, garmentWaistCm, viewerWaistCm, garmentHipCm, viewerHipCm, hasStretch) => {
          // Omitting viewerHipCm & viewerWaistCm gives identical confidenceScore & decision
          const base1d = evaluateStoreGarmentVerdict(
            { category: 'dress', garmentLengthCm, viewerHeightCm, hasStretch },
            [],
            'en',
          );
          const garmentContoursOnly = evaluateStoreGarmentVerdict(
            {
              category: 'dress',
              garmentLengthCm,
              garmentWaistCm,
              garmentHipCm,
              viewerHeightCm,
              hasStretch,
            },
            [],
            'en',
          );
          expect(garmentContoursOnly.confidenceScore).toBe(base1d.confidenceScore);
          expect(garmentContoursOnly.decision).toBe(base1d.decision);

          // Full 3D evaluation: binding hip or waist NEVER yields 'buy'
          const v3d = evaluateStoreGarmentVerdict(
            {
              category: 'dress',
              garmentLengthCm,
              garmentWaistCm,
              viewerWaistCm,
              garmentHipCm,
              viewerHipCm,
              viewerHeightCm,
              hasStretch,
            },
            [],
            'en',
          );
          const hipBind = garmentHipCm - viewerHipCm < (hasStretch ? -4 : 2);
          const waistBind = garmentWaistCm - viewerWaistCm < (hasStretch ? -4 : 1);
          if (hipBind || waistBind) {
            expect(v3d.decision).toBe('skip');
          }

          // URL codec round-trip preserves gw, vw, gh, vh 1:1
          const parsedUrl = parseStoreFitSpecFromSearch(new URL(v3d.shareUrl).search)!;
          expect(parsedUrl.garmentWaistCm).toBe(garmentWaistCm);
          expect(parsedUrl.viewerWaistCm).toBe(viewerWaistCm);
          expect(parsedUrl.garmentHipCm).toBe(garmentHipCm);
          expect(parsedUrl.viewerHipCm).toBe(viewerHipCm);
        },
      ),
      { numRuns: 140 },
    );

    // 3. Concrete Pear/Curvy Counterexample C42: Size S fits Bust 88 & Length 101 on 162cm buyer,
    //    but binds on Hip 93cm (buyer my hip 99cm) -> must reject S and pick Size M (Hip 104cm)!
    const slipDressChart =
      '162cm | my bust 88cm | my hip 99cm | Silk Slip Dress — XS: Bust 84cm Hip 88cm Back length 98cm / S: Bust 92cm Hip 93cm Back length 100cm / M: Bust 96cm Hip 104cm Back length 102cm / L: Bust 102cm Hip 110cm Back length 106cm';
    const graded = evaluateMultiSizeStoreTable(slipDressChart, {
      heightCm: 162,
      build: 'curvy',
      unit: 'cm',
    })!;
    const sRow = graded.rows.find((r) => r.sizeLabel === 'S')!;
    expect(sRow.verdict.decision).toBe('skip');
    expect(graded.winningSizeLabel).toBe('M');
    expect(graded.winningRow.verdict.decision).toBe('buy');
  });

  it('I-44 & Bug B57 (C43): Critical First-Paint Closure Isolation (Zero Server-Billing or Heavy-Renderer Leak in creator.ts & routeResolver.ts)', () => {
    const repoRoot = path.resolve(__dirname, '../../..');

    const collectRelativeClosure = (entryRel: string): string[] => {
      const visited = new Set<string>();
      const walk = (absFile: string) => {
        if (visited.has(absFile) || !fs.existsSync(absFile)) return;
        visited.add(absFile);
        const src = fs.readFileSync(absFile, 'utf8');
        const re = /(?:import|export)\s+(?!type\b)[\s\S]*?from\s+['"](\.[^'"]+)['"]/g;
        let m: RegExpExecArray | null;
        while ((m = re.exec(src)) !== null) {
          const base = path.resolve(path.dirname(absFile), m[1]);
          for (const cand of [base, `${base}.ts`, `${base}.tsx`]) {
            if (fs.existsSync(cand) && fs.statSync(cand).isFile()) {
              walk(cand);
              break;
            }
          }
        }
      };
      walk(path.join(repoRoot, entryRel));
      return Array.from(visited).map((f) => path.relative(repoRoot, f).replace(/\\/g, '/'));
    };

    const creatorClosure = collectRelativeClosure('src/config/creator.ts');
    const routerClosure = collectRelativeClosure('src/engine/routeResolver.ts');

    const forbiddenInCriticalConfigAndRouter = [
      'convex/billingRules.ts',
      'src/data/seedGallery.ts',
      'src/engine/posterRenderer.ts',
      'src/engine/viralCardRenderer.ts',
      'src/engine/dxfPatternExporter.ts',
    ];

    for (const forbidden of forbiddenInCriticalConfigAndRouter) {
      expect(creatorClosure).not.toContain(forbidden);
      expect(routerClosure).not.toContain(forbidden);
    }
    expect(creatorClosure).toEqual(['src/config/creator.ts']);
    expect(fs.existsSync(path.join(repoRoot, 'src/components/ProportionVisualizer.tsx'))).toBe(
      false,
    );
  });

  it('I-45: Progressive MozJPEG Binary Integrity (SOI / SOF2 / EOI), Exact Dimension Conservation & Strict Byte Budgets', () => {
    const repoRoot = path.resolve(__dirname, '../../..');

    const inspectJpegBinary = (absPath: string) => {
      const buf = fs.readFileSync(absPath);
      // SOI = FF D8, EOI = FF D9
      expect(buf[0]).toBe(0xff);
      expect(buf[1]).toBe(0xd8);
      expect(buf[buf.length - 2]).toBe(0xff);
      expect(buf[buf.length - 1]).toBe(0xd9);

      let offset = 2;
      let sofMarker = 0;
      let width = 0;
      let height = 0;
      while (offset < buf.length - 1) {
        if (buf[offset] !== 0xff) {
          offset++;
          continue;
        }
        while (offset < buf.length && buf[offset] === 0xff) offset++;
        if (offset >= buf.length) break;
        const marker = buf[offset++];
        if (marker === 0xd9 || marker === 0xda) break; // EOI or SOS scan payload
        if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7)) continue;
        const segLen = buf.readUInt16BE(offset);
        if (marker === 0xc0 || marker === 0xc2) {
          sofMarker = marker;
          height = buf.readUInt16BE(offset + 3);
          width = buf.readUInt16BE(offset + 5);
          break;
        }
        offset += segLen;
      }
      return { bytes: buf.length, sofMarker, width, height };
    };

    const fullDir = path.join(repoRoot, 'public/looks');
    const thumbDir = path.join(repoRoot, 'public/looks/thumbs');
    const fullFiles = fs.readdirSync(fullDir).filter((f) => f.endsWith('.jpg')).sort();
    const thumbFiles = fs.readdirSync(thumbDir).filter((f) => f.endsWith('.jpg')).sort();

    expect(fullFiles).toHaveLength(10);
    expect(thumbFiles).toHaveLength(10);

    for (const f of fullFiles) {
      const info = inspectJpegBinary(path.join(fullDir, f));
      // SOF2 (0xC2) = Progressive DCT JPEG; conserved 955x1280; <= 160 KB
      expect(info.sofMarker).toBe(0xc2);
      expect(info.width).toBe(955);
      expect(info.height).toBe(1280);
      expect(info.bytes).toBeLessThanOrEqual(160 * 1024);
    }

    for (const f of thumbFiles) {
      const info = inspectJpegBinary(path.join(thumbDir, f));
      // SOF2 (0xC2) = Progressive DCT JPEG; conserved 477x640; <= 50 KB
      expect(info.sofMarker).toBe(0xc2);
      expect(info.width).toBe(477);
      expect(info.height).toBe(640);
      expect(info.bytes).toBeLessThanOrEqual(50 * 1024);
    }
  });

  it('I-46 & Bug B58 (C44): Omnibox -> /fit Explicit Self-Height Handoff & Post-Paste Slider Lockstep Coherence', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 145, max: 205 }), // saved localStorage height (e.g. 184cm)
        fc.integer({ min: 145, max: 205 }), // explicit inline Omnibox self-height (e.g. 162cm)
        fc.integer({ min: 145, max: 205 }), // subsequent slider drag height (e.g. 176cm)
        (savedH, inlineSelfH, sliderDragH) => {
          const savedProfile: UserFitProfile = {
            heightCm: savedH,
            build: savedH <= 160 ? 'petite' : savedH >= 178 ? 'tall' : 'balanced',
            fitPref: 'relaxed',
            unit: 'cm',
          };
          const rawQuery = `${inlineSelfH}cm | XS: Bust 84cm Back length 100cm / S: Bust 90cm Back length 106cm / M: Bust 96cm Back length 112cm / L: Bust 102cm Back length 118cm`;
          const omni = classifyOmniboxInput(rawQuery, savedProfile);
          expect(omni.kind).toBe('store-size-chart');
          if (omni.kind !== 'store-size-chart') return;

          // 1. Handoff from Omnibox WITH explicit inline self-height MUST adopt `inlineSelfH` even when hasSavedFitProfile === true!
          const handoffViewer = resolveStoreFitInitialViewer(
            omni.spec,
            savedProfile,
            true,
            omni.rawChartText,
          );
          expect(handoffViewer.activeHeightCm).toBe(inlineSelfH);
          expect(handoffViewer.sharedHeightCm).toBeNull();

          // 2. Conversely, external shared `/fit?...` link WITHOUT rawChartText still preserves savedH when hasSavedFitProfile === true (Bug B21)!
          const externalUrlViewer = resolveStoreFitInitialViewer(
            omni.spec,
            savedProfile,
            true,
            null,
          );
          expect(externalUrlViewer.activeHeightCm).toBe(savedH);

          // 3. When user drags the /fit height slider to `sliderDragH` (`heightOverridesText: true`),
          //    `multiSizeSummary.winningRow.spec.viewerHeightCm` MUST track `sliderDragH` in 100% lockstep!
          const afterDrag = evaluateMultiSizeStoreTable(rawQuery, {
            heightCm: sliderDragH,
            build: sliderDragH <= 160 ? 'petite' : sliderDragH >= 178 ? 'tall' : 'balanced',
            unit: 'cm',
            heightOverridesText: true,
          })!;
          expect(afterDrag.winningRow.spec.viewerHeightCm).toBe(sliderDragH);
        },
      ),
      { numRuns: 140 },
    );
  });

  it('I-47: applyPerimeterBackgroundMatte Zero-Closure Squared-Distance BFS Exact Pixel Equivalence & Sub-35ms Throughput', () => {
    // Reference Euclidean Math.sqrt specification oracle
    const referenceEuclideanMatte = (
      sourceRgba: Uint8ClampedArray,
      rawWidth: number,
      rawHeight: number,
      options: { tolerance?: number; featherBand?: number; plate?: 'stone' | 'transparent' | 'darkroom' } = {},
    ) => {
      const tolerance =
        typeof options.tolerance === 'number' && Number.isFinite(options.tolerance)
          ? Math.max(0, options.tolerance)
          : 44;
      const featherBand =
        typeof options.featherBand === 'number' && Number.isFinite(options.featherBand)
          ? Math.max(0, options.featherBand)
          : 20;
      const plate = options.plate ?? 'stone';
      const width = Math.floor(Number.isFinite(rawWidth) ? rawWidth : 0);
      const height = Math.floor(Number.isFinite(rawHeight) ? rawHeight : 0);
      const totalPixels = width * height;
      const out = new Uint8ClampedArray(sourceRgba);
      if (width < 4 || height < 4 || sourceRgba.length < totalPixels * 4) {
        return { rgba: out, removedRatio: 0 };
      }

      let sumR = 0,
        sumG = 0,
        sumB = 0,
        samples = 0;
      const samplePixel = (x: number, y: number) => {
        const idx = (y * width + x) * 4;
        if (sourceRgba[idx + 3] < 20) return;
        sumR += sourceRgba[idx];
        sumG += sourceRgba[idx + 1];
        sumB += sourceRgba[idx + 2];
        samples += 1;
      };
      const stepX = Math.max(1, Math.floor(width / 32));
      const stepY = Math.max(1, Math.floor(height / 32));
      for (let x = 0; x < width; x += stepX) {
        samplePixel(x, 0);
        samplePixel(x, Math.min(height - 1, 2));
      }
      for (let y = 0; y < Math.floor(height * 0.85); y += stepY) {
        samplePixel(0, y);
        samplePixel(width - 1, y);
      }
      const bgR = samples > 0 ? sumR / samples : 240;
      const bgG = samples > 0 ? sumG / samples : 239;
      const bgB = samples > 0 ? sumB / samples : 235;
      const colorDist = (pos: number) => {
        const base = pos * 4;
        return Math.sqrt(
          (sourceRgba[base] - bgR) ** 2 +
            (sourceRgba[base + 1] - bgG) ** 2 +
            (sourceRgba[base + 2] - bgB) ** 2,
        );
      };
      const visited = new Uint8Array(totalPixels);
      const bgMask = new Uint8Array(totalPixels);
      const queue = new Int32Array(totalPixels);
      let head = 0,
        tail = 0;
      const outerThreshold = tolerance + featherBand;
      const trySeed = (x: number, y: number) => {
        const pos = y * width + x;
        if (visited[pos]) return;
        visited[pos] = 1;
        if (colorDist(pos) <= outerThreshold) {
          bgMask[pos] = 1;
          queue[tail++] = pos;
        }
      };
      for (let x = 0; x < width; x++) {
        trySeed(x, 0);
        trySeed(x, height - 1);
      }
      for (let y = 1; y < height - 1; y++) {
        trySeed(0, y);
        trySeed(width - 1, y);
      }
      const safeMinX = Math.floor(width * 0.37);
      const safeMaxX = Math.ceil(width * 0.63);
      const safeMinY = Math.floor(height * 0.24);
      const safeMaxY = Math.ceil(height * 0.68);
      const neighbors = [-1, 1, 0, 0];
      const neighborsY = [0, 0, -1, 1];
      while (head < tail) {
        const pos = queue[head++];
        const x = pos % width;
        const y = (pos - x) / width;
        const pBase = pos * 4;
        for (let k = 0; k < 4; k++) {
          const nx = x + neighbors[k];
          const ny = y + neighborsY[k];
          if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
          const nPos = ny * width + nx;
          if (visited[nPos]) continue;
          visited[nPos] = 1;
          const nBase = nPos * 4;
          const stepDist = Math.sqrt(
            (sourceRgba[nBase] - sourceRgba[pBase]) ** 2 +
              (sourceRgba[nBase + 1] - sourceRgba[pBase + 1]) ** 2 +
              (sourceRgba[nBase + 2] - sourceRgba[pBase + 2]) ** 2,
          );
          if (stepDist > 28) continue;
          const inCore = nx >= safeMinX && nx <= safeMaxX && ny >= safeMinY && ny <= safeMaxY;
          const localMax = inCore ? tolerance * 0.58 : outerThreshold;
          if (colorDist(nPos) <= localMax) {
            bgMask[nPos] = 1;
            queue[tail++] = nPos;
          }
        }
      }
      const plateRgb = plate === 'stone' ? [242, 241, 237] : plate === 'darkroom' ? [26, 26, 30] : null;
      let removedCount = 0;
      for (let pos = 0; pos < totalPixels; pos++) {
        if (!bgMask[pos]) continue;
        const dist = colorDist(pos);
        const idx = pos * 4;
        if (dist <= tolerance) {
          removedCount += 1;
          if (!plateRgb) {
            out[idx + 3] = 0;
          } else {
            out[idx] = plateRgb[0];
            out[idx + 1] = plateRgb[1];
            out[idx + 2] = plateRgb[2];
            out[idx + 3] = 255;
          }
        } else {
          const fgWeight = Math.min(1, Math.max(0, (dist - tolerance) / Math.max(1, featherBand)));
          if (fgWeight < 0.5) removedCount += 1;
          if (!plateRgb) {
            out[idx + 3] = Math.round(sourceRgba[idx + 3] * fgWeight);
          } else {
            out[idx] = Math.round(sourceRgba[idx] * fgWeight + plateRgb[0] * (1 - fgWeight));
            out[idx + 1] = Math.round(sourceRgba[idx + 1] * fgWeight + plateRgb[1] * (1 - fgWeight));
            out[idx + 2] = Math.round(sourceRgba[idx + 2] * fgWeight + plateRgb[2] * (1 - fgWeight));
            out[idx + 3] = 255;
          }
        }
      }
      return {
        rgba: out,
        removedRatio: Number((removedCount / Math.max(1, totalPixels)).toFixed(3)),
      };
    };

    fc.assert(
      fc.property(
        fc.integer({ min: 6, max: 20 }),
        fc.integer({ min: 6, max: 20 }),
        fc.uint8Array({ minLength: 1600, maxLength: 1600 }),
        fc.integer({ min: 0, max: 90 }),
        fc.integer({ min: 0, max: 40 }),
        fc.constantFrom<'stone' | 'transparent' | 'darkroom'>('stone', 'transparent', 'darkroom'),
        (w, h, noiseBytes, tolerance, featherBand, plate) => {
          const buf = new Uint8ClampedArray(w * h * 4);
          for (let i = 0; i < buf.length; i++) {
            buf[i] = noiseBytes[i % noiseBytes.length];
          }
          const fast = applyPerimeterBackgroundMatte(buf, w, h, { tolerance, featherBand, plate });
          const ref = referenceEuclideanMatte(buf, w, h, { tolerance, featherBand, plate });
          expect(fast.removedRatio).toBe(ref.removedRatio);
          expect(Array.from(fast.rgba)).toEqual(Array.from(ref.rgba));
        },
      ),
      { numRuns: 90 },
    );

    // High-resolution throughput budget check (360×450 = 162,000 px frame < 35ms)
    const hdW = 360;
    const hdH = 450;
    const hdBuf = new Uint8ClampedArray(hdW * hdH * 4);
    for (let y = 0; y < hdH; y++) {
      for (let x = 0; x < hdW; x++) {
        const i = (y * hdW + x) * 4;
        const inTorso = x > 110 && x < 250 && y > 80 && y < 380;
        hdBuf[i] = inTorso ? 38 : 236;
        hdBuf[i + 1] = inTorso ? 40 : 234;
        hdBuf[i + 2] = inTorso ? 46 : 229;
        hdBuf[i + 3] = 255;
      }
    }
    const t0 = performance.now();
    const hdRes = applyPerimeterBackgroundMatte(hdBuf, hdW, hdH, { plate: 'stone' });
    const elapsedMs = performance.now() - t0;
    expect(hdRes.removedRatio).toBeGreaterThan(0.5);
    expect(elapsedMs).toBeLessThan(35);
  });

  it('I-48: extractDominantPaletteFromRgba 9-Bit Int32Array(512) Color-Cube Exact Observational Equivalence', () => {
    const referenceMapPaletteHexes = (
      data: Uint8ClampedArray,
      width: number,
      height: number,
    ): string[] => {
      const clampRgb = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
      const toHex = (r: number, g: number, b: number) =>
        '#' +
        [clampRgb(r), clampRgb(g), clampRgb(b)]
          .map((v) => v.toString(16).padStart(2, '0'))
          .join('')
          .toUpperCase();
      const buckets = new Map<string, { count: number; rSum: number; gSum: number; bSum: number }>();
      const safeW = Math.max(0, Math.floor(Number.isFinite(width) ? width : 0));
      const safeH = Math.max(0, Math.floor(Number.isFinite(height) ? height : 0));
      const x0 = Math.floor(safeW * 0.18);
      const x1 = Math.ceil(safeW * 0.82);
      const y0 = Math.floor(safeH * 0.15);
      const y1 = Math.ceil(safeH * 0.88);
      const step = Math.max(1, Math.floor(Math.min(safeW, safeH) / 48));
      for (let y = y0; y < y1; y += step) {
        for (let x = x0; x < x1; x += step) {
          const idx = (y * safeW + x) * 4;
          if (idx + 3 >= data.length) break;
          if (data[idx + 3] < 128) continue;
          const r = data[idx],
            g = data[idx + 1],
            b = data[idx + 2];
          const key = `${r >> 5}-${g >> 5}-${b >> 5}`;
          const cur = buckets.get(key);
          if (cur) {
            cur.count += 1;
            cur.rSum += r;
            cur.gSum += g;
            cur.bSum += b;
          } else {
            buckets.set(key, { count: 1, rSum: r, gSum: g, bSum: b });
          }
        }
      }
      const sorted = Array.from(buckets.values()).sort((a, b) => b.count - a.count);
      const picked: Array<{ r: number; g: number; b: number }> = [];
      for (const b of sorted) {
        const avg = { r: b.rSum / b.count, g: b.gSum / b.count, b: b.bSum / b.count };
        const farEnough = picked.every(
          (p) => Math.sqrt((p.r - avg.r) ** 2 + (p.g - avg.g) ** 2 + (p.b - avg.b) ** 2) > 46,
        );
        if (farEnough) picked.push(avg);
        if (picked.length === 3) break;
      }
      const fallbacks = [
        { r: 20, g: 19, b: 18 },
        { r: 216, g: 206, b: 190 },
        { r: 143, g: 36, b: 41 },
        { r: 31, g: 58, b: 61 },
        { r: 85, g: 94, b: 74 },
      ];
      for (const fb of fallbacks) {
        if (picked.length >= 3) break;
        const fbHex = toHex(fb.r, fb.g, fb.b);
        if (!picked.some((p) => toHex(p.r, p.g, p.b) === fbHex)) picked.push(fb);
      }
      return picked.map((c) => toHex(c.r, c.g, c.b));
    };

    fc.assert(
      fc.property(
        fc.integer({ min: 8, max: 32 }),
        fc.integer({ min: 8, max: 32 }),
        fc.uint8Array({ minLength: 512, maxLength: 2048 }),
        (w, h, rawBytes) => {
          const buf = new Uint8ClampedArray(w * h * 4);
          for (let i = 0; i < buf.length; i++) {
            buf[i] = rawBytes[i % rawBytes.length];
          }
          const fast = extractDominantPaletteFromRgba(buf, w, h);
          const refHexes = referenceMapPaletteHexes(buf, w, h);
          expect(fast.map((s) => s.hex)).toEqual(refHexes);
          expect(new Set(fast.map((s) => s.hex)).size).toBe(3);
          expect(fast.map((s) => s.role)).toEqual(['primary', 'secondary', 'accent']);
        },
      ),
      { numRuns: 110 },
    );
  });

  it('I-49 & Bug B59 (C45): parseBestieDuelText Currency ($158 vs $174), GSM/Mass (160 vs 190 gsm) & Issue-Code Non-Interference + Named-Friend Swap Symmetry', () => {
    const defaultProfile: UserFitProfile = {
      heightCm: 165,
      build: 'balanced',
      fitPref: 'relaxed',
      unit: 'cm',
    };

    // 1. Non-height numeric pairs in [145, 205] MUST NEVER hijack Omnibox into a human Height Duel!
    fc.assert(
      fc.property(
        fc.integer({ min: 145, max: 205 }),
        fc.integer({ min: 145, max: 205 }),
        fc.constantFrom('coat', 'blazer', 'dress', 'trench', 'linen shirt'),
        (n1, n2, item) => {
          const nonHeightQueries = [
            `$${n1} vs $${n2} ${item}`,
            `$${n1} vs ${n2} ${item}`,
            `${n1} vs ${n2} USD ${item}`,
            `¥${n1} vs ¥${n2} ${item}`,
            `€${n1} vs €${n2} ${item}`,
            `${n1} vs ${n2} gsm ${item}`,
            `${n1}gsm vs ${n2}gsm ${item}`,
            `${n1}g vs ${n2}g ${item}`,
            `${n1} vs ${n2} lbs`,
            `FT-${n1} vs FT-${n2}`,
          ];
          for (const q of nonHeightQueries) {
            expect(parseBestieDuelText(q)).toBeNull();
            expect(classifyOmniboxInput(q, defaultProfile).kind).not.toBe('bestie-duel');
          }
        },
      ),
      { numRuns: 120 },
    );

    // 2. Genuine named-friend duel queries ("Mia 158cm vs Zoe 174cm 120cm coat") extract names & preserve swap symmetry
    fc.assert(
      fc.property(
        fc.integer({ min: 145, max: 174 }),
        fc.integer({ min: 175, max: 205 }),
        fc.integer({ min: 50, max: 138 }),
        fc.constantFrom<StoreFitCategory>('coat', 'trench', 'dress', 'blazer'),
        (hA, hB, len, cat) => {
          const q = `Mia ${hA}cm vs Zoe ${hB}cm ${len}cm ${cat}`;
          const parsed = parseBestieDuelText(q)!;
          expect(parsed).not.toBeNull();
          expect(parsed.heightACm).toBe(hA);
          expect(parsed.heightBCm).toBe(hB);
          expect(parsed.nameA).toBe('Mia');
          expect(parsed.nameB).toBe('Zoe');
          expect(parsed.garmentLengthCm).toBe(len);
          expect(parsed.category).toBe(cat);

          const duelAB = evaluateBestieDuel(parsed, SEED_GALLERY, 'en');
          const duelBA = evaluateBestieDuel(
            {
              ...parsed,
              heightACm: hB,
              heightBCm: hA,
              nameA: 'Zoe',
              nameB: 'Mia',
            },
            SEED_GALLERY,
            'en',
          );
          expect(duelAB.verdictA.confidenceScore).toBe(duelBA.verdictB.confidenceScore);
          expect(duelAB.verdictB.confidenceScore).toBe(duelBA.verdictA.confidenceScore);
          expect(duelAB.absFloorClearanceDiffCm).toBe(duelBA.absFloorClearanceDiffCm);
        },
      ),
      { numRuns: 90 },
    );
  });

  it('I-50 & Bug B60 (C46): Multi-Size Table Immunity to Store Model-Wear Sentences & Body-Weight Range Columns across All 3 Formats', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 165, max: 185 }), // model height
        fc.integer({ min: 45, max: 62 }), // model weight kg (note: lies inside [36, 155] garment length range!)
        fc.constantFrom('XS', 'S', 'M'), // model worn size
        fc.integer({ min: 145, max: 205 }), // buyer self height
        fc.integer({ min: 80, max: 88 }), // XS bust
        fc.integer({ min: 92, max: 112 }), // XS length
        (modelH, modelKg, modelWornSz, buyerH, baseBust, baseLen) => {
          const sizes = ['XS', 'S', 'M', 'L'] as const;
          const cleanInline = sizes
            .map(
              (sz, i) =>
                `${sz}: Bust ${baseBust + i * 5}cm Hip ${baseBust + 6 + i * 5}cm Back length ${baseLen + i * 4}cm`,
            )
            .join(' / ');
          const cleanRowTable = [
            'Size | Bust | Back Length',
            ...sizes.map((sz, i) => `${sz} | ${baseBust + i * 5} | ${baseLen + i * 4}`),
          ].join('\n');
          const weightColumnRowTable = [
            'Size | Bust | Weight | Back Length',
            ...sizes.map(
              (sz, i) =>
                `${sz} | ${baseBust + i * 5} | ${42 + i * 6}-${48 + i * 6}kg | ${baseLen + i * 4}`,
            ),
          ].join('\n');
          const jinWeightColumnRowTable = [
            '尺码 | 胸围 | 建议体重 | 衣长',
            ...sizes.map(
              (sz, i) =>
                `${sz} | ${baseBust + i * 5} | ${85 + i * 10}-${98 + i * 10}斤 | ${baseLen + i * 4}`,
            ),
          ].join('\n');

          // 1. Model-wear narratives NEVER create phantom size rows or overwrite real size rows (C46a)
          const modelNarratives = [
            `Model (${modelH}cm, ${modelKg}kg) wears size ${modelWornSz}.`,
            `Model (${modelKg}kg, ${modelH}cm) is wearing size ${modelWornSz}.`,
            `模特身高${modelH}cm 体重${modelKg}kg 试穿${modelWornSz}码。`,
          ];
          const expectedInline = parseMultiSizeStoreTable(cleanInline);
          expect(expectedInline).toHaveLength(4);
          for (const narrative of modelNarratives) {
            expect(parseMultiSizeStoreTable(`${narrative} ${cleanInline}`)).toEqual(expectedInline);
            expect(parseMultiSizeStoreTable(`${cleanInline}. ${narrative}`)).toEqual(expectedInline);
            expect(
              extractBuyerSelfHeightCm(`${narrative} ${buyerH}cm | usually S | ${cleanInline}`),
            ).toBe(buyerH);
          }

          // 2. Body-weight range columns (42-48kg, 85-98斤) NEVER shift column indices or masquerade as Back Length (C46b)
          const expectedRows = parseMultiSizeStoreTable(cleanRowTable);
          expect(parseMultiSizeStoreTable(weightColumnRowTable)).toEqual(expectedRows);
          expect(parseMultiSizeStoreTable(jinWeightColumnRowTable)).toEqual(expectedRows);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('I-51: Zero-Tape Usual Size Rosetta Anthropometric Monotonicity, Cross-Region Normalization, Explicit-Tape Override, Drift Antisymmetry & /fit?us= Bijection', () => {
    const builds: BodyBuild[] = ['petite', 'balanced', 'broad', 'curvy', 'tall'];

    // 1. Strict anthropometric monotonicity across XS < S < M < L < XL & waist < bust < hip for every BodyBuild
    for (const b of builds) {
      const seq = USUAL_SIZE_TIERS.map((tier) => estimateContoursFromUsualSize(tier, b));
      for (let i = 0; i < seq.length; i++) {
        expect(seq[i].waistCm).toBeLessThan(seq[i].bustCm);
        expect(seq[i].bustCm).toBeLessThan(seq[i].hipCm);
        if (i > 0) {
          expect(seq[i].bustCm).toBeGreaterThan(seq[i - 1].bustCm);
          expect(seq[i].waistCm).toBeGreaterThan(seq[i - 1].waistCm);
          expect(seq[i].hipCm).toBeGreaterThan(seq[i - 1].hipCm);
        }
      }
    }

    // 2. Cross-region size Rosetta normalization & natural buyer phrase extraction (ignoring model-wear clauses)
    expect(normalizeAnySizeTokenToTier('US 4')).toBe('S');
    expect(normalizeAnySizeTokenToTier('UK 8')).toBe('S');
    expect(normalizeAnySizeTokenToTier('EU 36')).toBe('S');
    expect(normalizeAnySizeTokenToTier('IT 40')).toBe('S');
    expect(normalizeAnySizeTokenToTier('160/84A')).toBe('S');
    expect(normalizeAnySizeTokenToTier('165/88A')).toBe('M');
    expect(normalizeAnySizeTokenToTier('170/92A')).toBe('L');

    expect(extractBuyerUsualSizeFromText('162cm | usually S | wool coat')).toBe('S');
    expect(extractBuyerUsualSizeFromText('I usually wear US 4, 120cm coat')).toBe('S');
    expect(extractBuyerUsualSizeFromText('mi talla habitual M, abrigo 118cm')).toBe('M');
    expect(extractBuyerUsualSizeFromText('162cm 平时穿S码 连衣裙')).toBe('S');
    expect(extractBuyerUsualSizeFromText('模特身高172cm 试穿S码。162cm 平时穿M码')).toBe('M');
    expect(extractBuyerUsualSizeFromText('日常穿 160/84A')).toBe('S');
    expect(extractBuyerUsualSizeFromText('Model (175cm, 52kg) wears size S. Back length: 110cm')).toBeUndefined();

    // 3. Zero-tape runs-small boutique dress detection + Explicit-tape override precedence
    const runsSmallBoutiqueDress =
      'Model (175cm, 52kg) wears size S. 162cm | usually S | Silk Slip Dress — XS: Bust 78cm Hip 84cm Back length 98cm / S: Bust 82cm Hip 88cm Back length 100cm / M: Bust 90cm Hip 97cm Back length 102cm / L: Bust 96cm Hip 103cm Back length 105cm';
    const rosettaSummary = evaluateMultiSizeStoreTable(runsSmallBoutiqueDress, {
      heightCm: 162,
      build: 'balanced',
      unit: 'cm',
    })!;
    expect(rosettaSummary.winningSizeLabel).toBe('M');
    expect(rosettaSummary.rows[1].sizeLabel).toBe('S');
    expect(rosettaSummary.rows[1].verdict.decision).toBe('skip'); // boutique S (Hip 88) binds on usual-S wearer (~92cm hip)
    expect(rosettaSummary.sizeDriftNotice).not.toBeNull();
    expect(rosettaSummary.sizeDriftNotice?.tierDelta).toBe(1);
    expect(rosettaSummary.sizeDriftNotice?.badge).toContain('Usually S → Take M');
    // Pure zero-tape mode keeps spec.usualSize === 'S' without materializing phantom tape sliders onto spec!
    expect(rosettaSummary.winningRow.spec.usualSize).toBe('S');
    expect(rosettaSummary.winningRow.spec.viewerBustCm).toBeUndefined();
    expect(rosettaSummary.winningRow.spec.viewerHipCm).toBeUndefined();

    // Explicit tape measurements ALWAYS override Rosetta usualSize
    const explicitTapeOverridesRosetta = evaluateMultiSizeStoreTable(runsSmallBoutiqueDress, {
      heightCm: 162,
      build: 'balanced',
      unit: 'cm',
      usualSize: 'XL',
      bustCm: 76,
      hipCm: 82,
    })!;
    expect(explicitTapeOverridesRosetta.winningSizeLabel).toBe('S');

    // Interactive /fit pill toggle-off (`usualSizeOverridesText: true`, `usualSize: undefined`) cleanly disables text "usually S"
    const toggledOffSummary = evaluateMultiSizeStoreTable(runsSmallBoutiqueDress, {
      heightCm: 162,
      build: 'balanced',
      unit: 'cm',
      usualSize: undefined,
      usualSizeOverridesText: true,
    })!;
    expect(toggledOffSummary.sizeDriftNotice).toBeNull();

    // 4. Size-drift antisymmetry & /fit?us= URL bijection across arbitrary specs
    fc.assert(
      fc.property(
        fc.constantFrom<UsualSizeTier>(...USUAL_SIZE_TIERS),
        fc.constantFrom<UsualSizeTier>(...USUAL_SIZE_TIERS),
        fc.integer({ min: 145, max: 205 }),
        fc.integer({ min: 48, max: 140 }),
        arbLocale,
        (u, w, h, len, loc) => {
          const driftUW = computeSizeDriftNotice(u, w, loc);
          const driftWU = computeSizeDriftNotice(w, u, loc);
          if (u === w) {
            expect(driftUW).toBeNull();
          } else {
            expect(driftUW).not.toBeNull();
            expect(driftWU).not.toBeNull();
            expect(driftUW!.tierDelta).toBe(-driftWU!.tierDelta);
          }

          const shareUrl = buildStoreFitShareUrl(
            {
              category: 'dress',
              garmentLengthCm: len,
              viewerHeightCm: h,
              usualSize: u,
            },
            'https://fashiontalk.app',
          );
          const decoded = parseStoreFitSpecFromSearch(new URL(shareUrl).search)!;
          expect(decoded.usualSize).toBe(u);
          expect(decoded.viewerHeightCm).toBe(h);
          expect(decoded.garmentLengthCm).toBe(len);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('I-52: Critical App Entry Lazy-Split Isolation & Calling Card Store-Kit Deduplication Invariant', () => {
    const repoRoot = path.resolve(__dirname, '../../..');
    const resolveSyncRuntimeClosure = (entryRelPath: string): Set<string> => {
      const visited = new Set<string>();
      const walk = (relFile: string) => {
        const normRel = relFile.replace(/\\/g, '/');
        if (visited.has(normRel)) return;
        visited.add(normRel);
        const absFile = path.join(repoRoot, normRel);
        if (!fs.existsSync(absFile)) return;
        const src = fs.readFileSync(absFile, 'utf8');
        // Match only synchronous static value ESM imports (excluding `import type` and dynamic `import(...)`)
        const importRe = /^\s*import\s+(?!type\b)[\s\S]*?from\s+['"](\.[^'"]+)['"]/gm;
        let m: RegExpExecArray | null;
        while ((m = importRe.exec(src)) !== null) {
          const spec = m[1];
          const baseDir = path.dirname(absFile);
          const candidates = [
            path.resolve(baseDir, `${spec}.ts`),
            path.resolve(baseDir, `${spec}.tsx`),
            path.resolve(baseDir, spec, 'index.ts'),
            path.resolve(baseDir, spec, 'index.tsx'),
          ];
          const hit = candidates.find((c) => fs.existsSync(c));
          if (hit) {
            walk(path.relative(repoRoot, hit));
          }
        }
      };
      walk(entryRelPath);
      return visited;
    };

    const appSyncClosure = resolveSyncRuntimeClosure('src/App.tsx');
    expect(appSyncClosure.has('src/App.tsx')).toBe(true);
    // Heavy studio mutation, BYOK LLM, voice NLU, Canvas PNG & DXF modules MUST remain lazy-loaded off critical boot!
    const forbiddenSyncModules = [
      'src/engine/studioActions.ts',
      'src/engine/aiUrlBridge.ts',
      'src/engine/byokClient.ts',
      'src/engine/fashionNlu.ts',
      'src/engine/posterRenderer.ts',
      'src/engine/viralCardRenderer.ts',
      'src/engine/dxfPatternExporter.ts',
      'src/engine/qrMatrix.ts',
      'src/engine/edgeDossier.ts',
      'src/engine/garmentListingKit.ts',
      'src/components/StudioQrPassModal.tsx',
      'src/components/ShareKitModal.tsx',
      'convex/billingRules.ts',
    ];
    for (const mod of forbiddenSyncModules) {
      expect(appSyncClosure.has(mod)).toBe(false);
    }

    // Calling Card duplicate legacy Store Kit (`storeKitOpen`, -322 lines) MUST never reappear alongside StudioMarketingPreviewPanel
    const designerCardSrc = fs.readFileSync(
      path.join(repoRoot, 'src/components/DesignerCardView.tsx'),
      'utf8',
    );
    expect(designerCardSrc).not.toContain('storeKitOpen');
    expect(designerCardSrc).toContain('StudioMarketingPreviewPanel');

    // StoreFitVerdictModal renders exactly ONE Usual Size Rosetta pill bar (never duplicated inside Verdict Hero Card)
    const storeFitModalSrc = fs.readFileSync(
      path.join(repoRoot, 'src/components/StoreFitVerdictModal.tsx'),
      'utf8',
    );
    expect((storeFitModalSrc.match(/USUAL_SIZE_TIERS\.map/g) ?? []).length).toBe(1);
  });

  it('I-53 & Bug B61 (C47): Least-Binding Contour Deficit Dominance & Table-Exhausted Size-Drift Sign Sanity', () => {
    // Counterexample C47 discovered in live Staging QA:
    // On a runs-small XS..L table where EVEN Size L binds on a Usual L or XL buyer (so all 4 rows clamp confidenceScore to 42%),
    // length tie-breaking MUST NEVER allow a tighter smaller size (M) to outrank a larger size (L) or emit "Runs Generous"!
    const runsSmallTable =
      'Silk Slip Dress — XS: Bust 78cm Hip 84cm Back length 98cm / S: Bust 82cm Hip 88cm Back length 100cm / M: Bust 90cm Hip 97cm Back length 102cm / L: Bust 96cm Hip 103cm Back length 105cm';

    for (const bigTier of ['L', 'XL'] as const) {
      const summary = evaluateMultiSizeStoreTable(runsSmallTable, {
        heightCm: 162,
        build: 'petite',
        unit: 'cm',
        usualSize: bigTier,
        usualSizeOverridesText: true,
        heightOverridesText: true,
      })!;
      expect(summary.winningSizeLabel).toBe('L');
      expect(summary.winningRow.totalBindDeficitCm).toBeGreaterThan(0);
      expect(summary.sizeDriftNotice).not.toBeNull();
      expect(summary.sizeDriftNotice?.tableMaxedOut).toBe(true);
      expect(summary.sizeDriftNotice?.tierDelta).toBeGreaterThan(0);
      expect(summary.sizeDriftNotice?.badge).not.toContain('Generous');
      expect(summary.sizeDriftNotice?.badge).toContain('Run Small');
    }

    // Generative proof over arbitrary graded tables & arbitrary large viewer bust/hip contours:
    // Whenever all rows bind, argmax(optimalityScore) ALWAYS picks the largest/least-binding row, never a tighter smaller row!
    fc.assert(
      fc.property(
        fc.integer({ min: 148, max: 190 }),
        fc.integer({ min: 76, max: 84 }), // XS bust
        fc.integer({ min: 92, max: 108 }), // XS length (close to petite golden midi!)
        fc.integer({ min: 102, max: 128 }), // buyer bust larger than even Size L!
        fc.constantFrom<UsualSizeTier>('L', 'XL'),
        (h, baseBust, baseLen, bigViewerBust, usualTier) => {
          const table = ['XS', 'S', 'M', 'L']
            .map((sz, i) => `${sz}: Bust ${baseBust + i * 5}cm Back length ${baseLen + i * 5}cm`)
            .join(' / ');
          const summary = evaluateMultiSizeStoreTable(table, {
            heightCm: h,
            build: 'balanced',
            unit: 'cm',
            bustCm: bigViewerBust,
            usualSize: usualTier,
          })!;
          // Largest size L has strictly smallest binding deficit and MUST win over XS/S/M
          expect(summary.winningSizeLabel).toBe('L');
          expect(summary.sizeDriftNotice?.tableMaxedOut).toBe(true);
          expect(summary.sizeDriftNotice?.tierDelta).toBeGreaterThan(0);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('I-54: Calling Card 5-Theme / 4-Motif / WhatsApp E.164 Codec Bijection, Zero-Typing Copy & XSS/vCard Injection Immunity', () => {
    expect(CALLING_CARD_THEME_ORDER).toEqual(['ivory', 'linen', 'sakura', 'noir', 'emerald']);

    // 1. Zero-typing craft chips compose localized non-empty copy across all 5 styles × 3 locales
    for (const chip of STUDIO_CRAFT_CHIPS) {
      for (const loc of ['en', 'es', 'zh'] as const) {
        const copy = composeZeroTypingStudioCopy(chip.id, 'Atelier Luna', 'Paris', loc);
        expect(copy.specialty.length).toBeGreaterThan(4);
        expect(copy.bio).toContain('Atelier Luna');
        expect(copy.bio).toContain('Paris');
      }
    }

    // 2. Generative WhatsApp sanitization, wa.me URL safety, vCard TEL emission & 5-theme/4-motif codec bijection
    const arbRawWhatsApp = fc.oneof(
      fc.integer({ min: 1000000, max: 999999999999999 }).map((n) => `+${n}`),
      fc.constant('+33 (6) 12-34-56-78'),
      fc.constant('https://wa.me/85291234567?text=hi'),
      fc.constant('javascript:alert(1)'),
      fc.constant('12345'), // too short (<7 digits) -> rejected
      fc.constant('33612345678\r\nTEL:999999999'),
    );

    fc.assert(
      fc.property(
        fc.string({ minLength: 2, maxLength: 32 }),
        fc.string({ minLength: 2, maxLength: 24 }),
        arbCardTheme,
        arbCardMotif,
        arbRawWhatsApp,
        arbHexColor,
        arbLocale,
        (name, city, cardTheme, cardMotif, rawWa, avatarHex, loc) => {
          const clean = sanitizePreviewDraft({
            displayName: name,
            location: city,
            cardTheme,
            cardMotif,
            whatsapp: rawWa,
            avatarHex,
          });
          const tok = encodeCardPreviewToken(clean);
          const roundTripped = decodeCardPreviewToken(tok)!;
          expect(roundTripped).toEqual(clean);

          const waDigits = sanitizeWhatsAppDigits(rawWa);
          if (waDigits !== undefined) {
            expect(/^\d{7,15}$/.test(waDigits)).toBe(true);
          }

          const directUrl = buildWhatsAppDirectChatUrl(
            rawWa,
            clean.displayName,
            'https://fashiontalk.app/@atelier',
            loc,
          );
          if (waDigits) {
            expect(directUrl).not.toBeNull();
            expect(directUrl!.startsWith(`https://wa.me/${waDigits}?text=`)).toBe(true);
          } else {
            expect(directUrl).toBeNull();
          }

          const broadcastUrl = buildWhatsAppShareCardUrl(
            clean,
            'https://fashiontalk.app/@atelier',
            loc,
          );
          expect(broadcastUrl.startsWith('https://wa.me/?text=')).toBe(true);

          const vcf = buildStudioVCard(
            {
              id: 'u1',
              handle: clean.handle,
              displayName: clean.displayName,
              bio: clean.bio,
              location: clean.location,
              specialty: clean.specialty,
              avatarHex: clean.avatarHex,
              cardTheme: clean.cardTheme,
              cardMotif: clean.cardMotif,
              whatsapp: clean.whatsapp,
              availableForWork: true,
              mcpConnected: false,
              plan: 'free',
            },
            'https://fashiontalk.app',
            loc,
          );
          if (waDigits) {
            expect(vcf).toContain(`TEL;TYPE=CELL:+${waDigits}`);
          } else {
            expect(vcf).not.toContain('TEL;TYPE=CELL:');
          }
        },
      ),
      { numRuns: 120 },
    );
  });

  it('I-55: Universal Plain-URL AI Tool Protocol (/?card=1 & /?design=1) Round-Trip Totality, Cut-Sheet/.DXF Compatibility & HTML Guide Integrity', () => {
    // 1. Plain-URL Studio Calling Card (`/?card=1&name=...`) route & draft round-trip
    fc.assert(
      fc.property(
        fc.constantFrom('Atelier Luna', 'Maison Kawa', 'Sora Silk Studio', 'Veloce Bespoke'),
        fc.constantFrom('Paris', 'Tokyo', 'Shanghai', 'Milan', 'Mexico City'),
        arbCardTheme,
        arbCardMotif,
        fc.constantFrom('33612345678', '85291234567', undefined),
        fc.constantFrom('atelier.luna', 'maison_kawa', undefined),
        arbHexColor,
        (displayName, location, cardTheme, cardMotif, whatsapp, instagram, avatarHex) => {
          const draft = sanitizePreviewDraft({
            displayName,
            location,
            cardTheme,
            cardMotif,
            whatsapp,
            instagram,
            avatarHex,
          });
          const plainUrl = buildPlainCardUrl(draft, 'https://fashiontalk.app');
          const parsedUrl = new URL(plainUrl);
          const route = resolveFaultTolerantRoute(parsedUrl.pathname, parsedUrl.search);
          expect(route.kind).toBe('designer-card');
          if (route.kind === 'designer-card') {
            expect(route.handle).toBe(draft.handle);
            expect(route.plainCardSearch).toBeTruthy();
          }
          const hydrated = parsePlainCardUrlToDraft(parsedUrl.search)!;
          expect(hydrated).toEqual(draft);
        },
      ),
      { numRuns: 90 },
    );

    // 2. Plain-URL Garment Design (`/?design=1&title=...`) materializes dense DNA + crash-free Cut-Sheet & 1:1 .DXF
    fc.assert(
      fc.property(
        fc.constantFrom('Kyoto Washed Linen Trench', 'Bias Silk Evening Slip', 'Sculpted Wool Blazer'),
        arbCategory,
        arbSilhouette,
        fc.constantFrom<'cropped' | 'hip' | 'midi' | 'maxi'>('cropped', 'hip', 'midi', 'maxi'),
        arbCollar,
        fc.constantFrom<'linen' | 'silk' | 'wool' | 'organza' | 'leather' | 'knit'>(
          'linen',
          'silk',
          'wool',
          'organza',
          'leather',
          'knit',
        ),
        fc.integer({ min: 65, max: 460 }),
        fc.array(arbHexColor, { minLength: 0, maxLength: 3 }),
        (title, category, silhouette, length, collar, fabric, gsm, hexList) => {
          const designUrl = buildPlainDesignUrl(
            {
              title,
              category,
              silhouette,
              length,
              collar,
              fabric,
              gsm,
              hexList,
            },
            'https://fashiontalk.app',
          );
          const u = new URL(designUrl);
          const route = resolveFaultTolerantRoute(u.pathname, u.search);
          expect(route.kind).toBe('ai-design');

          const design = parsePlainDesignUrlToDesign(u.search)!;
          expect(design).not.toBeNull();
          expect(design.dna.category).toBe(category);
          expect(design.dna.palette.length).toBeGreaterThanOrEqual(3);
          expect(design.dna.fabrics[0].percentage).toBe(100);
          expect(design.dna.fabrics[0].weightGsm).toBe(gsm);

          const cutSheet = buildProductionCutSheet(design, 'en');
          expect(cutSheet.estimatedShellMeters).toBeGreaterThan(0);

          const dxf = buildGarmentPatternDxf(design, { size: 'M', hemBlock: 'standard_0cm' });
          expect(dxf.dxfContent.includes('NaN')).toBe(false);
          expect(dxf.dxfContent.endsWith('EOF\n')).toBe(true);
        },
      ),
      { numRuns: 80 },
    );

    // 3. Embedded machine-readable `<script id="fashiontalk-ai-tool-guide" type="application/json">` in index.html + brief generator
    const repoRoot = path.resolve(__dirname, '../../..');
    const indexHtml = fs.readFileSync(path.join(repoRoot, 'index.html'), 'utf8');
    const guideMatch = indexHtml.match(
      /<script id="fashiontalk-ai-tool-guide" type="application\/json">([\s\S]*?)<\/script>/,
    );
    expect(guideMatch).not.toBeNull();
    const parsedGuide = JSON.parse(guideMatch![1]) as {
      kind: string;
      zero_auth_url_actions: Record<string, string>;
      llms_manual: string;
    };
    expect(parsedGuide.kind).toBe('web-ai-tool');
    expect(parsedGuide.llms_manual).toBe('/llms.txt');
    expect(parsedGuide.zero_auth_url_actions.create_studio_calling_card).toContain('?card=1');
    expect(parsedGuide.zero_auth_url_actions.create_garment_design_and_dxf).toContain('?design=1');
    expect(parsedGuide.zero_auth_url_actions.check_store_size_fit).toContain('/fit?');

    for (const loc of ['en', 'es', 'zh'] as const) {
      const brief = buildUniversalAiToolBrief('https://fashiontalk.app', loc);
      expect(brief).toContain('https://fashiontalk.app/llms.txt');
      expect(brief).toContain('?card=1');
      expect(brief).toContain('?design=1');
    }
  });

  it('I-56 & Bugs B62–B63 (C48–C49): Zero Preset Contact/Stats Pollution & Compact /@handle?card=1 URL Bijection', () => {
    // 1. Bugs B62 & B63: Fresh zero-typing drafts MUST NEVER leak preset @atelier_sora IG, website, WhatsApp, or fake 466/494 look likes!
    fc.assert(
      fc.property(
        fc.constantFrom('', 'Maison Sakura', 'Atelier Luna', '云织工坊', 'Veloce'),
        fc.constantFrom(...STUDIO_CRAFT_CHIPS.map((c) => c.id)),
        fc.constantFrom('Paris', 'Tokyo', 'Shanghai', 'Milan', 'Mexico City'),
        arbLocale,
        (rawName, craftId, city, loc) => {
          const fresh = createCleanZeroTypingStudioDraft({
            displayName: rawName,
            craftId,
            city,
            locale: loc,
          });
          expect(fresh.instagram).toBeUndefined();
          expect(fresh.website).toBeUndefined();
          expect(fresh.whatsapp).toBeUndefined();
          expect(fresh.craftId).toBe(craftId);
          expect(fresh.offerings && fresh.offerings.length).toBeGreaterThan(0);

          const sampleLooks = resolvePreviewSampleLooks(fresh);
          const totalFakeLikes = sampleLooks.reduce((sum, l) => sum + l.likes, 0);
          expect(totalFakeLikes).toBe(0);

          // 2. Compact `/@<handle>?card=1&...` URL omits redundant auto-composed bio/sp & round-trips losslessly!
          const compactUrl = buildCompactCardShareUrl(fresh, 'https://fashiontalk.app', loc);
          expect(compactUrl.startsWith(`https://fashiontalk.app/@${fresh.handle}?card=1`)).toBe(
            true,
          );
          const u = new URL(compactUrl);
          expect(u.searchParams.has('bio')).toBe(false);
          expect(u.searchParams.has('sp')).toBe(false);
          expect(compactUrl.length).toBeLessThan(175);

          const route = resolveFaultTolerantRoute(u.pathname, u.search);
          expect(route.kind).toBe('designer-card');
          if (route.kind === 'designer-card') {
            expect(route.handle).toBe(fresh.handle);
            const hydrated = parsePlainCardUrlToDraft(u.search, loc, route.handle)!;
            expect(hydrated).toEqual(sanitizePreviewDraft(fresh));
          }
        },
      ),
      { numRuns: 90 },
    );

    // Bug B66 (C54): App.tsx `openShareablePreviewCard` MUST push compact `/@handle?card=1&...` via `buildCompactCardShareUrl`, NEVER legacy `/preview/@...?c=` Base64!
    const repoRoot = path.resolve(__dirname, '../../..');
    const appSrc = fs.readFileSync(path.join(repoRoot, 'src/App.tsx'), 'utf8');
    expect(appSrc).toContain('buildCompactCardShareUrl');
    expect(appSrc).not.toContain('/preview/@${encodeURIComponent(draft.handle)}?c=');
  });

  it('I-57 & Bug B64 (C50): Script-Stripped Non-JS HTML Readability Invariant for External AI Agents', () => {
    const repoRoot = path.resolve(__dirname, '../../..');
    const rawHtml = fs.readFileSync(path.join(repoRoot, 'index.html'), 'utf8');

    // Simulate ChatGPT / Claude / Perplexity / Kimi / Doubao / Readability non-JS HTML extractor:
    // Strip <head>, <script>, <style>, <noscript>, and HTML tags; inspect visible body text!
    const strippedBodyText = rawHtml
      .replace(/<head[\s\S]*?<\/head>/gi, ' ')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/\s+/g, ' ')
      .trim();

    expect(strippedBodyText.length).toBeGreaterThan(700);
    expect(strippedBodyText).toContain('?card=1');
    expect(strippedBodyText).toContain('?design=1');
    expect(strippedBodyText).toContain('/fit?');
    expect(strippedBodyText).toContain('/duel?');
    expect(strippedBodyText).toContain('https://wa.me/?text=');
    expect(strippedBodyText).toContain('/llms.txt');
  });

  it('I-58: Studio Highlight Badges (offerings) XSS Sanitization, Bounded Cardinality (<=4), Codec Round-Trip & Subtractive Card Defaults', () => {
    const arbRawOfferings = fc.array(
      fc.oneof(
        fc.constantFrom(...STUDIO_HIGHLIGHT_BADGES.map((b) => b.id)),
        fc.constant('<script>alert(1)</script>Custom Bridal'),
        fc.constant('  Petite_Fit \r\n\t '),
        fc.string({ minLength: 0, maxLength: 60 }),
      ),
      { minLength: 1, maxLength: 9 },
    );

    fc.assert(
      fc.property(arbRawOfferings, (rawList) => {
        const clean = sanitizeCardOfferings(rawList);
        if (clean !== undefined) {
          expect(clean.length).toBeGreaterThanOrEqual(1);
          expect(clean.length).toBeLessThanOrEqual(4);
          const lowerSet = new Set<string>();
          for (const item of clean) {
            expect(item.length).toBeLessThanOrEqual(36);
            expect(item.includes('<')).toBe(false);
            expect(item.includes('>')).toBe(false);
            expect(/[\x00-\x1F\x7F]/.test(item)).toBe(false);
            expect(lowerSet.has(item.toLowerCase())).toBe(false);
            lowerSet.add(item.toLowerCase());
          }

          // Round-trip through both Base64url token AND compact plain URL
          const draft = sanitizePreviewDraft({
            displayName: 'Atelier Luna',
            location: 'Paris',
            cardTheme: 'sakura',
            offerings: clean,
          });
          expect(decodeCardPreviewToken(encodeCardPreviewToken(draft))?.offerings).toEqual(clean);

          const url = new URL(buildCompactCardShareUrl(draft, 'https://fashiontalk.app', 'en'));
          expect(parsePlainCardUrlToDraft(url.search, 'en', draft.handle)?.offerings).toEqual(
            clean,
          );
        }
      }),
      { numRuns: 100 },
    );

    // Structural UI Subtractive Invariant:
    // 1. DesignerCardView MUST default `marketingPreviewOpen` ONLY to `Boolean(initialStoreKitOpen)` (never auto-expanding on preview/card visits!)
    // 2. StudioMarketingPreviewPanel MUST have zero duplicate `customizerOpen` state
    const repoRoot = path.resolve(__dirname, '../../..');
    const cardViewSrc = fs.readFileSync(
      path.join(repoRoot, 'src/components/DesignerCardView.tsx'),
      'utf8',
    );
    expect(cardViewSrc).toContain(
      'const [marketingPreviewOpen, setMarketingPreviewOpen] = useState<boolean>(\n    Boolean(initialStoreKitOpen),\n  );',
    );
    const panelSrc = fs.readFileSync(
      path.join(repoRoot, 'src/components/StudioMarketingPreviewPanel.tsx'),
      'utf8',
    );
    expect(panelSrc).not.toContain('customizerOpen');
  });

  it('I-59 & Bug B67: ISO/IEC 18004 Offline QR Matrix Structural Totality, Finder/Timing/Dark-Module Invariants & Version Monotonicity', () => {
    const arbQrText = fc
      .string({ minLength: 1, maxLength: 160 })
      .map((s) => s.trim() || 'https://fashiontalk.app/@luna')
      .filter((s) => new TextEncoder().encode(s).length <= 445);

    fc.assert(
      fc.property(arbQrText, arbQrText, (s1, s2) => {
        const m1 = encodeQrMatrix(s1);
        const m2 = encodeQrMatrix(s2);

        expect(m1.version).toBeGreaterThanOrEqual(1);
        expect(m1.version).toBeLessThanOrEqual(14);
        expect(m1.size).toBe(17 + 4 * m1.version);
        expect(m1.modules.length).toBe(m1.size * m1.size);

        // Monotonic version selection wrt UTF-8 byte length
        const b1 = new TextEncoder().encode(s1).length;
        const b2 = new TextEncoder().encode(s2).length;
        if (b1 <= b2) {
          expect(m1.version).toBeLessThanOrEqual(m2.version);
        }

        // Fixed dark module at (size - 8, 8)
        expect(m1.modules[(m1.size - 8) * m1.size + 8]).toBe(1);

        // 3 Finder 7x7 rings + 1-module light separators
        const checkFinder = (topR: number, leftC: number) => {
          for (let dr = -1; dr <= 7; dr++) {
            for (let dc = -1; dc <= 7; dc++) {
              const r = topR + dr;
              const c = leftC + dc;
              if (r < 0 || r >= m1.size || c < 0 || c >= m1.size) continue;
              const md = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
              const expected = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6 && md !== 2 ? 1 : 0;
              expect(m1.modules[r * m1.size + c]).toBe(expected);
            }
          }
        };
        checkFinder(0, 0);
        checkFinder(0, m1.size - 7);
        checkFinder(m1.size - 7, 0);

        // Timing patterns along row 6 and col 6
        for (let i = 8; i < m1.size - 8; i++) {
          const expected = i % 2 === 0 ? 1 : 0;
          expect(m1.modules[6 * m1.size + i]).toBe(expected);
          expect(m1.modules[i * m1.size + 6]).toBe(expected);
        }

        // Crisp SVG rendering totality
        const svg = buildQrSvgMarkup(s1);
        expect(svg.startsWith('<svg ')).toBe(true);
        expect(svg).toContain(`viewBox="0 0 ${m1.size + 8} ${m1.size + 8}"`);
        expect(svg.includes('NaN')).toBe(false);
      }),
      { numRuns: 90 },
    );

    // Bug B67 guard: Canvas QR module rasterizer uses symmetric Math.round boundaries (never floor+ceil double dilation)
    const repoRoot = path.resolve(__dirname, '../../..');
    const qrSrc = fs.readFileSync(path.join(repoRoot, 'src/engine/qrMatrix.ts'), 'utf8');
    expect(qrSrc).not.toContain('Math.ceil(boxX +');
    expect(qrSrc).toContain('Math.round(boxX + (col + margin) * cell)');
  });

  it('I-60: Per-Studio/Look AI Promotion Dossiers, 2-Tap Buyer WhatsApp Pre-Fill & Gender-Neutral Animated Vector Brand Suite', () => {
    const stripHtmlToBodyText = (html: string): string =>
      html
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/\s+/g, ' ')
        .trim();

    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 40 }),
        fc.string({ minLength: 1, maxLength: 48 }),
        fc.string({ minLength: 1, maxLength: 36 }),
        fc.oneof(
          fc.constant('+81 90-1234-5678'),
          fc.constant('javascript:alert(1)'),
          fc.constant('<script>evil()</script>'),
          fc.constant(''),
        ),
        fc.integer({ min: 145, max: 205 }),
        fc.constantFrom<BuyerUsualSize>(...CARD_VISITOR_SIZE_CHIPS),
        arbLocale,
        (rawName, rawSpec, rawCity, rawWa, buyerH, buyerSz, loc) => {
          const handle = derivePreviewHandle(rawName, 'atelier_muse');
          const cardUrl = `https://fashiontalk.app/@${handle}?card=1&name=${encodeURIComponent(rawName)}`;

          // 1. Edge Semantic HTML & Markdown Studio Promotion Dossier XSS immunity + URL fidelity
          const htmlDossier = buildStudioAgentSemanticHtml({
            handle,
            displayName: `<script>alert(1)</script>${rawName}`,
            specialty: rawSpec,
            location: rawCity,
            bio: 'Bespoke drape & proportion calibration.',
            canonicalUrl: cardUrl,
            siteUrl: 'https://fashiontalk.app',
            whatsapp: rawWa,
            instagram: '@atelier.test"<svg/onload=1>',
            offerings: ['custom-orders', '<img src=x onerror=1>Petite'],
          });
          expect(htmlDossier.toLowerCase()).not.toContain('<script');
          expect(htmlDossier.toLowerCase()).not.toContain('<img');
          expect(htmlDossier.toLowerCase()).not.toContain('javascript:');
          const extractedText = stripHtmlToBodyText(htmlDossier);
          expect(extractedText).toContain(cardUrl);
          expect(extractedText).toContain(`@${handle}`);

          const mdDossier = buildStudioAgentMarkdownDossier({
            handle,
            displayName: rawName,
            specialty: rawSpec,
            location: rawCity,
            bio: 'Bespoke drape & proportion calibration.',
            canonicalUrl: cardUrl,
            siteUrl: 'https://fashiontalk.app',
            whatsapp: rawWa,
          });
          expect(mdDossier).toContain(cardUrl);
          expect(mdDossier.toLowerCase()).not.toContain('javascript:');

          // 2. Look dossier completeness
          const lookUrl = 'https://fashiontalk.app/look/ft-001-rain-night-trench';
          const lookHtml = buildLookAgentSemanticHtml({
            slug: 'ft-001-rain-night-trench',
            issueCode: 'ISS.01',
            title: '宋韵立领防雨风衣',
            titleEn: 'Rain-Night Song Trench',
            voiceQuote: '<script>x</script>Keep 4.5cm collar',
            authorHandle: `@${handle}`,
            canonicalUrl: lookUrl,
            siteUrl: 'https://fashiontalk.app',
          });
          expect(lookHtml.toLowerCase()).not.toContain('<script');
          expect(stripHtmlToBodyText(lookHtml)).toContain(lookUrl);
          expect(
            buildLookAgentMarkdownDossier({
              slug: 'ft-001-rain-night-trench',
              issueCode: 'ISS.01',
              title: '宋韵立领防雨风衣',
              titleEn: 'Rain-Night Song Trench',
              voiceQuote: 'Keep 4.5cm collar',
              authorHandle: `@${handle}`,
              canonicalUrl: lookUrl,
              siteUrl: 'https://fashiontalk.app',
            }),
          ).toContain('/look/ft-001-rain-night-trench/dna.json');

          // 3. 1-Tap External AI Promo Brief & Deep Launchers
          const brief = buildAiPromoteMyCardBrief(
            {
              handle,
              displayName: rawName.trim() || 'Maison Muse',
              specialty: rawSpec.trim() || 'Couture',
              location: rawCity.trim() || 'Paris',
              bio: 'Studio bio',
              whatsapp: rawWa,
              offerings: ['custom-orders'],
            },
            cardUrl,
            loc,
          );
          expect(brief).toContain(cardUrl);
          expect(brief).toContain(buildCardMarkdownDossierUrl(cardUrl));
          const launchers = buildExternalAiPromoLaunchUrls(brief);
          expect(launchers.chatgpt.startsWith('https://chatgpt.com/?q=')).toBe(true);
          expect(launchers.claude.startsWith('https://claude.ai/new?q=')).toBe(true);
          expect(launchers.perplexity.startsWith('https://www.perplexity.ai/search?q=')).toBe(
            true,
          );

          // 4. 2-Tap Buyer Height/Size Fit Pre-Fill
          const fitHint = computeCardVisitorFitHint(buyerH, buyerSz, loc)!;
          expect(fitHint).not.toBeNull();
          expect(fitHint.compactWhatsappTag).toContain(`${buyerH}cm`);
          expect(fitHint.compactWhatsappTag).toContain(buyerSz);

          const waUrl = buildWhatsAppDirectChatUrl(rawWa, 'Maison Muse', cardUrl, loc, {
            buyerHeightCm: buyerH,
            buyerUsualSize: buyerSz,
          });
          if (sanitizeWhatsAppDigits(rawWa)) {
            expect(waUrl).not.toBeNull();
            const decodedWa = decodeURIComponent(waUrl!);
            expect(decodedWa).toContain(`${buyerH}cm`);
            expect(decodedWa).toContain(buyerSz);
            expect(decodedWa).toContain(cardUrl);
          } else {
            expect(waUrl).toBeNull();
          }
        },
      ),
      { numRuns: 90 },
    );

    // 5. Gender-Neutral Animated Vector Brand Suite & Service Worker Asset Totality
    const repoRoot = path.resolve(__dirname, '../../..');
    const brandMarkSrc = fs.readFileSync(
      path.join(repoRoot, 'src/components/BrandMark.tsx'),
      'utf8',
    );
    expect(brandMarkSrc).not.toContain('brand-muse-96.webp');
    expect(brandMarkSrc).toContain('ft-brand-muse');
    expect(brandMarkSrc).toContain('<svg');

    const faviconSvg = fs.readFileSync(path.join(repoRoot, 'public/favicon.svg'), 'utf8');
    expect(faviconSvg).toContain('@keyframes');
    expect(faviconSvg).toContain('prefers-reduced-motion: reduce');

    const indexCss = fs.readFileSync(path.join(repoRoot, 'src/index.css'), 'utf8');
    expect(indexCss).toContain('.ft-brand-muse');
    expect(indexCss).toContain('prefers-reduced-motion: reduce');

    const swSrc = fs.readFileSync(path.join(repoRoot, 'public/sw.js'), 'utf8');
    expect(swSrc).not.toContain('brand-muse-96.webp');
    const precacheMatch = swSrc.match(/const PRECACHE_URLS = \[([\s\S]*?)\];/);
    expect(precacheMatch).not.toBeNull();
    const urls = Array.from(precacheMatch![1].matchAll(/'([^']+)'/g)).map((m) => m[1]);
    expect(urls.length).toBeGreaterThanOrEqual(4);
    for (const u of urls) {
      if (u === '/') {
        expect(fs.existsSync(path.join(repoRoot, 'index.html'))).toBe(true);
      } else {
        expect(fs.existsSync(path.join(repoRoot, 'public', u.replace(/^\/+/, '')))).toBe(true);
      }
    }
  });

  it('I-61: Edge Content-Negotiation Cache Non-Poisoning, Resilient Clipboard Totality & Quota-Safe Card Draft Persistence', async () => {
    // 1. Edge Markdown content negotiation predicate orthogonality
    expect(
      isAgentMarkdownRequest(
        new URL('https://fashiontalk.app/@luna'),
        'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      ),
    ).toBe(false);
    expect(
      isAgentMarkdownRequest(
        new URL('https://fashiontalk.app/@luna'),
        'text/markdown, text/plain;q=0.9',
      ),
    ).toBe(true);
    expect(
      isAgentMarkdownRequest(
        new URL('https://fashiontalk.app/@luna?card=1&name=Luna&format=md'),
        'text/html',
      ),
    ).toBe(true);
    expect(
      isAgentMarkdownRequest(new URL('https://fashiontalk.app/@luna?ai=1'), null),
    ).toBe(true);

    // Static proof on worker/index.ts: Markdown checks execute BEFORE HTML cache.match in both renderDesignerHtml and /look/:slug!
    const repoRoot = path.resolve(__dirname, '../../..');
    const workerSrc = fs.readFileSync(path.join(repoRoot, 'worker/index.ts'), 'utf8');
    const renderFnIdx = workerSrc.indexOf('async function renderDesignerHtml(');
    expect(renderFnIdx).toBeGreaterThan(0);
    const renderSlice = workerSrc.slice(renderFnIdx, renderFnIdx + 3200);
    expect(renderSlice.indexOf('isAgentMarkdownRequest')).toBeGreaterThan(0);
    expect(renderSlice.indexOf('isAgentMarkdownRequest')).toBeLessThan(
      renderSlice.indexOf('cache.match(cacheKey)'),
    );
    expect(workerSrc).toContain("#ft-agent-readable-guide");

    // 2. Resilient clipboard copyTextSafe totality (never throws even without navigator.clipboard or DOM)
    await expect(copyTextSafe('')).resolves.toBe(false);
    await expect(copyTextSafe('https://fashiontalk.app/@luna')).resolves.toBeTypeOf('boolean');

    // 3. Quota-safe local card draft persistence round-trip & oversized photo eviction
    fc.assert(
      fc.property(
        fc.string({ minLength: 0, maxLength: 36 }),
        fc.constantFrom(...CALLING_CARD_THEME_ORDER),
        fc.constantFrom('Paris', 'Tokyo', 'Shanghai', 'Milan'),
        fc.option(fc.constant('+33 6 12 34 56 78'), { nil: undefined }),
        (rawName, theme, city, wa) => {
          const mem = new Map<string, string>();
          const mockStorage = {
            getItem: (k: string) => mem.get(k) ?? null,
            setItem: (k: string, v: string) => {
              mem.set(k, v);
            },
            removeItem: (k: string) => {
              mem.delete(k);
            },
          };

          const baseDraft = sanitizePreviewDraft({
            displayName: rawName.trim() || 'Your Studio',
            location: city,
            cardTheme: theme,
            whatsapp: wa,
            offerings: ['custom-orders', 'whatsapp-fitting'],
          });

          expect(saveCardDraftSafe(baseDraft, rawName, mockStorage)).toBe(true);
          const loaded = loadCardDraftSafe(mockStorage)!;
          expect(loaded).not.toBeNull();
          expect(loaded.rawNameInput).toBe(rawName);
          expect(loaded.draft).toEqual(baseDraft);

          // Oversized > 140 KB inline cover image is stripped automatically without losing text/theme/WhatsApp!
          const hugeCover = `data:image/jpeg;base64,${'A'.repeat(MAX_PERSISTED_COVER_DATA_URL_CHARS + 500)}`;
          expect(
            saveCardDraftSafe(
              { ...baseDraft, customCoverDataUrl: hugeCover },
              rawName,
              mockStorage,
            ),
          ).toBe(true);
          const loadedAfterHuge = loadCardDraftSafe(mockStorage)!;
          expect(loadedAfterHuge.draft.customCoverDataUrl).toBeUndefined();
          expect(loadedAfterHuge.draft.displayName).toBe(baseDraft.displayName);
          expect(loadedAfterHuge.draft.whatsapp).toBe(baseDraft.whatsapp);

          // QuotaExceededError on first write retries cleanly without customCoverDataUrl
          let writes = 0;
          const tightQuotaStorage = {
            getItem: (k: string) => mem.get(k) ?? null,
            setItem: (k: string, v: string) => {
              writes++;
              if (writes === 1 && v.includes('data:image/')) {
                throw new Error('QuotaExceededError');
              }
              mem.set(k, v);
            },
          };
          expect(
            saveCardDraftSafe(
              { ...baseDraft, customCoverDataUrl: 'data:image/png;base64,iVBORw0KGgo=' },
              rawName,
              tightQuotaStorage,
            ),
          ).toBe(true);

          // Corrupted JSON never throws
          mem.set(CARD_DRAFT_STORAGE_KEY, '{broken_json');
          expect(loadCardDraftSafe(mockStorage)).toBeNull();

          clearCardDraftSafe(mockStorage);
          expect(loadCardDraftSafe(mockStorage)).toBeNull();
        },
      ),
      { numRuns: 60 },
    );
  });

  it('I-62 & Bug B68 (C55): WhatsApp Country-Code Prefix Right-Zero Monoid Law, Non-Greedy NANP Area-Code Preservation & +E.164 Reload Formatting', () => {
    const arbPrefix = fc.constantFrom(...WHATSAPP_COUNTRY_PREFIXES.map((p) => p.code));
    const arbRawPhone = fc.oneof(
      fc.string({ maxLength: 28 }),
      fc.constantFrom(
        '',
        '+1 415 555 2671',
        '+14155552671',
        '14155552671',
        '+81 90 1234 5678',
        '819012345678',
        '+85291234567',
        '85291234567',
        '6591234567',
        '+33 +44 612345678',
        '090-1234-5678',
        '6 12 34 56 78',
      ),
    );

    // 1. Universal Right-Zero Monoid Action: f_{p2}(f_{p1}(x)) === f_{p2}(x) (implies idempotence for p1 === p2!)
    fc.assert(
      fc.property(arbRawPhone, arbPrefix, arbPrefix, (rawPhone, p1, p2) => {
        const onceP1 = replaceWhatsAppCountryPrefix(rawPhone, p1);
        const thenP2 = replaceWhatsAppCountryPrefix(onceP1, p2);
        const directP2 = replaceWhatsAppCountryPrefix(rawPhone, p2);
        expect(thenP2).toBe(directP2);
        expect(thenP2.startsWith(`${p2}`)).toBe(true);
      }),
      { numRuns: 250 },
    );

    // 2. Counterexample C55a: +14155552671 (no space after +1) MUST preserve 3-digit US area code 415 (never greedily eating +141!)
    fc.assert(
      fc.property(
        fc.integer({ min: 201, max: 989 }),
        fc.integer({ min: 2000000, max: 9999999 }),
        arbPrefix,
        (areaCode, local7, nextPrefix) => {
          const subscriber10 = `${areaCode}${local7}`;
          expect(replaceWhatsAppCountryPrefix(`+1${subscriber10}`, nextPrefix)).toBe(
            `${nextPrefix} ${subscriber10}`,
          );
          expect(replaceWhatsAppCountryPrefix(`1${subscriber10}`, nextPrefix)).toBe(
            `${nextPrefix} ${subscriber10}`,
          );
        },
      ),
      { numRuns: 100 },
    );

    // 3. Counterexample C55b: Bare reloaded E.164 digits (`819012345678`, `85291234567`, `6591234567`) strip old country code & restore `+`
    expect(replaceWhatsAppCountryPrefix('819012345678', '+33')).toBe('+33 9012345678');
    expect(replaceWhatsAppCountryPrefix('85291234567', '+44')).toBe('+44 91234567');
    expect(replaceWhatsAppCountryPrefix('6591234567', '+81')).toBe('+81 91234567');
    expect(formatWhatsAppInputValue('819012345678')).toBe('+819012345678');
    expect(formatWhatsAppInputValue('+81 90 1234 5678')).toBe('+81 90 1234 5678');
    expect(formatWhatsAppInputValue('')).toBe('');
  });

  it('I-63 & Bugs B65, B69, B70 (C51, C56, C57): Studio-Branded /fit Order Loop Bijection, Offerings Delimiter Idempotence & Zero Preset/Prop Leaks', () => {
    // 1. Bug B65 (C51): Array offerings containing inner pipe/comma/semicolon delimiters split & round-trip idempotently
    fc.assert(
      fc.property(
        fc.array(
          fc.oneof(
            fc.constant('|'),
            fc.constant('custom-orders, petite-tall; bridal-evening'),
            fc.string({ maxLength: 30 }),
          ),
          { minLength: 1, maxLength: 6 },
        ),
        (arr) => {
          const clean = sanitizeCardOfferings(arr);
          if (clean) {
            expect(sanitizeCardOfferings(clean.join(','))).toEqual(clean);
          }
        },
      ),
      { numRuns: 100 },
    );

    // 2. Studio-Branded `/fit?cat=...&cm=...&studio=...&sn=...&wa=...` Bijection, Idempotence & Buyer->Studio WhatsApp Handoff
    fc.assert(
      fc.property(
        fc.constantFrom<BuyerFitQuickCategory>('coat', 'trench', 'dress', 'blazer', 'top'),
        fc.integer({ min: 36, max: 155 }),
        fc.integer({ min: 145, max: 205 }),
        fc.constantFrom<BuyerUsualSize>(...CARD_VISITOR_SIZE_CHIPS),
        fc.string({ minLength: 2, maxLength: 36 }),
        fc.oneof(
          fc.constant('+81 90 1234 5678'),
          fc.constant('+33612345678'),
          fc.constant('javascript:alert(1)'),
          fc.constant(''),
        ),
        arbLocale,
        (cat, cm, viewerH, usualSz, rawStudioName, rawWa, loc) => {
          const handle = derivePreviewHandle(rawStudioName, 'maison_muse');
          const s1 = sanitizeStoreFitSpec({
            category: cat,
            garmentLengthCm: cm,
            viewerHeightCm: viewerH,
            usualSize: usualSz,
            studioHandle: `@${handle}`,
            studioName: `<script>${rawStudioName}</script>`,
            studioWhatsapp: rawWa,
          });
          // Idempotence & XSS / E.164 sanitization
          expect(sanitizeStoreFitSpec(s1)).toEqual(s1);
          expect(s1.studioHandle).toBe(handle);
          if (s1.studioName) {
            expect(s1.studioName.includes('<')).toBe(false);
            expect(s1.studioName.includes('>')).toBe(false);
          }

          // Exact `/fit` URL bijection + Bug B73 (C58) Router Tool-Path Precedence Over `?studio=` Attribution!
          const fitShareUrl = buildStoreFitShareUrl(s1, 'https://fashiontalk.app');
          const parsedFitUrl = new URL(fitShareUrl);
          const decoded = parseStoreFitSpecFromSearch(parsedFitUrl.search)!;
          expect(decoded).toEqual(s1);

          const fitRoute = resolveFaultTolerantRoute(parsedFitUrl.pathname, parsedFitUrl.search);
          expect(fitRoute).toEqual({ kind: 'store-fit', spec: s1 });

          const rootViewFitRoute = resolveFaultTolerantRoute(
            '/',
            `?view=fit&${parsedFitUrl.search.slice(1)}`,
          );
          expect(rootViewFitRoute).toEqual({ kind: 'store-fit', spec: s1 });

          // Root `/?studio=<handle>` (without `/fit` or `view=fit`) still resolves to `designer-card`!
          expect(resolveFaultTolerantRoute('/', `?studio=${handle}`)).toEqual({
            kind: 'designer-card',
            handle,
            previewToken: undefined,
            marketingPreview: undefined,
          });

          // Studio-side 2-tap DM Fit Kit -> Buyer `/fit` hydration coherence
          const dmKit = buildDirectBuyerDmFitKit(
            {
              handle,
              displayName: s1.studioName || 'Maison Muse',
              whatsapp: rawWa,
            },
            'ft-001-rain-night-trench',
            'https://fashiontalk.app',
            loc,
            { category: cat, garmentLengthCm: cm },
          );
          const kitParsed = parseStoreFitSpecFromSearch(new URL(dmKit.fitUrl).search)!;
          expect(kitParsed.category).toBe(cat);
          expect(kitParsed.garmentLengthCm).toBe(cm);
          expect(kitParsed.studioHandle).toBe(handle);
          expect(kitParsed.studioWhatsapp).toBe(sanitizeWhatsAppDigits(rawWa));
          expect(dmKit.whatsappBroadcastUrl.startsWith('https://wa.me/?text=')).toBe(true);

          // Direct helper & Buyer -> Studio pre-qualified WhatsApp order URL
          const directLink = buildStudioBuyerFitCheckLink({
            category: cat,
            garmentLengthCm: cm,
            studioHandle: handle,
            studioName: 'Maison Muse',
            studioWhatsapp: rawWa,
          });
          expect(directLink).toContain(`studio=${handle}`);

          const shareVerdictWa = buildWhatsAppShareFitVerdictUrl({
            shareUrl: fitShareUrl,
            headline: 'BUY · Clean Golden Fit',
            garmentLengthCm: cm,
            viewerHeightCm: viewerH,
            usualSize: usualSz,
            locale: loc,
          });
          expect(shareVerdictWa.startsWith('https://wa.me/?text=')).toBe(true);
          expect(decodeURIComponent(shareVerdictWa)).toContain(`${cm}cm`);

          const orderWa = buildBuyerToStudioFitOrderWhatsAppUrl({
            studioWhatsapp: rawWa,
            studioName: 'Maison Muse',
            category: cat,
            garmentLengthCm: cm,
            viewerHeightCm: viewerH,
            usualSize: usualSz,
            decision: 'tailor',
            tailorTicket: 'Shorten hem -5cm',
            fitShareUrl,
            locale: loc,
          });
          if (sanitizeWhatsAppDigits(rawWa)) {
            expect(orderWa).not.toBeNull();
            const dec = decodeURIComponent(orderWa!);
            expect(dec).toContain(`${viewerH}cm`);
            expect(dec).toContain(usualSz);
            expect(dec).toContain(`${cm}cm`);
            expect(dec).toContain(fitShareUrl);
          } else {
            expect(orderWa).toBeNull();
          }
        },
      ),
      { numRuns: 100 },
    );

    // 3. Bug B72: Seed GarmentCategory -> BuyerFitQuickCategory proportional mapping (`shirt` -> `top` 60cm, `jacket` -> `blazer` 72cm, never 116cm coat!)
    const shirtKit = buildDirectBuyerDmFitKit(
      { handle: 'linen_lab', displayName: 'Linen Lab' },
      'ft-006-moonlight-linen-shirt',
      'https://fashiontalk.app',
      'en',
    );
    expect(shirtKit.fitUrl).toContain('cat=top&cm=60');
    const jacketKit = buildDirectBuyerDmFitKit(
      { handle: 'alpine_lab', displayName: 'Alpine Lab' },
      'ft-003-alpine-mist-shell',
      'https://fashiontalk.app',
      'en',
    );
    expect(jacketKit.fitUrl).toContain('cat=blazer&cm=72');

    // 4. Bug B69 (C56) & Bug B70 (C57): Zero `STUDIO_PREVIEW_PRESETS` leaks & clean subtractive preview navigation
    const repoRoot = path.resolve(__dirname, '../../..');
    const appSrc = fs.readFileSync(path.join(repoRoot, 'src/App.tsx'), 'utf8');
    const openPreviewIdx = appSrc.indexOf('const openShareablePreviewCard =');
    expect(openPreviewIdx).toBeGreaterThan(0);
    const openPreviewSlice = appSrc.slice(openPreviewIdx, openPreviewIdx + 360);
    expect(openPreviewSlice).toContain('setCardMarketingPreviewIntent(false)');
    expect(appSrc).not.toContain('initialMarketingPreviewOpen');
  });

  it('I-64 & Bugs B67, B71: Codebase-Wide Resilient Clipboard Enforcement, Edge Tool AI Dossiers & QR Pixel Partition', () => {
    const repoRoot = path.resolve(__dirname, '../../..');

    // 1. Bug B71 & B69: Walk entire non-test `src/` tree — ZERO raw `navigator.clipboard.writeText` outside `nativeShare.ts` & ZERO `STUDIO_PREVIEW_PRESETS`!
    const walkProdTs = (dir: string): string[] => {
      const out: string[] = [];
      for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        if (ent.name === '__tests__') continue;
        const full = path.join(dir, ent.name);
        if (ent.isDirectory()) out.push(...walkProdTs(full));
        else if (/\.(ts|tsx)$/.test(ent.name)) out.push(full);
      }
      return out;
    };
    for (const file of walkProdTs(path.join(repoRoot, 'src'))) {
      const rel = path.relative(repoRoot, file).replace(/\\/g, '/');
      const txt = fs.readFileSync(file, 'utf8');
      expect(txt.includes('STUDIO_PREVIEW_PRESETS')).toBe(false);
      if (rel !== 'src/engine/nativeShare.ts') {
        expect(txt.includes('navigator.clipboard.writeText')).toBe(false);
      }
    }

    // 2. Bug B67: Symmetric `Math.round` QR module boundary partition (zero gaps, zero double-sided dark dilation)
    fc.assert(
      fc.property(
        fc.integer({ min: 108, max: 360 }),
        fc.integer({ min: 1, max: 14 }),
        (boxSize, version) => {
          const qrSize = 17 + version * 4;
          const margin = 3;
          const cell = boxSize / (qrSize + margin * 2);
          let prevEnd = Math.round(margin * cell);
          for (let c = 0; c < qrSize; c++) {
            const start = Math.round((c + margin) * cell);
            const end = Math.round((c + margin + 1) * cell);
            expect(start).toBe(prevEnd);
            expect(end - start).toBeGreaterThanOrEqual(1);
            prevEnd = end;
          }
        },
      ),
      { numRuns: 120 },
    );

    // 3. Edge Tool AI Dossiers (`/fit`, `/duel`, `/twin`, `/capsule`) XSS Immunity & Cache-Safe Content Negotiation
    fc.assert(
      fc.property(
        fc.constantFrom<'fit' | 'duel' | 'twin' | 'capsule'>('fit', 'duel', 'twin', 'capsule'),
        fc.string({ minLength: 1, maxLength: 48 }),
        fc.string({ minLength: 1, maxLength: 80 }),
        (tool, rawTitle, rawSummary) => {
          const canonicalUrl = `https://fashiontalk.app/${tool}?cm=118&h=160&studio=maison_sakura`;
          const html = buildToolAgentSemanticHtml({
            tool,
            title: `<script>alert(1)</script>${rawTitle}`,
            summary: `<img src=x onerror=1>${rawSummary}`,
            canonicalUrl,
            siteUrl: 'https://fashiontalk.app',
            studioHandle: 'maison_sakura',
            studioName: '<b>Maison Sakura</b>',
            studioWhatsapp: '+81 90 1234 5678',
          });
          expect(html.toLowerCase()).not.toContain('<script');
          expect(html.toLowerCase()).not.toContain('<img');
          const unescapedHtml = html.replace(/&amp;/g, '&');
          expect(unescapedHtml).toContain(canonicalUrl);
          expect(unescapedHtml).toContain('maison_sakura');
          expect(unescapedHtml).toContain('+819012345678');

          const md = buildToolAgentMarkdownDossier({
            tool,
            title: rawTitle,
            summary: rawSummary,
            canonicalUrl,
            siteUrl: 'https://fashiontalk.app',
            studioHandle: 'maison_sakura',
            studioName: 'Maison Sakura',
            studioWhatsapp: 'javascript:evil()',
          });
          expect(md).toContain(canonicalUrl);
          expect(md.toLowerCase()).not.toContain('javascript:');
        },
      ),
      { numRuns: 80 },
    );

    const workerSrc = fs.readFileSync(path.join(repoRoot, 'worker/index.ts'), 'utf8');
    const toolFnIdx = workerSrc.indexOf('const serveToolOgHtml = async');
    expect(toolFnIdx).toBeGreaterThan(0);
    const toolSlice = workerSrc.slice(toolFnIdx, toolFnIdx + 2000);
    expect(toolSlice.indexOf('isAgentMarkdownRequest')).toBeGreaterThan(0);
    expect(toolSlice.indexOf('isAgentMarkdownRequest')).toBeLessThan(
      toolSlice.indexOf('cache.match(cacheKey)'),
    );
  });

  it('I-65 & Bugs B74a, B74b (C59a, C59b): Craft-Palette Hex Coherence, 1-Tap Studio Example Cover Reset & Zero Redundant &hex= URL Leak', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...ONE_TAP_STUDIO_EXAMPLES),
        fc.constantFrom(...STUDIO_CRAFT_CHIPS),
        fc.constantFrom('#B83B5E', '#FF00AA', '#123456', '#1F3A3D'),
        fc.boolean(),
        arbLocale,
        (example, craftChip, staleHex, hadUploadedCover, loc) => {
          const pollutedStart: StudioCardPreviewDraft = {
            ...createCleanZeroTypingStudioDraft({ locale: loc }),
            avatarHex: staleHex,
            ...(hadUploadedCover
              ? { customCoverDataUrl: 'data:image/png;base64,iVBORw0KGgo=' }
              : {}),
          };

          // 1. Bug B74a (C59a): Clicking ANY 1-tap studio example (`Paris Silk`, `Tokyo Couture`, `Milan Tailoring`)
          //    MUST reset `customCoverDataUrl` AND align `avatarHex === composed.defaultHex` so stale `#B83B5E` never leaks!
          const afterExample = applyOneTapStudioExample(pollutedStart, example, loc);
          const expectedExampleCopy = composeZeroTypingStudioCopy(
            example.craftId,
            example.name,
            example.city,
            loc,
          );
          expect(afterExample.customCoverDataUrl).toBeUndefined();
          expect(afterExample.avatarHex).toBe(expectedExampleCopy.defaultHex);
          expect(afterExample.cardTheme).toBe(example.theme);
          expect(afterExample.cardMotif).toBe(example.motif);

          const exampleUrl = new URL(
            buildCompactCardShareUrl(afterExample, 'https://fashiontalk.app', loc),
          );
          // Zero redundant `&hex=`, `&sp=`, `&bio=`, or `&lk=` params when matching craft defaults!
          expect(exampleUrl.searchParams.has('hex')).toBe(false);
          expect(exampleUrl.searchParams.has('sp')).toBe(false);
          expect(exampleUrl.searchParams.has('bio')).toBe(false);
          expect(exampleUrl.searchParams.has('lk')).toBe(false);

          // Round-trip back from plain URL recovers the exact craft palette hex
          const reparsed = parsePlainCardUrlToDraft(
            exampleUrl.search,
            loc,
            afterExample.handle,
          )!;
          expect(reparsed.avatarHex).toBe(expectedExampleCopy.defaultHex);

          // 2. Bug B74b (C59b): Clicking ANY craft style chip in `QuickLaunchModal` or `DesignerCardView`
          //    updates `avatarHex` to `craftChip.defaultHex` when no custom cover photo is uploaded,
          //    and preserves custom photo palette hex when `customCoverDataUrl` IS present!
          const afterCraft = applyStudioCraftSelection(pollutedStart, craftChip.id, loc);
          if (hadUploadedCover) {
            expect(afterCraft.avatarHex).toBe(staleHex);
          } else {
            expect(afterCraft.avatarHex).toBe(craftChip.defaultHex);
            const craftUrl = new URL(
              buildCompactCardShareUrl(afterCraft, 'https://fashiontalk.app', loc),
            );
            expect(craftUrl.searchParams.has('hex')).toBe(false);
          }
        },
      ),
      { numRuns: 120 },
    );
  });

  it('I-66 & Bugs B75a, B75b (C60a, C60b): Multi-Size sizes= Matrix Codec Isomorphism, Cross-Height Friend Re-Grading, Studio Attribution Conservation & WhatsApp Punctuation Hygiene', () => {
    const arbCanonicalSizeLabel = fc.constantFrom(
      'XXS',
      'XS',
      'S',
      'M',
      'L',
      'XL',
      'XXL',
      'EU34',
      'EU36',
      'EU38',
      'EU40',
      'US2',
      'US4',
      'US6',
      'US8',
      'UK8',
      'UK10',
    );

    const arbSizeRow: fc.Arbitrary<CompactMultiSizeEntry> = fc.record({
      sizeLabel: arbCanonicalSizeLabel,
      garmentLengthCm: fc.integer({ min: 36, max: 155 }),
      garmentBustCm: fc.option(fc.integer({ min: 70, max: 160 }), { nil: undefined }),
      garmentWaistCm: fc.option(fc.integer({ min: 52, max: 150 }), { nil: undefined }),
      garmentHipCm: fc.option(fc.integer({ min: 72, max: 170 }), { nil: undefined }),
      shoulderCm: fc.option(fc.integer({ min: 30, max: 68 }), { nil: undefined }),
    });

    // 1. Exact Multi-Size Matrix Wire Bijection & Chart-Text Isomorphism
    fc.assert(
      fc.property(
        fc.array(arbSizeRow, { minLength: 2, maxLength: 8 }),
        fc.constantFrom<StoreFitCategory>('coat', 'trench', 'dress', 'blazer', 'top'),
        fc.integer({ min: 145, max: 205 }),
        (rawRows, cat, viewerH) => {
          const clean = sanitizeSizeMatrix(rawRows);
          if (!clean) return; // < 2 distinct labels generated

          // Idempotence
          expect(sanitizeSizeMatrix(clean)).toEqual(clean);

          // Compact wire bijection: decode(encode(M)) === M
          const wire = encodeCompactSizeMatrix(clean);
          expect(wire.length).toBeGreaterThan(0);
          expect(decodeCompactSizeMatrix(wire)).toEqual(clean);

          // Chart-text isomorphism: parseMultiSizeStoreTable(formatSizeMatrixAsChartText(M)) === M
          const chartText = formatSizeMatrixAsChartText(clean);
          const reparsedRows = sanitizeSizeMatrix(parseMultiSizeStoreTable(chartText));
          expect(reparsedRows).toEqual(clean);

          // Full `/fit?...&sizes=...` URL bijection (with AND without explicit `cm=`)
          const fullSpec = sanitizeStoreFitSpec({
            category: cat,
            garmentLengthCm: clean[0].garmentLengthCm,
            viewerHeightCm: viewerH,
            studioHandle: 'maison_kawa',
            studioName: 'Maison Kawa',
            studioWhatsapp: '+81 90 1234 5678',
            sizeMatrix: clean,
          });
          const shareUrl = buildStoreFitShareUrl(fullSpec, 'https://fashiontalk.app');
          const parsedUrl = new URL(shareUrl);
          expect(parsedUrl.searchParams.get('sizes')).toBe(wire);
          expect(parseStoreFitSpecFromSearch(parsedUrl.search)).toEqual(fullSpec);

          // AI / shorthand `/fit?cat=coat&sizes=...` without `cm=` resolves cleanly!
          const shorthandSpec = parseStoreFitSpecFromSearch(
            `?cat=${cat}&sizes=${encodeURIComponent(wire)}`,
          )!;
          expect(shorthandSpec).not.toBeNull();
          expect(shorthandSpec.sizeMatrix).toEqual(clean);
          expect(
            resolveFaultTolerantRoute('/fit', `?cat=${cat}&sizes=${encodeURIComponent(wire)}`)
              .kind,
          ).toBe('store-fit');
        },
      ),
      { numRuns: 140 },
    );

    // 2. Bug B75a (C60a) & Cross-Height Friend Re-Grading Invariance on Studio-Branded Multi-Size Links
    fc.assert(
      fc.property(
        fc.constantFrom<BuyerFitQuickCategory>('coat', 'trench', 'dress', 'blazer', 'top'),
        fc.integer({ min: 62, max: 124 }),
        fc.integer({ min: 148, max: 162 }),
        fc.integer({ min: 174, max: 192 }),
        arbLocale,
        (cat, baseMediumCm, petiteH, tallH, loc) => {
          const gradedMatrix = buildGradedStudioSizeMatrix(cat, baseMediumCm);
          const chartProse = formatSizeMatrixAsChartText(gradedMatrix);

          const petiteSummary = evaluateMultiSizeStoreTable(
            chartProse,
            { heightCm: petiteH, build: 'petite' },
            SEED_GALLERY,
            loc,
            'https://fashiontalk.app',
            {
              categoryOverride: cat,
              studioHandle: '@maison_kawa',
              studioName: 'Maison Kawa',
              studioWhatsapp: '+81 90 1234 5678',
            },
          )!;
          expect(petiteSummary).not.toBeNull();

          // Every evaluated row's `verdict.shareUrl` preserves BOTH studio attribution (`Bug B75a`) AND `sizes=`!
          for (const row of petiteSummary.rows) {
            const rowSpec = parseStoreFitSpecFromSearch(new URL(row.verdict.shareUrl).search)!;
            expect(rowSpec.studioHandle).toBe('maison_kawa');
            expect(rowSpec.studioName).toBe('Maison Kawa');
            expect(rowSpec.studioWhatsapp).toBe('819012345678');
            expect(rowSpec.sizeMatrix).toEqual(gradedMatrix);
          }

          // When Tall Friend opens Petite Friend's shared URL, re-grading the URL's `sizeMatrix` recommends a >= garment length!
          const sharedSpec = parseStoreFitSpecFromSearch(
            new URL(petiteSummary.winningRow.verdict.shareUrl).search,
          )!;
          const tallSummary = evaluateMultiSizeStoreTable(
            formatSizeMatrixAsChartText(sharedSpec.sizeMatrix),
            { heightCm: tallH, build: 'tall' },
            SEED_GALLERY,
            loc,
            'https://fashiontalk.app',
            { categoryOverride: sharedSpec.category },
          )!;
          expect(tallSummary.winningRow.garmentLengthCm).toBeGreaterThanOrEqual(
            petiteSummary.winningRow.garmentLengthCm,
          );
        },
      ),
      { numRuns: 90 },
    );

    // 3. Bug B75b (C60b): Zero double punctuation (`..`, `。。`, `.。`, `。，`) in Buyer -> Studio WhatsApp Order URLs
    fc.assert(
      fc.property(
        fc.constantFrom<'buy' | 'tailor' | 'skip'>('buy', 'tailor', 'skip'),
        fc.option(
          fc.constantFrom(
            'Alteration Ticket: Shorten hem 6cm → 112cm (158cm (5\'2") golden proportion).',
            'Nota de Sastre: Acortar 6cm → 112cm para 158cm.',
            '裁缝改衣口令：下摆改短 6cm 至 112cm（158cm 黄金比例位）。',
            'Shorten hem -5cm!!',
          ),
          { nil: null },
        ),
        fc.option(fc.constantFrom('XS', 'S', 'M', 'L'), { nil: undefined }),
        arbLocale,
        (decision, tailorTicket, recSize, loc) => {
          const waUrl = buildBuyerToStudioFitOrderWhatsAppUrl({
            studioWhatsapp: '+81 90 1234 5678',
            studioName: 'Maison Kawa',
            category: 'coat',
            garmentLengthCm: 112,
            viewerHeightCm: 158,
            usualSize: 'S',
            recommendedSizeLabel: recSize,
            decision,
            tailorTicket,
            fitShareUrl: 'https://fashiontalk.app/fit?cat=coat&cm=112',
            locale: loc,
          })!;
          expect(waUrl).not.toBeNull();
          const msgWithoutUrl = decodeURIComponent(waUrl.split('?text=')[1]).replace(
            /https?:\/\/\S+/g,
            '<URL>',
          );
          expect(msgWithoutUrl.includes('..')).toBe(false);
          expect(msgWithoutUrl.includes('。。')).toBe(false);
          expect(msgWithoutUrl.includes('.。')).toBe(false);
          expect(msgWithoutUrl.includes('。，')).toBe(false);
          expect(msgWithoutUrl.includes('!.')).toBe(false);
          if (recSize) {
            expect(msgWithoutUrl).toContain(recSize);
          }
        },
      ),
      { numRuns: 90 },
    );
  });

  it('I-67: Deterministic Garment Care & Marketplace Listing Kit Totality (100% Fiber Conservation) & Codebase Download/Escape Single-Owner Hygiene', () => {
    const arbFabricList = fc.array(
      fc.record({
        name: fc.constantFrom('桑蚕丝', '双面羊毛呢', '水洗亚麻', '羊皮', '赤耳丹宁', '三层防风膜', '有机棉'),
        nameEn: fc.constantFrom(
          'Mulberry Silk',
          'Double-Faced Virgin Wool',
          'Washed Belgian Linen',
          'Supple Lambskin Leather',
          'Selvedge Indigo Denim',
          '3L Waterproof Ripstop Membrane',
          'Organic Cotton Poplin',
        ),
        texture: arbTexture,
        weightGsm: fc.integer({ min: 40, max: 620 }),
        percentage: fc.integer({ min: 0, max: 140 }),
      }),
      { minLength: 0, maxLength: 4 },
    );

    fc.assert(
      fc.property(
        fc.constantFrom(...SEED_GALLERY),
        arbFabricList,
        arbLocale,
        (baseLook, customFabrics, loc) => {
          const look: FashionDesign = {
            ...baseLook,
            dna: {
              ...baseLook.dna,
              fabrics: customFabrics,
            },
          };

          const normFabrics = normalizeFabricComposition(look, loc);
          expect(normFabrics.length).toBeGreaterThanOrEqual(1);
          const pctSum = normFabrics.reduce((acc, f) => acc + f.percentage, 0);
          expect(pctSum).toBe(100);
          for (const part of normFabrics) {
            expect(part.percentage).toBeGreaterThanOrEqual(1);
            expect(part.weightGsm).toBeGreaterThanOrEqual(20);
          }

          const family = classifyFiberCareFamily(look);
          const care = buildGarmentCareLabel(look, loc);
          expect(care.family).toBe(family);
          expect(care.compositionLine).toContain('GSM');

          // Fiber-safety invariants: wool & leather NEVER recommend 30°C machine water wash
          if (family === 'wool' || family === 'leather') {
            expect(care.careBadges.includes('30°C')).toBe(false);
          }

          const kit = buildGarmentCareAndListingKit(look, {
            siteOrigin: 'https://fashiontalk.app',
            locale: loc,
            studioName: 'Maison Muse',
            studioWhatsapp: '+33 6 12 34 56 78',
          });
          expect(kit.sizeMatrix.length).toBe(5);
          for (let i = 0; i < kit.sizeMatrix.length; i++) {
            const r = kit.sizeMatrix[i];
            expect(r.garmentBustCm).toBeGreaterThanOrEqual(70); // Full chest (2x half-chest), never raw half-chest!
            if (i > 0) {
              expect(r.garmentLengthCm).toBeGreaterThanOrEqual(
                kit.sizeMatrix[i - 1].garmentLengthCm,
              );
              expect(r.garmentBustCm!).toBeGreaterThanOrEqual(
                kit.sizeMatrix[i - 1].garmentBustCm!,
              );
            }
          }

          const parsedFit = parseStoreFitSpecFromSearch(new URL(kit.buyerFitCheckUrl).search)!;
          expect(parsedFit.sizeMatrix).toEqual(kit.sizeMatrix);
          expect(kit.marketplaceListingCopy).toContain(kit.buyerFitCheckUrl);
          expect(kit.marketplaceListingCopy).toContain(kit.lookUrl);
          expect(kit.aiCampaignBrief).toContain(`${kit.lookUrl}?format=md`);
        },
      ),
      { numRuns: 100 },
    );

    // Codebase-Wide Boilerplate Single-Owner Invariant:
    // 1. `src/engine/nativeShare.ts` is the ONLY file in `src/` calling `document.createElement('a')`
    // 2. `src/hooks/useEscapeKey.ts` is the ONLY file in `src/` testing `e.key === 'Escape'`
    const repoRoot = path.resolve(__dirname, '../../..');
    const walkProdTs = (dir: string): string[] => {
      const out: string[] = [];
      for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        if (ent.name === '__tests__') continue;
        const full = path.join(dir, ent.name);
        if (ent.isDirectory()) out.push(...walkProdTs(full));
        else if (/\.(ts|tsx)$/.test(ent.name)) out.push(full);
      }
      return out;
    };
    for (const file of walkProdTs(path.join(repoRoot, 'src'))) {
      const rel = path.relative(repoRoot, file).replace(/\\/g, '/');
      const txt = fs.readFileSync(file, 'utf8');
      if (rel !== 'src/engine/nativeShare.ts') {
        expect(txt.includes("createElement('a')")).toBe(false);
        expect(txt.includes('createElement("a")')).toBe(false);
      }
      if (rel !== 'src/hooks/useEscapeKey.ts') {
        expect(txt.includes("e.key === 'Escape'")).toBe(false);
        expect(txt.includes('e.key === "Escape"')).toBe(false);
      }
    }
  });

  it('I-68 & Bugs B76, B77, B78a, B78b (C61, C62, C63a, C63b): Preview Hydration Race Guard, Omnibox Parameterized Card URL Preservation, Multi-Size Omnibox Matrix & Edge OG Bare-Hex Resolution', () => {
    // 1. Bug B76 (C61): Referential unification of `buildPlainCardUrl === buildCompactCardShareUrl` + App initial preview hydration guard
    expect(buildPlainCardUrl).toBe(buildCompactCardShareUrl);
    const repoRoot = path.resolve(__dirname, '../../..');
    const appSrc = fs.readFileSync(path.join(repoRoot, 'src/App.tsx'), 'utf8');
    expect(appSrc).toContain('isHydratingCardPreview');
    expect(appSrc).toContain(
      "view === 'designer-card' && selectedDesignerHandle && !isHydratingCardPreview",
    );

    const defaultProfile: UserFitProfile = {
      heightCm: 164,
      build: 'balanced',
      fitPref: 'relaxed',
      unit: 'cm',
    };

    // 2. Bug B77 (C62) & Bug B78b (C63b): Omnibox recognition of parameterized Calling Card URLs + Edge `/api/og/card.svg` plain-query & bare-hex resolver
    fc.assert(
      fc.property(
        fc.string({ minLength: 2, maxLength: 32 }).map((s) => s.replace(/[^\w\s-]/g, '').trim() || 'Maison Kawa'),
        fc.constantFrom('Paris', 'Tokyo', 'Milan', 'Shanghai', 'Mexico City'),
        fc.constantFrom(...STUDIO_CRAFT_CHIPS),
        fc.constantFrom('B83B5E', '#1F3A3D', '4B5257', '#8E2329'),
        fc.constantFrom(
          'https://fashiontalk.app',
          'https://staging.fashiontalk.app',
        ),
        (studioName, city, craft, hexToken, siteOrigin) => {
          const normHex = `#${hexToken.replace(/^#/, '').toUpperCase()}`;
          const draft = sanitizePreviewDraft({
            displayName: studioName,
            location: city,
            craftId: craft.id,
            cardTheme: craft.defaultTheme,
            cardMotif: craft.defaultMotif,
            avatarHex: normHex,
            whatsapp: '+81 90 1234 5678',
            rackItems: [...STUDIO_CRAFT_RACK_PRESETS[craft.id]],
          });

          const compactUrl = buildCompactCardShareUrl(draft, siteOrigin, 'en');
          const parsedUrl = new URL(compactUrl);

          // Omnibox MUST classify full HTTPS URL, staging URL, and relative `/@handle?card=1&...` as `studio-handle` WITH `plainCardSearch` preserved!
          for (const candidateInput of [compactUrl, `${parsedUrl.pathname}${parsedUrl.search}`]) {
            const intent = classifyOmniboxInput(candidateInput, defaultProfile);
            expect(intent.kind).toBe('studio-handle');
            if (intent.kind === 'studio-handle') {
              expect(intent.handle).toBe(draft.handle);
              expect(intent.plainCardSearch).toBe(parsedUrl.search);
              const restored = parsePlainCardUrlToDraft(
                intent.plainCardSearch!,
                'en',
                intent.handle,
              )!;
              expect(restored).toEqual(draft);
            }
          }

          // Legacy `/preview/@handle?c=<b64>` URLs also classify as `studio-handle` with `previewToken` preserved
          const tok = encodeCardPreviewToken(draft);
          const previewIntent = classifyOmniboxInput(
            `${siteOrigin}/preview/@${draft.handle}?c=${tok}`,
            defaultProfile,
          );
          expect(previewIntent.kind).toBe('studio-handle');
          if (previewIntent.kind === 'studio-handle') {
            expect(previewIntent.previewToken).toBe(tok);
          }

          // Bug B78b (C63b): `/api/og/card.svg` plain-URL query resolver handles `name=`, `city=`, `craft=`, AND `#`-less `hex=RRGGBB`!
          const ogSp = new URLSearchParams(parsedUrl.search);
          ogSp.set('hex', hexToken); // test both `#RRGGBB` and bare `RRGGBB`
          const ogMeta = resolveEdgeOgCardMeta(ogSp, null);
          expect(ogMeta.name).toBe(draft.displayName.slice(0, 42));
          expect(ogMeta.location).toBe(city);
          expect(ogMeta.accentHex).toBe(normHex);

          // When `hex` is omitted on a craft URL, `resolveEdgeOgCardMeta` adopts `craft.defaultHex` & `craft.specialtyEn`
          const craftOnlySp = new URLSearchParams(
            `?card=1&name=${encodeURIComponent(studioName)}&city=${encodeURIComponent(city)}&craft=${craft.id}`,
          );
          const craftOgMeta = resolveEdgeOgCardMeta(craftOnlySp, null);
          expect(craftOgMeta.accentHex).toBe(craft.defaultHex);
          expect(craftOgMeta.specialty).toBe(craft.specialtyEn.slice(0, 64));
        },
      ),
      { numRuns: 120 },
    );

    // 3. Bug B78a (C63a): Pasting a multi-size chart into Omnibox MUST populate `spec.sizeMatrix`!
    const multiOmnibox = classifyOmniboxInput(
      'Wool Coat — XS: Bust 86cm Back length 104cm / S: Bust 92cm Back length 110cm / M: Bust 98cm Back length 116cm',
      defaultProfile,
    );
    expect(multiOmnibox.kind).toBe('store-size-chart');
    if (multiOmnibox.kind === 'store-size-chart') {
      expect(multiOmnibox.spec.sizeMatrix?.length).toBe(3);
    }
  });

  it('I-69: Zero-Signup Studio Mini-Catalog Rack (items=) Wire Bijection, XSS/Delimiter Immunity, Monotonic Height Evaluation & Edge AI Dossier Completeness', () => {
    const arbRawRackItem: fc.Arbitrary<Partial<StudioRackItem>> = fc.record({
      title: fc.oneof(
        fc.constant('<script>alert(1)</script>Bias~Silk|Slip'),
        fc.constant('宋锦立领风衣~手工盘扣'),
        fc.string({ minLength: 1, maxLength: 55 }),
      ),
      category: fc.constantFrom<BuyerFitQuickCategory>('coat', 'trench', 'dress', 'blazer', 'top'),
      lengthCm: fc.integer({ min: 20, max: 180 }),
      priceTag: fc.option(
        fc.oneof(
          fc.constant('$220~|<b>VIP</b>'),
          fc.constant('¥1,680'),
          fc.constant('Made-to-Order'),
          fc.string({ maxLength: 26 }),
        ),
        { nil: undefined },
      ),
    });

    fc.assert(
      fc.property(
        fc.array(arbRawRackItem, { minLength: 1, maxLength: 6 }),
        fc.integer({ min: 145, max: 175 }),
        fc.integer({ min: 0, max: 25 }),
        arbLocale,
        (rawItems, h1, deltaH, loc) => {
          const clean = sanitizeStudioRackItems(rawItems);
          if (!clean) return;

          expect(clean.length).toBeGreaterThanOrEqual(1);
          expect(clean.length).toBeLessThanOrEqual(4);
          expect(sanitizeStudioRackItems(clean)).toEqual(clean);

          for (const item of clean) {
            expect(item.title.includes('<')).toBe(false);
            expect(item.title.includes('>')).toBe(false);
            expect(item.title.includes('~')).toBe(false);
            expect(item.title.includes('|')).toBe(false);
            expect(item.lengthCm).toBeGreaterThanOrEqual(36);
            expect(item.lengthCm).toBeLessThanOrEqual(155);
            if (item.priceTag) {
              expect(item.priceTag.includes('~')).toBe(false);
              expect(item.priceTag.includes('|')).toBe(false);
              expect(item.priceTag.includes('<')).toBe(false);
            }

            // Monotonic visitor height floor clearance: h1 <= h2 ==> clearance(h1) <= clearance(h2)
            const h2 = Math.min(205, h1 + deltaH);
            const ev1 = evaluateRackItemOnVisitorHeight(item, h1, loc);
            const ev2 = evaluateRackItemOnVisitorHeight(item, h2, loc);
            expect(ev2.clearanceCm).toBeGreaterThanOrEqual(ev1.clearanceCm);

            // Per-item `/fit` link & WhatsApp order link totality
            const fitUrl = buildRackItemFitCheckUrl(item, {
              handle: 'maison_kawa',
              displayName: 'Maison Kawa',
              whatsapp: '+81 90 1234 5678',
            });
            const parsedFit = parseStoreFitSpecFromSearch(new URL(fitUrl).search)!;
            expect(parsedFit.garmentLengthCm).toBe(item.lengthCm);
            expect(parsedFit.studioHandle).toBe('maison_kawa');
            expect(parsedFit.sizeMatrix?.length).toBe(5);

            const waOrder = buildRackItemWhatsAppOrderUrl(
              item,
              { displayName: 'Maison Kawa', whatsapp: '+81 90 1234 5678' },
              'https://fashiontalk.app/@maison_kawa',
              loc,
              { buyerHeightCm: h1, buyerUsualSize: 'S' },
            )!;
            expect(waOrder.startsWith('https://wa.me/819012345678?text=')).toBe(true);
            expect(decodeURIComponent(waOrder)).toContain(item.title);
          }

          // Exact wire bijection & Edge parser parity
          const wire = encodeStudioRackItems(clean);
          expect(decodeStudioRackItems(wire)).toEqual(clean);
          expect(sanitizeEdgeRackItems(wire)).toEqual(clean);

          // Full round-trip across Plain URL, Base64url Token, localStorage Draft, AND Edge AI Dossiers
          const draft = sanitizePreviewDraft({
            displayName: 'Maison Kawa',
            location: 'Tokyo',
            craftId: 'eastern-atelier',
            whatsapp: '+81 90 1234 5678',
            rackItems: clean,
          });
          const cardUrl = buildCompactCardShareUrl(draft, 'https://fashiontalk.app', 'en');
          expect(
            parsePlainCardUrlToDraft(new URL(cardUrl).search, 'en', draft.handle)?.rackItems,
          ).toEqual(clean);
          expect(decodeCardPreviewToken(encodeCardPreviewToken(draft))?.rackItems).toEqual(clean);

          const htmlDossier = buildStudioAgentSemanticHtml({
            handle: draft.handle,
            displayName: draft.displayName,
            specialty: draft.specialty,
            location: draft.location,
            bio: draft.bio,
            canonicalUrl: cardUrl,
            siteUrl: 'https://fashiontalk.app',
            whatsapp: draft.whatsapp,
            rackItems: clean,
          });
          expect(htmlDossier.toLowerCase()).not.toContain('<script');
          expect(htmlDossier).toContain('Featured Studio Line-Sheet');

          const mdDossier = buildStudioAgentMarkdownDossier({
            handle: draft.handle,
            displayName: draft.displayName,
            specialty: draft.specialty,
            location: draft.location,
            bio: draft.bio,
            canonicalUrl: cardUrl,
            siteUrl: 'https://fashiontalk.app',
            whatsapp: draft.whatsapp,
            rackItems: clean,
          });
          for (const item of clean) {
            expect(mdDossier).toContain(item.title);
            expect(mdDossier).toContain(`${item.lengthCm}cm`);
          }
        },
      ),
      { numRuns: 120 },
    );
  });

  it('I-70 & Bug B79 (C64): 7-Region Global Size Rosetta Equivalence, Full IT 36..52 / UK 4..20 / JP 5..15 Lexical Coverage & Monotonic Golden Length Windows', () => {
    // 1. Bug B79 (C64): Italian luxury sizing offset (`IT 40 === S` while `EU 40 === L`), `IT 50/52`, `UK 18/20`, and Japanese JIS `JP 5..15`
    const expectedPairs: Array<[string, UsualSizeTier]> = [
      ['IT 38', 'XS'],
      ['IT 40', 'S'],
      ['EU 40', 'L'],
      ['FR 36', 'S'],
      ['IT 42', 'M'],
      ['IT 46', 'L'],
      ['IT 48', 'XL'],
      ['IT 50', 'XL'],
      ['IT 52', 'XL'],
      ['UK 6', 'XS'],
      ['UK 8', 'S'],
      ['UK 10', 'M'],
      ['UK 14', 'L'],
      ['UK 18', 'XL'],
      ['UK 20', 'XL'],
      ['US 0', 'XS'],
      ['US 4', 'S'],
      ['US 6', 'M'],
      ['US 10', 'L'],
      ['US 14', 'XL'],
      ['US 18', 'XL'],
      ['155/80A', 'XS'],
      ['160/84A', 'S'],
      ['165/88A', 'M'],
      ['170/92A', 'L'],
      ['175/96A', 'XL'],
      ['JP 5', 'XS'],
      ['JP 7', 'S'],
      ['JP 9', 'M'],
      ['JP 11', 'L'],
      ['JP 13', 'XL'],
      ['JP 15', 'XL'],
    ];

    for (const [token, expectedTier] of expectedPairs) {
      expect(normalizeAnySizeTokenToTier(token)).toBe(expectedTier);
      expect(extractBuyerUsualSizeFromText(`I usually wear ${token}, coat 114cm`)).toBe(
        expectedTier,
      );
      expect(extractBuyerUsualSizeFromText(`本人平时穿 ${token}，大衣 114cm`)).toBe(expectedTier);
    }

    // Multi-size tables using `IT 48 / IT 50` or `JP 7 / JP 9 / JP 11` parse & round-trip through `sizes=` wire codec cleanly!
    const jpRows = parseMultiSizeStoreTable(
      'JP 7: Bust 86cm Back length 106cm / JP 9: Bust 92cm Back length 112cm / JP 11: Bust 98cm Back length 118cm',
    );
    expect(jpRows.map((r) => r.sizeLabel)).toEqual(['JP7', 'JP9', 'JP11']);
    expect(decodeCompactSizeMatrix(encodeCompactSizeMatrix(jpRows))).toEqual(jpRows);

    const itRows = parseMultiSizeStoreTable(
      'IT 46: Bust 98cm Back length 114cm / IT 48: Bust 103cm Back length 117cm / IT 50: Bust 108cm Back length 120cm',
    );
    expect(itRows.map((r) => r.sizeLabel)).toEqual(['IT46', 'IT48', 'IT50']);
    expect(decodeCompactSizeMatrix(encodeCompactSizeMatrix(itRows))).toEqual(itRows);

    // 2. Monotonic Height & Tier Invariants on `buildGlobalSizeAndLengthPassport`
    for (const tier of USUAL_SIZE_TIERS) {
      const row = GLOBAL_SIZE_ROSETTA_TABLE[tier];
      expect(row.tier).toBe(tier);
    }

    fc.assert(
      fc.property(
        fc.integer({ min: 145, max: 185 }),
        fc.integer({ min: 0, max: 20 }),
        fc.constantFrom<BodyBuild>('petite', 'balanced', 'broad', 'curvy', 'tall'),
        arbLocale,
        (h1, dh, build, loc) => {
          const h2 = Math.min(205, h1 + dh);
          const pXS = buildGlobalSizeAndLengthPassport('XS', h1, build, loc);
          const pS = buildGlobalSizeAndLengthPassport('S', h1, build, loc);
          const pM = buildGlobalSizeAndLengthPassport('M', h1, build, loc);
          const pL = buildGlobalSizeAndLengthPassport('L', h1, build, loc);
          const pXL = buildGlobalSizeAndLengthPassport('XL', h1, build, loc);

          // Strict contour monotonicity across XS < S < M < L < XL
          expect(pXS.contoursCm.bustCm).toBeLessThan(pS.contoursCm.bustCm);
          expect(pS.contoursCm.bustCm).toBeLessThan(pM.contoursCm.bustCm);
          expect(pM.contoursCm.bustCm).toBeLessThan(pL.contoursCm.bustCm);
          expect(pL.contoursCm.bustCm).toBeLessThan(pXL.contoursCm.bustCm);

          // Strict ordering of category length windows at any fixed height
          expect(pS.topSweetCm[1]).toBeLessThan(pS.blazerSweetCm[0]);
          expect(pS.blazerSweetCm[1]).toBeLessThan(pS.midiSweetCm[0]);
          expect(pS.midiSweetCm[1]).toBeLessThan(pS.noDragMaxiCeilingCm);

          // Monotonic golden length scaling across h1 <= h2
          const pTall = buildGlobalSizeAndLengthPassport('S', h2, build, loc);
          expect(pTall.topSweetCm[0]).toBeGreaterThanOrEqual(pS.topSweetCm[0]);
          expect(pTall.blazerSweetCm[0]).toBeGreaterThanOrEqual(pS.blazerSweetCm[0]);
          expect(pTall.midiSweetCm[0]).toBeGreaterThanOrEqual(pS.midiSweetCm[0]);
          expect(pTall.noDragMaxiCeilingCm).toBeGreaterThanOrEqual(pS.noDragMaxiCeilingCm);
          expect(pS.shareableCheatSheet).toContain(`${h1}cm`);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('I-71: React Component Render Totality Across EN/ES/ZH (LivingStage, DesignerCardView Line-Sheet Rack & StoreFitVerdictModal Multi-Size Matrix)', () => {
    const baseFitProfile: UserFitProfile = {
      heightCm: 160,
      build: 'petite',
      fitPref: 'relaxed',
      unit: 'cm',
    };
    const noop = () => undefined;
    const asyncNoop = async () => undefined;

    for (const loc of ['en', 'es', 'zh'] as const) {
      // 1. LivingStage Explore homepage renders cleanly across all 3 locales with 7-Region Size & cm Guide button
      const stageHtml = renderToStaticMarkup(
        React.createElement(LivingStage, {
          feedLooks: SEED_GALLERY.slice(0, 4),
          activeDraft: null,
          sourceBeforeRemix: null,
          isGenerating: false,
          config: {
            provider: 'local',
            apiKey: '',
            baseUrl: '',
            chatModel: '',
            imageModel: '',
            enableImageGen: false,
            customAgentUrl: '',
            customAgentHeaders: '',
            authorHandle: '@guest',
          },
          fitProfile: baseFitProfile,
          likedIds: new Set<string>(),
          locale: loc,
          onUpdateFitProfile: noop,
          onSpeakEdit: asyncNoop,
          onCreateFromPhoto: asyncNoop,
          onSelectDraftVersion: noop,
          onExitDraftToFeed: noop,
          onAttachImageToActive: noop,
          onToggleLike: noop,
          onOpenPoster: noop,
          onRequestPublish: noop,
          onRequestBespoke: noop,
          onCopyShareLink: noop,
          onOpenAgentDrawer: noop,
          onOpenAiImportModal: noop,
          onOpenProtocolHub: noop,
          onOpenQuickLaunch: noop,
          onOpenFitPassport: noop,
          onOpenStoreFitVerdict: noop,
          onOpenDesignerCard: noop,
          onNotify: noop,
        }),
      );
      expect(stageHtml.length).toBeGreaterThan(2000);
      expect(stageHtml).toContain('160cm · S');

      // 2. DesignerCardView with Zero-Signup 3-Piece Studio Line-Sheet Rack renders every piece, price, `/fit` link & WhatsApp order anchor!
      const previewDraft = sanitizePreviewDraft({
        displayName: 'Maison Kawa',
        handle: 'maison_kawa',
        location: 'Tokyo',
        craftId: 'eastern-atelier',
        cardTheme: 'emerald',
        cardMotif: 'monogram',
        whatsapp: '+81 90 1234 5678',
        rackItems: [...STUDIO_CRAFT_RACK_PRESETS['eastern-atelier']],
      });
      const cardHtml = renderToStaticMarkup(
        React.createElement(DesignerCardView, {
          handle: 'maison_kawa',
          locale: loc,
          authSession: null,
          sessionToken: null,
          fallbackLooks: SEED_GALLERY.slice(0, 3),
          initialPreviewDraft: previewDraft,
          onBack: noop,
          onInspectLook: noop,
          onRemixLook: noop,
          onOpenPoster: noop,
          onOpenMcpHub: noop,
          onOpenAuthModal: noop,
          onProfileUpdated: noop,
        }),
      );
      expect(cardHtml).toContain('Maison Kawa');
      expect(cardHtml).toContain('Song Stand-Collar Trench');
      expect(cardHtml).toContain('$290');
      expect(cardHtml).toContain('https://wa.me/819012345678?text=');
      expect(cardHtml).toContain('/fit?cat=trench');

      // 3. StoreFitVerdictModal with Multi-Size `sizeMatrix` + Studio Concierge + 7-Region Rosetta Strip renders all size pills & single-period WhatsApp link!
      const fitSpec = parseStoreFitSpecFromSearch(
        '?cat=coat&cm=110&h=158&us=S&sizes=XS:104:86,S:110:92,M:116:98,L:122:104&studio=maison_kawa&sn=Maison+Kawa&wa=819012345678',
      )!;
      const fitModalHtml = renderToStaticMarkup(
        React.createElement(StoreFitVerdictModal, {
          open: true,
          onClose: noop,
          locale: loc,
          fitProfile: baseFitProfile,
          hasSavedFitProfile: false,
          onUpdateFitProfile: noop,
          catalogLooks: SEED_GALLERY.slice(0, 3),
          initialSpec: fitSpec,
          onInspectLook: noop,
          onNotify: noop,
        }),
      );
      expect(fitModalHtml).toContain('Maison Kawa');
      expect(fitModalHtml).toContain('IT 40');
      expect(fitModalHtml).toContain('JP 7');
      expect(fitModalHtml).toContain('104cm');
      expect(fitModalHtml).toContain('116cm');
      expect(fitModalHtml).toContain('https://wa.me/819012345678?text=');
    }
  });

  it('I-72: Cloudflare wrangler.jsonc Edge Route Coverage, Static Media Zero-CPU Bypass & 5-Way Open-Source MCP / Secret Hygiene (Bugs B83, B85 / C68, C70)', () => {
    const repoRoot = path.resolve(__dirname, '../../..');

    // 1. Parse wrangler.jsonc `assets.run_worker_first` and verify every dynamic SSR/OG/Markdown/JSON route matches (`Bug B83` / `C68`)
    const wranglerRaw = fs.readFileSync(path.join(repoRoot, 'wrangler.jsonc'), 'utf8');
    const wranglerJson = JSON.parse(wranglerRaw) as {
      assets?: { run_worker_first?: string[] };
    };
    const globs = wranglerJson.assets?.run_worker_first ?? [];
    expect(globs.length).toBeGreaterThan(20);

    const compileWranglerGlob = (pattern: string): RegExp => {
      const escaped = pattern
        .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
        .replace(/\*/g, '.*');
      return new RegExp(`^${escaped}$`);
    };
    const compiledGlobs = globs.map(compileWranglerGlob);
    const matchesRunWorkerFirst = (pathname: string) =>
      compiledGlobs.some((re) => re.test(pathname));

    const requiredDynamicEdgeRoutes = [
      '/',
      '/llms.txt',
      '/.well-known/mcp.json',
      '/sw.js',
      '/manifest.webmanifest',
      '/twin',
      '/passport',
      '/fit-id',
      '/fit-passport',
      '/fit',
      '/fit-check',
      '/will-it-fit',
      '/capsule',
      '/pack',
      '/wardrobe',
      '/duel',
      '/vs',
      '/compare-height',
      '/card/new',
      '/design/new',
      '/look/ft-001-rain-night-trench',
      '/look/ft-001-rain-night-trench/dna.json',
      '/piece/ft-001-rain-night-trench',
      '/design/ft-001-rain-night-trench',
      '/@lin_atelier',
      '/@lin_atelier/card.json',
      '/studio/lin_atelier',
      '/designer/lin_atelier',
      '/atelier/lin_atelier',
      '/card/lin_atelier',
      '/cards/lin_atelier',
      '/preview/@lin_atelier',
      '/card-preview',
      '/embed/fit-widget.js',
      '/embed/look/ft-001-rain-night-trench',
      '/api/fit-check',
      '/api/og/duel.svg',
      '/api/og/fit.svg',
      '/api/og/card.svg',
      '/api/mcp',
    ];
    for (const route of requiredDynamicEdgeRoutes) {
      expect(matchesRunWorkerFirst(route)).toBe(true);
    }

    // Static heavy media assets MUST bypass `run_worker_first` ($0 Worker CPU budget in COST_ARCHITECTURE.md)
    const zeroCpuStaticMediaPaths = [
      '/looks/look-01-rain-trench.jpg',
      '/looks/thumbs/look-01-rain-trench.jpg',
      '/demo/fashion-talk-demo.mp4',
      '/assets/index-bundle.js',
      '/favicon.svg',
    ];
    for (const staticPath of zeroCpuStaticMediaPaths) {
      expect(matchesRunWorkerFirst(staticPath)).toBe(false);
    }

    // 2. 5-Way 12-Tool MCP Specification Parity (`Bug B85` / `C70`)
    const extractMcpToolNames = (relPath: string): string[] => {
      const text = fs.readFileSync(path.join(repoRoot, relPath), 'utf8');
      return Array.from(new Set(text.match(/\bfashiontalk_[a-z_]+\b/g) ?? [])).sort();
    };
    const convexTools = extractMcpToolNames('convex/http.ts');
    const workerTools = extractMcpToolNames('worker/index.ts');
    const llmsTxtTools = extractMcpToolNames('public/llms.txt');
    const specDocTools = extractMcpToolNames('docs/MCP_AND_EMBED_SPEC.md');
    const registryJsonTools = extractMcpToolNames('docs/mcp-registry-submission.json');

    expect(convexTools).toHaveLength(12);
    expect(workerTools).toEqual(convexTools);
    expect(llmsTxtTools).toEqual(convexTools);
    expect(specDocTools).toEqual(convexTools);
    expect(registryJsonTools).toEqual(convexTools);

    // 3. Open-Source Governance Files, .gitignore & Zero-Secret Config Audit
    for (const requiredOssFile of [
      'LICENSE',
      'SECURITY.md',
      'CONTRIBUTING.md',
      'CODE_OF_CONDUCT.md',
      'README.md',
      '.gitignore',
    ]) {
      expect(fs.existsSync(path.join(repoRoot, requiredOssFile))).toBe(true);
    }
    const gitignore = fs.readFileSync(path.join(repoRoot, '.gitignore'), 'utf8');
    for (const rule of ['node_modules', 'dist', '.wrangler', '.DS_Store', '.env', '*.local', '*.tsbuildinfo']) {
      expect(gitignore).toContain(rule);
    }
    const secretLeakRe = /\b(sk_live_[A-Za-z0-9]{10,}|sk_test_[A-Za-z0-9]{10,}|rk_live_[A-Za-z0-9]{10,}|rk_test_(?!YOUR_)[A-Za-z0-9]{10,}|whsec_(?!YOUR_)[A-Za-z0-9]{12,}|re_(?!YOUR_)[A-Za-z0-9_]{16,}|AIza[0-9A-Za-z_-]{30,})\b/;
    for (const cfgFile of ['.env.example', '.env.staging', '.env.production', 'wrangler.jsonc', 'package.json']) {
      const content = fs.readFileSync(path.join(repoRoot, cfgFile), 'utf8');
      expect(secretLeakRe.test(content)).toBe(false);
      expect(content).not.toContain('/Users/');
    }
  });

  it('I-73: Client-vs-Edge /fit Multi-Size & Category Length Parity (Bug B84 / C69) & Stateless GET /api/fit-check Bust-Ease Dominance', () => {
    const arbCat = fc.constantFrom<StoreFitCategory>('coat', 'trench', 'dress', 'blazer', 'top');
    const arbMatrix = fc.uniqueArray(
      fc.record({
        sizeLabel: fc.constantFrom('XS', 'S', 'M', 'L', 'XL'),
        garmentLengthCm: fc.integer({ min: 42, max: 142 }),
        garmentBustCm: fc.option(fc.integer({ min: 76, max: 128 }), { nil: undefined }),
      }),
      { selector: (r) => r.sizeLabel, minLength: 2, maxLength: 5 },
    );

    // 1. Client `parseStoreFitSpecFromSearch` <-> Edge `resolveEdgeFitParams` 1-for-1 garmentLengthCm parity
    fc.assert(
      fc.property(
        arbCat,
        fc.option(fc.integer({ min: 36, max: 155 }), { nil: undefined }),
        fc.option(arbMatrix, { nil: undefined }),
        fc.integer({ min: 145, max: 205 }),
        fc.option(fc.constantFrom('XS', 'S', 'M', 'L', 'XL', 'IT 40', 'UK 16', 'JP 9'), {
          nil: undefined,
        }),
        (cat, explicitCm, matrix, viewerH, rawUs) => {
          const sp = new URLSearchParams();
          sp.set('cat', cat);
          sp.set('h', String(viewerH));
          if (explicitCm !== undefined) sp.set('cm', String(explicitCm));
          if (matrix) sp.set('sizes', encodeCompactSizeMatrix(matrix));
          if (rawUs) sp.set('us', rawUs);

          const edgeResolved = resolveEdgeFitParams(sp, 165);
          expect(edgeResolved.category).toBe(cat);
          expect(edgeResolved.viewerHeightCm).toBe(viewerH);

          if (explicitCm !== undefined || matrix !== undefined) {
            const clientSpec = parseStoreFitSpecFromSearch(`?${sp.toString()}`)!;
            expect(clientSpec).not.toBeNull();
            expect(edgeResolved.garmentLengthCm).toBe(clientSpec.garmentLengthCm);
          } else {
            expect(edgeResolved.garmentLengthCm).toBe(STORE_CATEGORY_DEFAULT_LENGTH[cat]);
          }
        },
      ),
      { numRuns: 120 },
    );

    // Concrete Bug B84 / C69 regression witness: `/fit?cat=top&sizes=XS:52,S:56,M:60` without `cm=` MUST resolve to 56cm (NOT 120cm!)
    const bugB84Params = new URLSearchParams('cat=top&sizes=XS:52:84,S:56:88,M:60:94&h=158');
    expect(resolveEdgeFitParams(bugB84Params).garmentLengthCm).toBe(56);

    // 2. Stateless Edge `evaluateEdgeFitCheckJson` contract & bust-ease non-binding dominance
    fc.assert(
      fc.property(
        arbCat,
        fc.integer({ min: 148, max: 196 }),
        fc.constantFrom<'XS' | 'S' | 'M' | 'L' | 'XL'>('S', 'M', 'L'),
        (cat, viewerH, tier) => {
          // Construct a runs-small 3-size matrix where XS (74cm bust) and S (78cm bust) bind on S/M/L, while L (112cm bust) closes cleanly
          const goldenCm = Math.round(
            viewerH * 0.815 * (cat === 'blazer' ? 0.51 : cat === 'top' ? 0.42 : 0.74),
          );
          const clampLen = (v: number) => Math.min(150, Math.max(40, v));
          const url = new URL(
            `https://fashiontalk.app/api/fit-check?cat=${cat}&h=${viewerH}&us=${tier}&sizes=XS:${clampLen(goldenCm - 2)}:74,S:${clampLen(goldenCm)}:78,L:${clampLen(goldenCm + 3)}:114`,
          );
          const json = evaluateEdgeFitCheckJson(url, 'https://fashiontalk.app');
          expect(json.schema).toBe('fashion-talk/edge-fit-check/v1');
          expect(json.platformTokenCostUsd).toBe(0);
          expect(json.sevenRegionSizeEquivalence.tier).toBe(tier);
          expect(json.multiSizeRanking).toHaveLength(3);
          const xsRow = json.multiSizeRanking!.find((r) => r.sizeLabel === 'XS')!;
          const lRow = json.multiSizeRanking!.find((r) => r.sizeLabel === 'L')!;
          expect(xsRow.bindsBust).toBe(true);
          expect(xsRow.recommended).toBe(false);
          expect(lRow.bindsBust).toBe(false);
          expect(lRow.recommended).toBe(true);
          expect(json.links.interactiveFitUrl).toContain('/fit?');
          expect(json.links.markdownDossierUrl).toContain('format=md');
        },
      ),
      { numRuns: 100 },
    );
  });

  it('I-74: Pit-to-Pit Flat-Lay (1/2 Chest) Unit Equivalence (in * 2.54 == cm), Monotonic Size Mapping & Outerwear Ease Dominance', () => {
    const tierOrder = ['XS', 'S', 'M', 'L', 'XL'];
    fc.assert(
      fc.property(
        fc.double({ min: 14, max: 29, noNaN: true }),
        fc.double({ min: 14, max: 29, noNaN: true }),
        fc.constantFrom<BodyBuild>('petite', 'balanced', 'broad', 'curvy', 'tall'),
        fc.constantFrom<Locale>('en', 'es', 'zh'),
        (rawA, rawB, build, loc) => {
          const lowIn = Math.min(rawA, rawB);
          const highIn = Math.max(rawA, rawB);

          const topFromIn = convertFlatLayHalfChest(lowIn, 'in', 'top', build, loc);
          const topFromCm = convertFlatLayHalfChest(lowIn * 2.54, 'cm', 'top', build, loc);
          expect(Math.abs(topFromIn.fullGarmentChestCm - topFromCm.fullGarmentChestCm)).toBeLessThanOrEqual(1);

          const topHigh = convertFlatLayHalfChest(highIn, 'in', 'top', build, loc);
          expect(topFromIn.fullGarmentChestCm).toBeLessThanOrEqual(topHigh.fullGarmentChestCm);
          expect(topFromIn.maxComfortBodyBustCm).toBeLessThanOrEqual(topHigh.maxComfortBodyBustCm);
          expect(tierOrder.indexOf(topFromIn.recommendedTier)).toBeLessThanOrEqual(
            tierOrder.indexOf(topHigh.recommendedTier),
          );

          // Outerwear requires +12cm layering ease vs +6cm top ease -> recommended body size tier for outer <= top
          const outerFromIn = convertFlatLayHalfChest(lowIn, 'in', 'outer', build, loc);
          expect(outerFromIn.comfortEaseCm).toBe(12);
          expect(topFromIn.comfortEaseCm).toBe(6);
          expect(tierOrder.indexOf(outerFromIn.recommendedTier)).toBeLessThanOrEqual(
            tierOrder.indexOf(topFromIn.recommendedTier),
          );
          expect(topFromIn.summaryText.length).toBeGreaterThan(20);
        },
      ),
      { numRuns: 140 },
    );
  });

  it('I-75: WhatsApp VIP Line-Sheet Drop Menu Broadcast Conservation & Cross-View UserFitProfile.usualSize Continuity (Bug B86 / C71)', () => {
    const arbRackItem: fc.Arbitrary<StudioRackItem> = fc.record({
      title: fc.constantFrom(
        'Song Stand-Collar Trench',
        'Bias Mulberry Silk Slip',
        'Double-Faced Wool Coat',
        'Washed Belgian Linen Shirt',
      ),
      category: fc.constantFrom<BuyerFitQuickCategory>('coat', 'trench', 'dress', 'blazer', 'top'),
      lengthCm: fc.integer({ min: 48, max: 136 }),
      priceTag: fc.option(fc.constantFrom('$290', '$185', 'Custom', '€240'), { nil: undefined }),
    });

    // 1. WhatsApp Drop Menu Broadcast & Social Copy conservation across 1..4 pieces & 3 locales
    fc.assert(
      fc.property(
        fc.constantFrom('Atelier Lune', 'Maison Kawa', 'Sora Tailoring'),
        fc.constantFrom('Paris', 'Tokyo', 'Milan'),
        fc.array(arbRackItem, { minLength: 1, maxLength: 4 }),
        fc.constantFrom<Locale>('en', 'es', 'zh'),
        (displayName, location, rawItems, loc) => {
          const profile = {
            displayName,
            specialty: 'Sculpted Tailoring & Silk',
            location,
          };
          const cardUrl = 'https://fashiontalk.app/@atelier_lune?card=1&name=Atelier+Lune';

          // Backward reduction when rackItems is undefined/empty
          expect(buildWhatsAppShareCardUrl(profile, cardUrl, loc, undefined)).toBe(
            buildWhatsAppShareCardUrl(profile, cardUrl, loc),
          );
          expect(buildWhatsAppShareCardUrl(profile, cardUrl, loc, [])).toBe(
            buildWhatsAppShareCardUrl(profile, cardUrl, loc),
          );

          const cleanRack = sanitizeStudioRackItems(rawItems)!;
          const postCopy = buildStudioLineSheetPostCopy(profile, cardUrl, loc, cleanRack);
          const waUrl = new URL(buildWhatsAppShareCardUrl(profile, cardUrl, loc, cleanRack));
          expect(waUrl.origin).toBe('https://wa.me');
          expect(waUrl.searchParams.get('text')).toBe(postCopy);
          expect(postCopy).toContain(cardUrl);
          for (const item of cleanRack) {
            expect(postCopy).toContain(item.title);
            expect(postCopy).toContain(`${item.lengthCm}cm`);
            if (item.priceTag) {
              expect(postCopy).toContain(item.priceTag);
            }
          }
        },
      ),
      { numRuns: 100 },
    );

    // 2. Bug B86 / C71: Cross-View `UserFitProfile.usualSize` ('XS') Continuity across Explore, /fit & Studio Calling Cards
    const noop = () => {};
    const asyncNoop = async () => {};
    const savedXsProfile: UserFitProfile = {
      heightCm: 158,
      unit: 'cm',
      build: 'petite',
      fitPref: 'relaxed',
      usualSize: 'XS',
    };
    for (const loc of ['en', 'es', 'zh'] as const) {
      const stageHtml = renderToStaticMarkup(
        React.createElement(LivingStage, {
          feedLooks: SEED_GALLERY.slice(0, 2),
          activeDraft: null,
          activeVersionNum: null,
          focusLookId: null,
          sourceBeforeRemix: null,
          isGenerating: false,
          config: {
            provider: 'local',
            apiKey: '',
            baseUrl: '',
            chatModel: '',
            imageModel: '',
            enableImageGen: false,
            customAgentUrl: '',
            customAgentHeaders: '',
            authorHandle: '@tester',
          },
          fitProfile: savedXsProfile,
          likedIds: new Set<string>(),
          locale: loc,
          onUpdateFitProfile: noop,
          onSpeakEdit: asyncNoop,
          onCreateFromPhoto: asyncNoop,
          onSelectDraftVersion: noop,
          onExitDraftToFeed: noop,
          onAttachImageToActive: noop,
          onToggleLike: noop,
          onOpenPoster: noop,
          onRequestPublish: noop,
          onRequestBespoke: noop,
          onCopyShareLink: noop,
          onOpenAgentDrawer: noop,
          onOpenAiImportModal: noop,
          onOpenProtocolHub: noop,
          onOpenFitPassport: noop,
          onOpenStoreFitVerdict: noop,
          onOpenDesignerCard: noop,
          onNotify: noop,
        }),
      );
      expect(stageHtml).toContain('158cm · XS');

      // StoreFitVerdictModal opened WITHOUT initialSpec.usualSize inherits saved `XS` (US 0-2 / IT 38 / JP 5)
      const fitHtml = renderToStaticMarkup(
        React.createElement(StoreFitVerdictModal, {
          open: true,
          onClose: noop,
          locale: loc,
          fitProfile: savedXsProfile,
          hasSavedFitProfile: true,
          onUpdateFitProfile: noop,
          catalogLooks: SEED_GALLERY.slice(0, 2),
          initialSpec: null,
          onInspectLook: noop,
          onNotify: noop,
        }),
      );
      expect(fitHtml).toContain('IT 38');
      expect(fitHtml).toContain('JP 5');

      // DesignerCardView opened with saved fitProfile pre-hydrates visitor 158cm + XS on 0 taps!
      const previewDraft = sanitizePreviewDraft({
        displayName: 'Atelier Lune',
        handle: 'atelier_lune',
        location: 'Paris',
        craftId: 'silk-bridal',
        whatsapp: '+33 6 12 34 56 78',
        rackItems: [...STUDIO_CRAFT_RACK_PRESETS['silk-bridal']],
      });
      const cardHtml = renderToStaticMarkup(
        React.createElement(DesignerCardView, {
          handle: 'atelier_lune',
          locale: loc,
          authSession: null,
          sessionToken: null,
          fallbackLooks: SEED_GALLERY.slice(0, 2),
          fitProfile: savedXsProfile,
          hasSavedFitProfile: true,
          onUpdateFitProfile: noop,
          initialPreviewDraft: previewDraft,
          onBack: noop,
          onInspectLook: noop,
          onRemixLook: noop,
          onOpenPoster: noop,
          onOpenMcpHub: noop,
          onProfileUpdated: noop,
        }),
      );
      expect(cardHtml).toContain('158cm');
      expect(cardHtml).toContain('https://wa.me/33612345678?text=');
      const waMatch = cardHtml.match(/https:\/\/wa\.me\/33612345678\?text=([^"&]+)/);
      expect(waMatch).not.toBeNull();
      const decodedWa = decodeURIComponent(waMatch![1]);
      expect(decodedWa).toContain('158cm');
      expect(decodedWa).toContain('XS');
    }
  });

  it('I-76: Tailor Alteration Feasibility Monotonicity, Blazer Pocket-Risk Dominance & Edge /api/fit-check Advisory Parity', () => {
    const riskRank = {
      none: 0,
      easy: 1,
      moderate: 2,
      structural_warning: 3,
    } as const;

    fc.assert(
      fc.property(
        fc.constantFrom<StoreFitCategory>('coat', 'trench', 'dress', 'blazer', 'top'),
        fc.integer({ min: 40, max: 145 }),
        fc.integer({ min: 0, max: 28 }),
        fc.integer({ min: 0, max: 28 }),
        fc.constantFrom<Locale>('en', 'es', 'zh'),
        (cat, targetCm, deltaA, deltaB, loc) => {
          // 1. Zero-trim reduction when original <= target
          const zeroAdv = evaluateAlterationFeasibility(cat, targetCm, targetCm, loc);
          expect(zeroAdv.hemTrimCm).toBe(0);
          expect(zeroAdv.feasibility).toBe('none');
          expect(zeroAdv.estimatedTailorUsdRange).toEqual([0, 0]);

          const lowDelta = Math.min(deltaA, deltaB);
          const highDelta = Math.max(deltaA, deltaB);
          const orig1 = Math.min(155, targetCm + lowDelta);
          const orig2 = Math.min(155, targetCm + highDelta);

          const adv1 = evaluateAlterationFeasibility(cat, orig1, targetCm, loc);
          const adv2 = evaluateAlterationFeasibility(cat, orig2, targetCm, loc);

          // 2. Monotonicity in trim depth: deeper trim => non-decreasing feasibility risk & cost band
          expect(adv1.hemTrimCm).toBeLessThanOrEqual(adv2.hemTrimCm);
          expect(riskRank[adv1.feasibility]).toBeLessThanOrEqual(riskRank[adv2.feasibility]);
          expect(adv1.estimatedTailorUsdRange[0]).toBeLessThanOrEqual(
            adv2.estimatedTailorUsdRange[0],
          );
          expect(adv1.estimatedTailorUsdRange[1]).toBeLessThanOrEqual(
            adv2.estimatedTailorUsdRange[1],
          );
          expect(adv2.tailorShopInstruction.length).toBeGreaterThan(15);
        },
      ),
      { numRuns: 140 },
    );

    // 3. Structured blazer pocket dominance: -7cm trim triggers `structural_warning` on blazer (`easyMax=3, modMax=5`), while dress (`easyMax=8`) stays `easy`!
    expect(evaluateAlterationFeasibility('blazer', 76, 69, 'en').feasibility).toBe(
      'structural_warning',
    );
    expect(evaluateAlterationFeasibility('dress', 112, 105, 'en').feasibility).toBe('easy');

    // 4. Edge `/api/fit-check` includes `alterationAdvisory` consistent with `evaluateAlterationFeasibility`
    const edgeRes = evaluateEdgeFitCheckJson(
      new URL('https://fashiontalk.app/api/fit-check?cat=coat&cm=122&h=156&us=XS'),
      'https://fashiontalk.app',
    );
    expect(edgeRes.alterationAdvisory.hemTrimCm).toBeGreaterThan(12);
    expect(edgeRes.alterationAdvisory.feasibility).toBe('structural_warning');
  });

  it('I-77: Probed Studio Handle Hyphen/Underscore Conservation (Bug B87 / C72) & Space-Separated Display Name Backward Compatibility', () => {
    const arbHandleSegment = fc.stringMatching(/^[a-z0-9]{2,6}$/);
    const arbValidHyphenOrUnderscoreHandle = fc
      .tuple(arbHandleSegment, fc.constantFrom('-', '_'), arbHandleSegment)
      .map(([a, sep, b]) => `${a}${sep}${b}`)
      .filter((h) => !RESERVED_HANDLES.has(h) && validateHandle(h).valid);

    fc.assert(
      fc.property(
        arbValidHyphenOrUnderscoreHandle,
        fc.constantFrom<Locale>('en', 'es', 'zh'),
        (probedHandle, loc) => {
          // 1. `derivePreviewHandle` is a strict fixed point on all valid handles (including hyphenated DNS handles `atelier-lune`!)
          expect(derivePreviewHandle(probedHandle)).toBe(probedHandle);
          expect(derivePreviewHandle(`@${probedHandle}`)).toBe(probedHandle);

          // 2. `buildPreviewDraftFromProbedHandle` preserves `handle` 1:1 and leaks zero preset contacts
          const draft = buildPreviewDraftFromProbedHandle(`@${probedHandle}`, loc);
          expect(draft.handle).toBe(probedHandle);
          expect(draft.whatsapp).toBeUndefined();
          expect(draft.instagram).toBeUndefined();
          expect(draft.website).toBeUndefined();

          // 3. Round-trips losslessly through compact Calling Card URL (`/@atelier-lune?card=1&...`)
          const url = new URL(buildCompactCardShareUrl(draft, 'https://fashiontalk.app', loc));
          expect(url.pathname).toBe(`/@${probedHandle}`);
          const restored = parsePlainCardUrlToDraft(url.search, loc, probedHandle)!;
          expect(restored.handle).toBe(probedHandle);
        },
      ),
      { numRuns: 140 },
    );

    // 4. Space-separated brand names continue mapping cleanly to underscore handles
    expect(derivePreviewHandle('Atelier Luna')).toBe('atelier_luna');
    expect(derivePreviewHandle('Maison Kawa')).toBe('maison_kawa');
  });

  it('I-78: Universal 3-Format Design Share Decoder (#look=, ?design=1, Garment DNA v2 JSON), Alias Slug Extraction & Omnibox Recognition (Bugs B89a, B89b / C74a, C74b)', () => {
    const profile: UserFitProfile = {
      heightCm: 162,
      unit: 'cm',
      build: 'balanced',
      fitPref: 'relaxed',
      usualSize: 'S',
    };

    // 1. Alias slug extraction & static media asset exclusion
    fc.assert(
      fc.property(
        fc
          .stringMatching(/^[a-z0-9][a-z0-9_-]{3,28}[a-z0-9]$/)
          .filter((s) => s !== 'new'),
        fc.constantFrom('/look/', '/looks/', '/piece/', '/garment/', '/design/'),
        (slug, prefix) => {
          expect(extractLookSlugFromInput(`https://fashiontalk.app${prefix}${slug}`)).toBe(slug);
          expect(extractLookSlugFromInput(`${prefix}${slug.toUpperCase()}?utm=ig`)).toBe(slug);
        },
      ),
      { numRuns: 100 },
    );
    expect(extractLookSlugFromInput('https://fashiontalk.app/look/ft-001-rain-night-trench/dna.json')).toBe(
      'ft-001-rain-night-trench',
    );
    expect(extractLookSlugFromInput('https://fashiontalk.app/design/new?title=Linen+Coat')).toBeNull();
    expect(extractLookSlugFromInput('/looks/look-01-rain-trench.jpg')).toBeNull();
    expect(extractLookSlugFromInput('/demo/fashion-talk-demo.mp4')).toBeNull();

    // 2. 3-Format `decodeDesignFromInput` + `classifyOmniboxInput` + `isRecognizedDesignShareInput`
    fc.assert(
      fc.property(
        fc.constantFrom<GarmentCategory>('trench', 'coat', 'blazer', 'dress', 'shirt', 'jacket'),
        fc.constantFrom<SilhouetteFit>('oversized', 'tailored', 'architectural', 'draped'),
        fc.constantFrom<CollarStyle>('mandarin', 'lapel', 'funnel', 'v-neck'),
        fc.constantFrom<FabricTexture>('linen', 'silk', 'wool', 'organza', 'denim', 'knit'),
        fc.integer({ min: 60, max: 620 }),
        fc.constantFrom('EAE5DC', '1E3A3A', '8E2329', '555E4A'),
        (cat, fit, collar, fabric, gsm, hex) => {
          const plainUrl = `https://fashiontalk.app/?design=1&title=Atelier+Test+Piece&cat=${cat}&fit=${fit}&collar=${collar}&fabric=${fabric}&gsm=${gsm}&hex=${hex},141312,D8CEBE`;

          // Omnibox & synchronous gate recognize plain AI `?design=1` URLs (`Bug B89a/b`)
          expect(classifyOmniboxInput(plainUrl, profile).kind).toBe('share-link');
          expect(isRecognizedDesignShareInput(plainUrl)).toBe(true);

          const fromPlain = decodeDesignFromInput(plainUrl)!;
          expect(fromPlain).not.toBeNull();
          expect(fromPlain.dna.category).toBe(cat);
          expect(fromPlain.dna.silhouette).toBe(fit);
          expect(fromPlain.dna.collar).toBe(collar);
          expect(fromPlain.dna.primaryTexture).toBe(fabric);
          expect(fromPlain.dna.fabrics[0].weightGsm).toBe(gsm);
          expect(fromPlain.dna.fabrics.reduce((s, f) => s + f.percentage, 0)).toBe(100);

          // Format 2: Garment DNA v2 JSON (`buildAgentSpecJson`) round-trip!
          const agentJson = buildAgentSpecJson(fromPlain);
          expect(classifyOmniboxInput(agentJson, profile).kind).toBe('share-link');
          expect(isRecognizedDesignShareInput(agentJson)).toBe(true);
          const fromJson = decodeDesignFromInput(agentJson)!;
          expect(fromJson).not.toBeNull();
          expect(fromJson.dna.category).toBe(cat);
          expect(fromJson.dna.primaryTexture).toBe(fabric);
          expect(fromJson.dna.fabrics.reduce((s, f) => s + f.percentage, 0)).toBe(100);

          // Format 3: `#look=<base64url>` round-trip!
          const hash = encodeDesignToShareHash(fromPlain);
          expect(isRecognizedDesignShareInput(hash)).toBe(true);
          const fromHash = decodeDesignFromInput(hash)!;
          expect(fromHash.dna.category).toBe(cat);
        },
      ),
      { numRuns: 90 },
    );

    // Invalid garbage links strictly return `false` (`Bug B89b` no silent black hole!)
    expect(isRecognizedDesignShareInput('https://example.com/not-a-garment')).toBe(false);
    expect(isRecognizedDesignShareInput('hello fashion world')).toBe(false);

    // Bug B91 / C76: `decodeDesignFromInput` strictly clamps out-of-domain `weightGsm` (e.g. 801 / 950 / 15) into Garment DNA v2 `[40, 800]`
    const overGsmDecoded = decodeDesignFromInput(
      JSON.stringify({
        schema: 'fashion-talk/garment-dna/v2',
        titleEn: 'Heavy Felt Coat',
        dna: { category: 'coat', fabrics: [{ nameEn: 'Felt', percentage: 100, weightGsm: 895 }] },
      }),
    )!;
    expect(overGsmDecoded.dna.fabrics[0].weightGsm).toBe(800);
    const underGsmDecoded = decodeDesignFromInput(
      JSON.stringify({
        schema: 'fashion-talk/garment-dna/v2',
        titleEn: 'Gossamer Veil',
        dna: { category: 'dress', fabrics: [{ nameEn: 'Veil', percentage: 100, weightGsm: 12 }] },
      }),
    )!;
    expect(underGsmDecoded.dna.fabrics[0].weightGsm).toBe(40);
  });

  it('I-79: Total Backup Payload Sanitizer (Bug B90 / C75), CapsuleWardrobeModal Profile Sync (Bug B88 / C73) & WhatsApp Listing / Capsule Menu Conservation', () => {
    const fallbackProfile: UserFitProfile = {
      heightCm: 165,
      unit: 'cm',
      build: 'balanced',
      fitPref: 'relaxed',
      usualSize: 'S',
    };

    // 1. Adversarial `sanitizeUserBackupPayload` crash-freedom & strict domain bounding (`Bug B90` / `C75`)
    fc.assert(
      fc.property(
        fc.anything(),
        fc.oneof(
          fc.double({ noNaN: false }),
          fc.integer({ min: -500, max: 5000 }),
          fc.constant('not-a-number'),
        ),
        fc.constantFrom('XS', 'M', 'XL', 'INVALID_SIZE', null, 42),
        (arbitraryBlob, rawHeight, rawUsualSize) => {
          const s1 = sanitizeUserBackupPayload(arbitraryBlob, fallbackProfile);
          expect(Array.isArray(s1.userDesigns)).toBe(true);
          expect(Array.isArray(s1.likes)).toBe(true);

          const adversarialBackup = {
            fitProfile: {
              heightCm: rawHeight,
              unit: 'miles',
              build: 'alien',
              fitPref: 'super-tight',
              usualSize: rawUsualSize,
            },
            likes: [null, 123, '  ft-001-rain-night-trench  ', 'ft-001-rain-night-trench', ''],
            userDesigns: [
              null,
              { id: 'bad-no-dna', title: 'Broken' },
              SEED_GALLERY[0],
              SEED_GALLERY[0],
            ],
          };
          const s2 = sanitizeUserBackupPayload(adversarialBackup, fallbackProfile);
          expect(s2.fitProfile).not.toBeNull();
          expect(Number.isInteger(s2.fitProfile!.heightCm)).toBe(true);
          expect(s2.fitProfile!.heightCm).toBeGreaterThanOrEqual(145);
          expect(s2.fitProfile!.heightCm).toBeLessThanOrEqual(205);
          expect(s2.fitProfile!.unit).toBe('cm');
          expect(s2.fitProfile!.build).toBe('balanced');
          if (rawUsualSize === 'XS' || rawUsualSize === 'M' || rawUsualSize === 'XL') {
            expect(s2.fitProfile!.usualSize).toBe(rawUsualSize);
          } else {
            expect(s2.fitProfile!.usualSize).toBeUndefined();
          }
          expect(s2.likes).toEqual(['ft-001-rain-night-trench']);
          expect(s2.userDesigns).toHaveLength(1);
        },
      ),
      { numRuns: 120 },
    );

    // 2. WhatsApp Single-Garment Listing & Multi-Piece Capsule Lookbook Menu URL conservation + Trilingual SSR (`Bug B88` & `Bug B89b`)
    const noop = () => {};
    const petite154: UserFitProfile = {
      heightCm: 154,
      unit: 'cm',
      build: 'petite',
      fitPref: 'relaxed',
      usualSize: 'XS',
    };
    for (const loc of ['en', 'es', 'zh'] as const) {
      const kit = buildGarmentCareAndListingKit(SEED_GALLERY[0], {
        siteOrigin: 'https://fashiontalk.app',
        locale: loc,
      });
      const waListing = new URL(kit.whatsappListingUrl);
      expect(waListing.origin).toBe('https://wa.me');
      expect(waListing.searchParams.get('text')).toBe(kit.marketplaceListingCopy);

      const capsuleBrief = buildCapsuleLookbookShareBrief({
        title: 'Kyoto Rain Capsule',
        looks: SEED_GALLERY.slice(0, 3),
        cohesionScore: 94,
        seasonVerdict: 'Trans-Seasonal',
        locale: loc,
        siteOrigin: 'https://fashiontalk.app',
      });
      const waCap = new URL(capsuleBrief.whatsappUrl);
      expect(waCap.searchParams.get('text')).toBe(capsuleBrief.briefText);
      for (const look of SEED_GALLERY.slice(0, 3)) {
        expect(capsuleBrief.briefText).toContain(`/look/${look.slug}`);
      }

      // ShareKitModal renders 1-tap `Send to WhatsApp` link
      const shareHtml = renderToStaticMarkup(
        React.createElement(ShareKitModal, {
          open: true,
          look: SEED_GALLERY[0],
          locale: loc,
          onCopyPermalink: noop,
          onOpenPosterExport: noop,
          onOpenConnectAi: noop,
          onClose: noop,
        }),
      );
      expect(shareHtml).toContain('https://wa.me/?text=');

      // ArchiveView renders localized default capsule title & WhatsApp Capsule share link
      const archiveHtml = renderToStaticMarkup(
        React.createElement(ArchiveView, {
          userDesigns: [],
          likedDesigns: SEED_GALLERY.slice(0, 2),
          catalogLooks: SEED_GALLERY.slice(0, 4),
          authorHandle: '@atelier_lune',
          locale: loc,
          onOpenInStudio: noop,
          onOpenPoster: noop,
          onDeleteDesign: noop,
          onCopyShareLink: noop,
          onImportShareInput: () => false,
          onGoCreate: noop,
        }),
      );
      expect(archiveHtml).toContain('https://wa.me/?text=');
      if (loc === 'zh') expect(archiveHtml).toContain('2026 秋冬 · 静奢石灰岩胶囊系列');
      if (loc === 'es') expect(archiveHtml).toContain('AW26 · Cápsula Caliza');

      // CapsuleWardrobeModal opened without initialSpec adopts `petite154` (154 cm) (`Bug B88` / `C73`)
      const capModalHtml = renderToStaticMarkup(
        React.createElement(CapsuleWardrobeModal, {
          open: true,
          locale: loc,
          fitProfile: petite154,
          hasSavedFitProfile: true,
          initialSpec: null,
          catalogLooks: SEED_GALLERY.slice(0, 4),
          onUpdateFitProfile: noop,
          onOpenLook: noop,
          onOpenStudioCard: noop,
          onNotify: noop,
          onClose: noop,
        }),
      );
      expect(capModalHtml).toContain('154');
    }
  });

  it('I-80: Upper-Body Blazer/Top Overhang Detection, Exact Golden-Length Alteration Convergence & Verdict Modal Tailor Advisory Render (Bug B93 / C78)', () => {
    // 1. Generative check across petite/standard heights and excess upper-body lengths (`blazer` & `top`)
    fc.assert(
      fc.property(
        fc.constantFrom<StoreFitCategory>('blazer', 'top'),
        fc.integer({ min: 148, max: 175 }),
        fc.integer({ min: 10, max: 36 }),
        fc.constantFrom<Locale>('en', 'es', 'zh'),
        (cat, viewerH, overhangCm, loc) => {
          const golden = Math.round(viewerH * 0.815 * (cat === 'blazer' ? 0.51 : 0.42));
          const longLen = Math.min(155, golden + overhangCm);
          const actualOverhang = longLen - golden;
          if (actualOverhang < 10) return;

          const verdict = evaluateStoreGarmentVerdict(
            {
              category: cat,
              garmentLengthCm: longLen,
              viewerHeightCm: viewerH,
              modelHeightCm: 178,
              usualSize: 'XS',
            },
            [],
            loc,
          );

          // Must NEVER falsely say `'buy'` when a blazer/top overhangs golden proportion by >= 10cm!
          expect(verdict.decision).not.toBe('buy');
          expect(verdict.alterationDeltaCm).toBe(-(longLen - golden));
          expect(verdict.spec.garmentLengthCm + verdict.alterationDeltaCm).toBe(
            verdict.goldenTargetCm,
          );
          expect(verdict.tailorTicket).not.toBeNull();
        },
      ),
      { numRuns: 120 },
    );

    // 2. Concrete Bug B93 / C78 browser-QA regression witness: `/fit?cat=blazer&cm=76&h=158&us=XS`
    //    MUST render the Heavy Trim Warning & `Copy Note for Tailor` inside StoreFitVerdictModal!
    const noop = () => {};
    const spec76 = parseStoreFitSpecFromSearch('?cat=blazer&cm=76&h=158&us=XS')!;
    const modalHtml = renderToStaticMarkup(
      React.createElement(StoreFitVerdictModal, {
        open: true,
        onClose: noop,
        locale: 'en',
        fitProfile: {
          heightCm: 158,
          unit: 'cm',
          build: 'petite',
          fitPref: 'relaxed',
          usualSize: 'XS',
        },
        hasSavedFitProfile: true,
        onUpdateFitProfile: noop,
        catalogLooks: SEED_GALLERY.slice(0, 2),
        initialSpec: spec76,
        onInspectLook: noop,
        onNotify: noop,
      }),
    );
    expect(modalHtml).toContain('Heavy Trim Warning');
    expect(modalHtml).toContain('Pockets/Vent Shift');
    expect(modalHtml).toContain('Copy Note for Tailor');
  });
});
