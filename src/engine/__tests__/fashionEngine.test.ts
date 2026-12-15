import { describe, expect, it } from 'vitest';
import {
  buildCandidateHandleSuggestions,
  normalizeHandle,
  validateHandle,
} from '../../../convex/authCrypto';
import {
  evaluateStripeWebhookDecision,
  inspectCustomerCrossBusinessIsolation,
  sanitizeStripePaymentLinkForEnv,
  STRIPE_COMMERCE_CATALOG,
  validatePortalConfigurationForEnv,
  verifyBoundStudioProSubscriptionOnStripe,
} from '../../../convex/billingRules';
import {
  AI_SHOWCASE_CASES,
  buildAiCreationAndMarketingPlaybook,
} from '../../data/aiShowcaseCases';
import { CREATOR_CONFIG, decorateStripeCheckoutUrl, MEDIA_CONFIG } from '../../config/creator';
import { buildGarmentSvgMarkup } from '../../components/GarmentIllustration';
import {
  EDITORIAL_ISSUES,
  filterLooksByEditorialIssue,
  localizeEditorialIssue,
} from '../../data/editorialIssues';
import {
  buildReadableBioTemplates,
  getLocalizedDesignerBio,
  getLocalizedTitle,
  getLocalizedVoiceQuote,
} from '../../data/lookLocalization';
import {
  buildSampleRoomRfqBrief,
  matchSampleRoomsForGarment,
} from '../../data/sampleRooms';
import { SEED_GALLERY } from '../../data/seedGallery';
import { AI_DEMO_PACKETS, computeGarmentDiff, parseAiPacketToDesign } from '../aiPacketParser';
import {
  buildStudioBioCopy,
  buildStudioShopifyScriptTag,
  buildStudioStoreEmbedCode,
  buildStudioVCard,
  CALLING_CARD_THEMES,
  extractStudioSignaturePalette,
} from '../callingCardKit';
import {
  buildCardPreviewShareUrl,
  buildCursorOneClickMcpDeepLink,
  buildDirectBuyerDmFitKit,
  buildShopifyCustomLiquidSnippet,
  buildStudioMarketingLaunchPost,
  decodeCardPreviewToken,
  derivePreviewHandle,
  draftToDesignerProfile,
  encodeCardPreviewToken,
} from '../cardPreviewCodec';
import { computeIdealGsmWindow, recommendClimateCapsule } from '../climateStylist';
import { trimDesignsForLocalStorageBudget } from '../clientStorageGuard';
import { computeFallbackStudioRoiSummary } from '../convexBridge';
import { buildProductionCutSheet, cmToInches, exportCutSheetMarkdown } from '../cutSheetEngine';
import { buildDesignCritiqueReport } from '../designCritiqueEngine';
import {
  buildCombinedTechFlatSvg,
  buildGarmentPatternDxf,
} from '../dxfPatternExporter';
import { applyPerimeterBackgroundMatte } from '../garmentCutout';
import {
  assignPreCutHemBlock,
  buildBackerPreviewSlot,
  resolveMicroBatchForDesign,
} from '../microBatchEngine';
import {
  buildVirtualTryOnPromptPack,
  computeTryOnOverlayGeometry,
} from '../virtualTryOnBridge';
import {
  buildChineseImagePromptFromDNA,
  COUTURE_MUSE_DICE,
  parseVoiceDesign,
} from '../fashionNlu';
import {
  buildBespokeSpecText,
  cmToFeetInches,
  evaluateGarmentFit,
  extractFitProfileFromUtterance,
} from '../fitPhysics';
import { getGarmentAnatomyPins } from '../garmentHotspots';
import { extractDominantPaletteFromRgba } from '../imageOptimizer';
import { analyzeCapsuleCohesion, composeCompleteOutfits } from '../outfitComposer';
import { resolveFaultTolerantRoute, sanitizeExternalHref } from '../routeResolver';
import {
  buildAgentSpecJson,
  buildSocialCaption,
  buildTechPackMarkdown,
  decodeDesignFromInput,
  encodeDesignToShareHash,
  extractLookSlugFromInput,
} from '../shareCodec';
import { getVisualProvenance, rankRecommendedStudios } from '../studioRecommender';
import { toThumbnailUrl } from '../swrCache';
import {
  computeGarmentStageMat,
  getContextualSparks,
  resolveArtDirectionVisual,
} from '../visualDirector';

describe('Fashion Talk NLU & Iterative Refinement', () => {
  it('parses Chinese Neo-Chinese trench brief into structured DNA', () => {
    const res = parseVoiceDesign(
      '一件雨夜墨青色的新中式解构风衣，重磅真丝拼接半透明欧根纱，宋代立领加手工盘扣和长腰带',
      null,
      'zh',
    );
    expect(res.dna.category).toBe('trench');
    expect(res.dna.collar).toBe('mandarin');
    expect(res.dna.primaryTexture).toBe('organza');
    expect(res.dna.details).toContain('frog-buttons');
    expect(res.dna.details).toContain('belt');
    expect(res.dna.palette[0].hex).toBe('#1E3A3A');
    expect(res.dna.imagePrompt).toContain('--ar 3:4');
  });

  it('preserves prior DNA and applies incremental voice refinements', () => {
    const v1 = parseVoiceDesign('燕麦色极简羊毛西装，立领', null, 'zh');
    expect(v1.dna.category).toBe('blazer');
    expect(v1.dna.collar).toBe('mandarin');

    const v2 = parseVoiceDesign('把袖子改宽成建筑大宽袖，加不对称金属拉链，改成短款', v1.dna, 'zh');
    expect(v2.dna.category).toBe('blazer');
    expect(v2.dna.sleeves).toBe('wide');
    expect(v2.dna.length).toBe('cropped');
    expect(v2.dna.details).toContain('zipper');
    expect(v2.diffSummary.length).toBeGreaterThanOrEqual(2);
  });

  it('parses English avant-garde dress brief accurately', () => {
    const res = parseVoiceDesign(
      'Sculptural glazed crimson sleeveless maxi dress with origami pleats and subtle geometric cutout',
      null,
      'en',
    );
    expect(res.dna.category).toBe('dress');
    expect(res.dna.sleeves).toBe('sleeveless');
    expect(res.dna.length).toBe('maxi');
    expect(res.dna.details).toContain('pleats');
    expect(res.dna.details).toContain('cutout');
    expect(res.dna.imagePrompt).toContain('sleeveless construction');
  });
});

describe('Visual Director & Zero-Backend Share Codecs', () => {
  it('resolves studio photography and contextual spoken sparks for any look', () => {
    const sample = SEED_GALLERY[0];
    const visOriginal = resolveArtDirectionVisual(sample);
    expect(visOriginal.imageUrl).toBe('/looks/look-01-rain-trench.jpg');
    expect(visOriginal.isNativeCustomImage).toBe(true);

    // Mutating to a crimson dress semantically selects a dress studio reference
    const mutated = parseVoiceDesign('深绯红无袖压褶长裙', sample.dna, 'zh');
    const visMutated = resolveArtDirectionVisual(
      { ...sample, customImageUrl: undefined, title: mutated.title, dna: mutated.dna },
      { forceMatchedPreview: true },
    );
    expect(visMutated.imageUrl).toMatch(/^\/looks\/look-/);
    expect(visMutated.isNativeCustomImage).toBe(false);

    const sparks = getContextualSparks(sample, 'zh');
    expect(sparks).toHaveLength(3);
  });

  it('round-trips a Unicode Chinese design via #look= hash cleanly', () => {
    const sample = SEED_GALLERY[0];
    const hash = encodeDesignToShareHash(sample);
    expect(hash.startsWith('#look=')).toBe(true);

    const decoded = decodeDesignFromInput(`https://fashiontalk.app/${hash}`);
    expect(decoded).not.toBeNull();
    expect(decoded?.title).toBe(sample.title);
    expect(decoded?.voiceQuote).toBe(sample.voiceQuote);
    expect(decoded?.dna.category).toBe(sample.dna.category);
    expect(decoded?.dna.palette[0].hex).toBe(sample.dna.palette[0].hex);
  });

  it('generates valid Tech Pack Markdown and Agent Protocol JSON', () => {
    const sample = SEED_GALLERY.find((s) => s.dna.category === 'jacket') ?? SEED_GALLERY[0];
    const md = buildTechPackMarkdown(sample);
    expect(md).toContain(sample.title);
    expect(md).toContain('Bill of Materials');

    const json = JSON.parse(buildAgentSpecJson(sample));
    expect(json.protocol).toBe('fashion-talk/v1');
    expect(json.dna.category).toBe('jacket');
  });

  it('renders valid front and back SVG couture flat-sketch markup for all 10 looks', () => {
    expect(SEED_GALLERY.length).toBe(10);
    for (const look of SEED_GALLERY) {
      expect(look.customImageUrl).toMatch(/^\/looks\/look-\d+/);
      const frontSvg = buildGarmentSvgMarkup(look.dna, `${look.id}-f`, { view: 'front' });
      const backSvg = buildGarmentSvgMarkup(look.dna, `${look.id}-b`, { view: 'back' });
      expect(frontSvg).toContain('FRONT PATTERN');
      expect(backSvg).toContain('BACK PATTERN');
    }
  });

  it('generates Chinese Jimeng/Doubao prompts and preserves palette names during refinement', () => {
    const sample = SEED_GALLERY[1]; // Glazed Crimson Dress
    const zhPrompt = buildChineseImagePromptFromDNA(sample.dna, sample.voiceQuote);
    expect(zhPrompt).toContain('高定时尚杂志');
    expect(COUTURE_MUSE_DICE.zh.length).toBeGreaterThanOrEqual(6);

    const refined = parseVoiceDesign('改成短款比例', sample.dna, 'zh');
    expect(refined.title).not.toContain('墨青');
    expect(refined.dna.length).toBe('cropped');
  });

  it('extracts /look/:slug permalinks and formats Xiaohongshu / X captions', () => {
    expect(extractLookSlugFromInput('https://fashiontalk.app/look/ft-001-rain-night-trench')).toBe(
      'ft-001-rain-night-trench',
    );
    expect(extractLookSlugFromInput('https://staging.fashiontalk.app/look/ft-009-ab12/')).toBe(
      'ft-009-ab12',
    );
    const captionZh = buildSocialCaption(SEED_GALLERY[0], 'zh');
    expect(captionZh).toContain('#FashionTalk');
    expect(captionZh).toContain(SEED_GALLERY[0].title);
  });

  it('prevents redundant contextual sparks, avoids duplicate title words, and weights color+texture shifts', () => {
    const silverPuffer = SEED_GALLERY.find((s) => s.issueCode === 'FT-010') ?? SEED_GALLERY[9];
    const sparks = getContextualSparks(silverPuffer, 'zh');
    expect(sparks).toHaveLength(3);
    expect(sparks.every((s) => !s.includes('银雾'))).toBe(true);

    // Shifting crimson dress to warm oat cashmere resolves to warm oat wool editorial shoot
    const crimsonDress = SEED_GALLERY.find((s) => s.dna.category === 'dress') ?? SEED_GALLERY[1];
    const shifted = parseVoiceDesign('换成温柔燕麦色羊绒，更适合秋天逛展', crimsonDress.dna, 'zh');
    const visShifted = resolveArtDirectionVisual({
      ...crimsonDress,
      customImageUrl: undefined,
      title: shifted.title,
      voiceQuote: '换成温柔燕麦色羊绒，更适合秋天逛展',
      dna: shifted.dna,
    });
    expect(visShifted.imageUrl).toBe('/looks/look-02-oat-blazer.jpg');

    // Architectural coat should never produce duplicated "建筑...建筑大衣"
    const archCoat = parseVoiceDesign('建筑雕塑银灰大衣', null, 'zh');
    expect(archCoat.title).not.toContain('建筑雕塑建筑大衣');
  });

  it('supports Spanish fashion NLU briefs, trilingual look localization, and subdomain handle validation', () => {
    const esBrief = parseVoiceDesign(
      'Una gabardina de seda color avena con cremallera y cinturón',
      null,
      'es',
    );
    expect(esBrief.dna.category).toBe('trench');
    expect(esBrief.dna.primaryTexture).toBe('silk');
    expect(esBrief.dna.details).toContain('zipper');
    expect(esBrief.dna.details).toContain('belt');
    expect(esBrief.directorReply).toContain('Gabardina');

    const esSparks = getContextualSparks(SEED_GALLERY[0], 'es');
    expect(esSparks).toHaveLength(3);

    expect(getLocalizedTitle(SEED_GALLERY[0], 'en')).toContain('Trench');
    expect(getLocalizedTitle(SEED_GALLERY[0], 'es')).toContain('Gabardina');
    expect(getLocalizedVoiceQuote(SEED_GALLERY[0], 'es')).toContain('Tokio');

    expect(normalizeHandle('@Elena_Voss ')).toBe('elena_voss');
    expect(validateHandle('elena-voss').valid).toBe(true);
    expect(validateHandle('staging').valid).toBe(false);
    expect(validateHandle('www').valid).toBe(false);
    expect(validateHandle('ab').valid).toBe(false);
  });

  it('evaluates garment fit physics, detects return risk on petite frames, and parses spoken height queries', () => {
    const maxiTrench = SEED_GALLERY[0]; // maxi trench
    const petiteFit = evaluateGarmentFit(
      maxiTrench,
      { heightCm: 156, unit: 'cm', build: 'petite', fitPref: 'tailored' },
      'en',
    );
    expect(petiteFit.recommendedSize).toBe('XS');
    expect(petiteFit.returnRisk).not.toBe('low');
    expect(petiteFit.watchOuts.length).toBeGreaterThan(0);
    expect(petiteFit.autoTailorPrompt).toBeTruthy();

    const tallFit = evaluateGarmentFit(
      maxiTrench,
      { heightCm: 176, unit: 'ft', build: 'balanced', fitPref: 'relaxed' },
      'en',
    );
    expect(tallFit.returnRisk).toBe('low');
    expect(cmToFeetInches(163)).toBe('5\'4"');

    // Plain-language spoken fit parsing in EN, ES, ZH
    const enQuery = extractFitProfileFromUtterance("I'm 5'4 with broad shoulders, will this fit me?");
    expect(enQuery.isFitQuestion).toBe(true);
    expect(enQuery.updates.heightCm).toBe(163);
    expect(enQuery.updates.build).toBe('broad');

    const esQuery = extractFitProfileFromUtterance('Mido 165cm, hombros anchos, me queda largo?');
    expect(esQuery.isFitQuestion).toBe(true);
    expect(esQuery.updates.heightCm).toBe(165);
    expect(esQuery.updates.build).toBe('broad');

    const zhQuery = extractFitProfileFromUtterance('我身高162肩宽，穿这件会显矮吗？');
    expect(zhQuery.isFitQuestion).toBe(true);
    expect(zhQuery.updates.heightCm).toBe(162);
    expect(zhQuery.updates.build).toBe('broad');

    // Garment cut prompts ("tailored oat blazer", "oversized linen shirt") must NEVER be hijacked as fit questions
    expect(extractFitProfileFromUtterance('tailored oat blazer with peak lapel').isFitQuestion).toBe(false);
    expect(extractFitProfileFromUtterance('oversized washed linen shirt').isFitQuestion).toBe(false);

    const spec = buildBespokeSpecText(
      maxiTrench,
      { heightCm: 156, unit: 'cm', build: 'petite', fitPref: 'tailored' },
      petiteFit,
    );
    expect(spec).toContain('BESPOKE ALTERATION');
    expect(spec).toContain('156 cm');
  });

  it('enforces reserved studio handles and global creator social links (@jayson_de_mars)', () => {
    expect(validateHandle('embed').valid).toBe(false);
    expect(validateHandle('fashiontalk').valid).toBe(false);
    expect(validateHandle('studio').valid).toBe(false);
    expect(validateHandle('atelier_paris').valid).toBe(true);

    const ids = CREATOR_CONFIG.links.map((l) => l.id);
    expect(ids).toEqual(['tiktok', 'x', 'instagram', 'facebook', 'github']);
    for (const social of CREATOR_CONFIG.links.filter((l) => l.id !== 'github')) {
      expect(social.handle).toBe('@jayson_de_mars');
      expect(social.url).toContain('jayson_de_mars');
    }
    expect(JSON.stringify(CREATOR_CONFIG.links).toLowerCase()).not.toContain('xiaohongshu');
  });

  it('locks garment silhouette photo during fabric/color voice remix and resolves fast thumbnails', () => {
    const plumDress = SEED_GALLERY.find((d) => d.dna.category === 'dress')!;
    const tailored = parseVoiceDesign('bone-white washed linen', plumDress.dna, 'en');
    expect(tailored.dna.category).toBe(plumDress.dna.category);
    const preservedUrl =
      plumDress.customImageUrl &&
      (!plumDress.customImageUrl.startsWith('/looks/') ||
        tailored.dna.category === plumDress.dna.category)
        ? plumDress.customImageUrl
        : undefined;
    const remixedLook = {
      ...plumDress,
      dna: tailored.dna,
      customImageUrl: preservedUrl,
      remixedFrom: {
        id: plumDress.id,
        title: plumDress.title,
        authorHandle: plumDress.authorHandle,
      },
      versions: [
        {
          version: 1,
          label: 'Original',
          promptQuote: plumDress.voiceQuote,
          dna: plumDress.dna,
          createdAt: plumDress.createdAt,
        },
        {
          version: 2,
          label: 'v2',
          promptQuote: 'bone-white washed linen',
          dna: tailored.dna,
          createdAt: plumDress.createdAt,
        },
      ],
    };
    const vis = resolveArtDirectionVisual(remixedLook);
    expect(vis.imageUrl).toBe(plumDress.customImageUrl);
    expect(vis.thumbnailUrl).toBe(toThumbnailUrl(plumDress.customImageUrl!));
    expect(vis.thumbnailUrl).toContain('/looks/thumbs/');
    expect(getVisualProvenance(remixedLook, 'en').label).toContain('Voice Remix · v2');

    // Explicit category change (dress -> tailored blazer) cleanly releases silhouette lock
    const toBlazer = parseVoiceDesign('tailored oat blazer with peak lapel', plumDress.dna, 'en');
    expect(toBlazer.dna.category).toBe('blazer');
    const visBlazer = resolveArtDirectionVisual({
      ...remixedLook,
      title: toBlazer.title,
      voiceQuote: 'tailored oat blazer with peak lapel',
      dna: toBlazer.dna,
      customImageUrl: undefined,
    });
    expect(visBlazer.imageUrl).toBe('/looks/look-02-oat-blazer.jpg');
  });

  it('ranks studios by fit compatibility, separates 0-look emerging studios, extracts palettes, and tags provenance', () => {
    const activeStudio = {
      id: 'u1',
      handle: 'lin_atelier',
      displayName: 'Lin Shen Atelier',
      bio: 'Neo-Eastern architectural tailoring',
      location: 'Tokyo',
      specialty: 'Neo-Eastern Outerwear',
      avatarHex: '#1F3A3D',
      availableForWork: true,
      mcpConnected: true,
      plan: 'free' as const,
      lookCount: 1,
      totalLikes: 148,
      previews: [
        {
          slug: 'ft-001',
          title: 'Trench',
          titleEn: 'Trench',
          issueCode: 'FT-001',
          imageUrl: '/looks/look-01-rain-trench.jpg',
          primaryHex: '#1F3A3D',
        },
      ],
    };
    const emptyStudio = {
      ...activeStudio,
      id: 'u2',
      handle: 'empty_qa_test',
      displayName: 'Empty Test',
      lookCount: 0,
      totalLikes: 0,
      previews: [],
    };

    const ranked = rankRecommendedStudios({
      designers: [emptyStudio, activeStudio],
      allLooks: SEED_GALLERY,
      likedIds: new Set([SEED_GALLERY[0].slug!]),
      fitProfile: { heightCm: 176, unit: 'cm', build: 'balanced', fitPref: 'relaxed' },
      locale: 'en',
    });

    expect(ranked.featured?.designer.handle).toBe('lin_atelier');
    expect(ranked.curated).toHaveLength(0);
    expect(ranked.emerging.map((e) => e.handle)).toEqual(['empty_qa_test']);
    expect(ranked.featured?.fitMatchAvg).toBeGreaterThanOrEqual(80);

    expect(getVisualProvenance(SEED_GALLERY[0], 'en').kind).toBe('curated_archive');
    expect(
      getVisualProvenance(
        { ...SEED_GALLERY[0], customImageUrl: 'data:image/webp;base64,abc', isCloudSynced: true },
        'en',
      ).kind,
    ).toBe('studio_original');
    expect(
      getVisualProvenance(
        {
          ...SEED_GALLERY[0],
          remixedFrom: { id: 'x', title: 'Trench', authorHandle: '@lin_atelier' },
        },
        'en',
      ).kind,
    ).toBe('voice_remix');

    const buf = new Uint8ClampedArray(16 * 16 * 4);
    for (let i = 0; i < buf.length; i += 4) {
      buf[i] = 31;
      buf[i + 1] = 58;
      buf[i + 2] = 61;
      buf[i + 3] = 255;
    }
    const palette = extractDominantPaletteFromRgba(buf, 16, 16);
    expect(palette).toHaveLength(3);
    expect(palette[0].hex).toMatch(/^#[0-9A-F]{6}$/);
  });

  it('composes complete height-tuned outfits, analyzes capsule cohesion, builds graded cut-sheets, and places 4 anatomy pins', () => {
    const heroTrench = SEED_GALLERY[0];
    const profile = { heightCm: 160, unit: 'cm' as const, build: 'petite' as const, fitPref: 'tailored' as const };
    const fit = evaluateGarmentFit(heroTrench, profile, 'en');

    const outfits = composeCompleteOutfits(heroTrench, profile, fit, 'en');
    expect(outfits).toHaveLength(3);
    expect(outfits[0].companions).toHaveLength(4);
    expect(outfits[0].paletteRatio.reduce((sum, p) => sum + p.pct, 0)).toBe(100);
    expect(outfits[0].proportionTip).toContain('160 cm');

    const cohesion = analyzeCapsuleCohesion(SEED_GALLERY.slice(0, 4), 'en');
    expect(cohesion.cohesionScore).toBeGreaterThanOrEqual(66);
    expect(cohesion.uniqueCategories).toBeGreaterThanOrEqual(3);
    expect(cohesion.maxGsm).toBeGreaterThanOrEqual(cohesion.minGsm);

    const cutSheet = buildProductionCutSheet(heroTrench, 'en');
    expect(cutSheet.estimatedShellMeters).toBeGreaterThan(2);
    expect(cutSheet.measurements.length).toBeGreaterThanOrEqual(4);
    expect(cutSheet.measurements[0].valuesCm.XL).toBeGreaterThan(cutSheet.measurements[0].valuesCm.XS);
    expect(cutSheet.bom.length).toBeGreaterThanOrEqual(2);
    expect(Number(cmToInches(100))).toBeCloseTo(39.4, 1);
    const md = exportCutSheetMarkdown(heroTrench, cutSheet, 'en');
    expect(md).toContain('PRODUCTION CUT-SHEET');
    expect(md).toContain('Graded Measurement Table');

    const pins = getGarmentAnatomyPins(heroTrench, profile, fit, 'en');
    expect(pins).toHaveLength(4);
    expect(pins.map((p) => p.id)).toEqual(['collar', 'fabric', 'silhouette', 'hem']);
    expect(pins.every((p) => p.actions.length >= 2)).toBe(true);
  });

  it('materializes Garment DNA JSON and natural-language AI prose and computes visual garment diffs', () => {
    // 1. Parse Claude Garment DNA v2 JSON packet
    const jsonParsed = parseAiPacketToDesign(AI_DEMO_PACKETS[0].payload, '@jayson_de_mars', 'en');
    expect(jsonParsed).not.toBeNull();
    expect(jsonParsed!.sourceKind).toBe('garment_dna_json');
    expect(jsonParsed!.design.dna.category).toBe('trench');
    expect(jsonParsed!.design.dna.collar).toBe('mandarin');

    // 2. Parse ChatGPT natural-language prose + hex codes
    const proseParsed = parseAiPacketToDesign(AI_DEMO_PACKETS[1].payload, '@jayson_de_mars', 'en');
    expect(proseParsed).not.toBeNull();
    expect(proseParsed!.sourceKind).toBe('ai_prose');
    expect(proseParsed!.design.dna.category).toBe('blazer');
    expect(proseParsed!.design.dna.palette[0].hex).toBe('#D8CEBD');

    // 3. Compute GitHub-style Visual Garment Diff between two versions
    const diff = computeGarmentDiff(jsonParsed!.design.dna, proseParsed!.design.dna, 'en');
    expect(diff.some((d) => d.field === 'category' && d.after === 'blazer')).toBe(true);
    expect(diff.some((d) => d.field === 'palette')).toBe(true);
  });

  it('generates studio signature palettes, vCard 3.0 contacts, bio copy, and Shopify fit embeds', () => {
    const profile = {
      id: 'studio-1',
      handle: 'lin_atelier',
      displayName: 'Lin Shen Atelier',
      bio: 'Neo-Eastern architectural outerwear.',
      location: 'Tokyo / Shanghai',
      specialty: 'Architectural Outerwear',
      avatarHex: '#1F3A3D',
      cardTheme: 'ivory' as const,
      instagram: '@lin_atelier',
      availableForWork: true,
      mcpConnected: true,
      plan: 'pro' as const,
    };

    const swatches = extractStudioSignaturePalette(profile, SEED_GALLERY.slice(0, 3));
    expect(swatches.length).toBeGreaterThanOrEqual(3);
    expect(swatches.length).toBeLessThanOrEqual(5);
    expect(swatches[0].hex).toMatch(/^#[0-9A-F]{6}$/);

    const vcf = buildStudioVCard(profile, 'https://fashiontalk.app', 'en');
    expect(vcf).toContain('BEGIN:VCARD');
    expect(vcf).toContain('VERSION:3.0');
    expect(vcf).toContain('FN:Lin Shen Atelier');
    expect(vcf).toContain('URL;TYPE=WORK:https://fashiontalk.app/@lin_atelier');
    expect(vcf).toContain('END:VCARD');

    const bioZh = buildStudioBioCopy(profile, 'https://fashiontalk.app', 'zh');
    expect(bioZh).toContain('https://fashiontalk.app/@lin_atelier');
    expect(bioZh).toContain('开放定制');

    const embed = buildStudioStoreEmbedCode(profile, SEED_GALLERY[0], 'https://fashiontalk.app');
    expect(embed).toContain('<iframe');
    expect(embed).toContain('https://fashiontalk.app/embed/look/ft-001-rain-night-trench');

    expect(Object.keys(CALLING_CARD_THEMES)).toEqual(['ivory', 'noir', 'linen']);
  });

  it('normalizes fault-tolerant routes, sanitizes external URLs, adapts museum stage mats, and builds AI critique prompts', () => {
    // 1. Fault-tolerant route resolution
    expect(resolveFaultTolerantRoute('/@Mira_Studio/')).toEqual({
      kind: 'designer-card',
      handle: 'mira_studio',
    });
    expect(resolveFaultTolerantRoute('/studio/@Lin_Atelier/')).toEqual({
      kind: 'designer-card',
      handle: 'lin_atelier',
    });
    expect(resolveFaultTolerantRoute('/piece/FT-001-RAIN-NIGHT-TRENCH/')).toEqual({
      kind: 'look',
      slug: 'ft-001-rain-night-trench',
    });
    expect(resolveFaultTolerantRoute('/studios')).toEqual({ kind: 'studios' });
    expect(resolveFaultTolerantRoute('/saved')).toEqual({ kind: 'saved' });
    expect(resolveFaultTolerantRoute('/support')).toEqual({ kind: 'support' });
    expect(resolveFaultTolerantRoute('/nonexistent/random-path')).toEqual({
      kind: 'unknown',
      rawPath: '/nonexistent/random-path',
    });

    // 2. XSS-safe external link sanitization
    expect(sanitizeExternalHref('javascript:alert(1)')).toBeNull();
    expect(sanitizeExternalHref('data:text/html,<h1>x</h1>')).toBeNull();
    expect(sanitizeExternalHref('mira.studio')).toBe('https://mira.studio');
    expect(sanitizeExternalHref('@mira_studio', 'https://instagram.com/')).toBe(
      'https://instagram.com/mira_studio',
    );

    // 3. Adaptive museum matting protects pale ivory & deep obsidian garments
    const paleMat = computeGarmentStageMat('#EAE5DA', 'stone');
    const darkMat = computeGarmentStageMat('#191A1C', 'darkroom');
    expect(paleMat.matBg).toBe('#DFDDD6');
    expect(darkMat.matBg).toBe('#25252B');

    // 4. Design Director Critique & Multi-Model Image Prompts
    const critique = buildDesignCritiqueReport(
      SEED_GALLERY[0],
      { heightCm: 158, unit: 'cm', build: 'petite', fitPref: 'relaxed' },
      'en',
    );
    expect(critique.nextIterations).toHaveLength(3);
    expect(critique.aiRenderPrompts.midjourneyFlux).toContain('--ar 3:4');
    expect(critique.aiRenderPrompts.chatgptNanoBanana).toContain('3:4');
    expect(critique.aiRenderPrompts.jimengDoubaoZh.length).toBeGreaterThan(20);
  });

  it('resolves /demo deep links and decorates Stripe Payment Links safely with @handle and email', () => {
    expect(resolveFaultTolerantRoute('/demo')).toEqual({ kind: 'demo' });
    expect(resolveFaultTolerantRoute('/', '?view=demo')).toEqual({ kind: 'demo' });

    const stripeUrl = decorateStripeCheckoutUrl('https://buy.stripe.com/test_studio_pro_123', {
      handle: '@Mira_Studio',
      email: 'mira@atelier.jp',
    });
    expect(stripeUrl).toBe(
      'https://buy.stripe.com/test_studio_pro_123?client_reference_id=mira_studio&prefilled_email=mira%40atelier.jp',
    );

    // Non-Stripe fallback URLs (e.g. GitHub Sponsors or X) remain untouched
    const githubUrl = decorateStripeCheckoutUrl('https://github.com/sponsors/great-jatsby', {
      handle: '@mira_studio',
      email: 'mira@atelier.jp',
    });
    expect(githubUrl).toBe('https://github.com/sponsors/great-jatsby');
  });

  it('filters V2.0 Editorial Issue Drops, removes perimeter backgrounds in 2D Cutout, and recommends Climate GSM capsules', () => {
    // 1. Editorial Issue Drops
    expect(EDITORIAL_ISSUES).toHaveLength(3);
    const issue1Looks = filterLooksByEditorialIssue(SEED_GALLERY, 'issue-01');
    expect(issue1Looks.length).toBeGreaterThanOrEqual(4);
    expect(issue1Looks.some((l) => l.slug === 'ft-001-rain-night-trench')).toBe(true);
    const zhIssue2 = localizeEditorialIssue(EDITORIAL_ISSUES[1], 'zh');
    expect(zhIssue2.behindTheSeam).toContain('180cm');

    // 2. Pure On-Device 2D Garment Cutout (16x16 synthetic canvas: light studio wall around dark ink-teal center garment)
    const w = 16;
    const h = 16;
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const isGarmentCenter = x >= 5 && x <= 10 && y >= 3 && y <= 12;
        rgba[idx] = isGarmentCenter ? 31 : 244;
        rgba[idx + 1] = isGarmentCenter ? 58 : 242;
        rgba[idx + 2] = isGarmentCenter ? 61 : 238;
        rgba[idx + 3] = 255;
      }
    }
    const transparentCut = applyPerimeterBackgroundMatte(rgba, w, h, {
      plate: 'transparent',
    });
    expect(transparentCut.removedRatio).toBeGreaterThan(0.45);
    // Corner pixel alpha becomes 0; center garment pixel remains opaque!
    expect(transparentCut.rgba[3]).toBe(0);
    const centerIdx = (8 * w + 8) * 4;
    expect(transparentCut.rgba[centerIdx + 3]).toBe(255);
    expect(transparentCut.rgba[centerIdx]).toBe(31);

    // 3. Weather & Climate GSM Capsule Stylist
    expect(computeIdealGsmWindow(5, 'wind')).toEqual([280, 560]);
    expect(computeIdealGsmWindow(28, 'humid')).toEqual([55, 195]);
    const summerCapsule = recommendClimateCapsule(SEED_GALLERY, 27, 'humid', 'en', 4);
    expect(summerCapsule.looks).toHaveLength(4);
    expect(summerCapsule.comfortScore).toBeGreaterThan(75);
    // Lightweight washed linen (155gsm) or sheer organza (62gsm) should lead warm humid recommendations
    expect(
      summerCapsule.looks.some(
        (l) => l.dna.primaryTexture === 'linen' || l.dna.primaryTexture === 'organza',
      ),
    ).toBe(true);
  });

  it('powers V2.5 Shopify SDK snippets, Return-Saved ROI, Low-MOQ Sample-Room RFQs, 2D/BYOK Virtual Try-On, and R2 Media Config', () => {
    const freeStudio = {
      id: 'u1',
      handle: 'lin_atelier',
      displayName: 'Lin Shen Atelier',
      bio: 'Neo-Eastern tailoring',
      location: 'Shanghai / Tokyo',
      specialty: 'Silk Trench',
      avatarHex: '#1F3A3D',
      availableForWork: true,
      mcpConnected: true,
      plan: 'free' as const,
    };
    const proStudio = { ...freeStudio, plan: 'pro' as const };

    const freeScript = buildStudioShopifyScriptTag(freeStudio, SEED_GALLERY[0], 'https://fashiontalk.app');
    expect(freeScript).toContain('https://fashiontalk.app/embed/fit-widget.js');
    expect(freeScript).toContain('data-look="ft-001-rain-night-trench"');
    expect(freeScript).not.toContain('data-white-label="true"');

    const proScript = buildStudioShopifyScriptTag(proStudio, SEED_GALLERY[0], 'https://fashiontalk.app');
    expect(proScript).toContain('data-white-label="true"');
    const proIframe = buildStudioStoreEmbedCode(proStudio, SEED_GALLERY[0], 'https://fashiontalk.app');
    expect(proIframe).toContain('?wl=1');

    // Return-rate ROI baseline summary
    const roi = computeFallbackStudioRoiSummary('lin_atelier', 3, 148, 2);
    expect(roi.fitChecks).toBeGreaterThan(20);
    expect(roi.highRiskIntercepted).toBeGreaterThan(4);
    expect(roi.estimatedSavingsUsd).toBe(roi.estimatedReturnsPrevented * 32);

    // Verified Low-MOQ Patternmaker & Sample-Room matching + RFQ brief
    const silkMatches = matchSampleRoomsForGarment(SEED_GALLERY[0], {
      targetMoq: 5,
      region: 'asia',
      locale: 'en',
    });
    expect(silkMatches.length).toBeGreaterThanOrEqual(2);
    expect(silkMatches[0].compatibilityScore).toBeGreaterThanOrEqual(90);
    const sheet = buildProductionCutSheet(SEED_GALLERY[0], 'en');
    const rfq = buildSampleRoomRfqBrief(SEED_GALLERY[0], sheet, silkMatches[0].room, 10, 'en');
    expect(rfq).toContain('SAMPLE-ROOM & PATTERNMAKING RFQ');
    expect(rfq).toContain('145cm bolt');
    expect(rfq).toContain('/dna.json');

    // Virtual Try-On 2D geometry & BYOK prompt pack
    const petiteOverlay = computeTryOnOverlayGeometry('maxi', 'oversized', 158, 'en');
    const tallOverlay = computeTryOnOverlayGeometry('maxi', 'oversized', 178, 'en');
    expect(petiteOverlay.hemClearanceCm).toBeLessThan(tallOverlay.hemClearanceCm);
    expect(petiteOverlay.heightPct).toBeGreaterThan(tallOverlay.heightPct);

    const vtonPrompt = buildVirtualTryOnPromptPack(SEED_GALLERY[0], 158, 'en');
    expect(vtonPrompt).toContain('158cm wearer');
    expect(vtonPrompt).toContain('240 gsm');

    // Media Object Storage fallback config
    expect(MEDIA_CONFIG.demoVideoUrl).toContain('fashion-talk-demo.mp4');
    expect(MEDIA_CONFIG.demoPosterUrl).toContain('fashion-talk-poster.jpg');
  });

  it('enforces zero-overage client storage budgets, V3.0 Group-Bespoke pre-cut hem blocks, and V3.5 1:1 cm .DXF CAD exports', () => {
    // 1. Client localStorage budget guard strips overflow inline base64 blobs past maxInlinePhotos while keeping DNA intact
    const mockInlineDrafts = Array.from({ length: 8 }, (_, i) => ({
      ...SEED_GALLERY[0],
      id: `draft-${i}`,
      customImageUrl: 'data:image/webp;base64,AAAA',
      backImageUrl: 'data:image/webp;base64,BBBB',
    }));
    const trimmed = trimDesignsForLocalStorageBudget(mockInlineDrafts, 3);
    expect(trimmed).toHaveLength(8);
    expect(trimmed[0].customImageUrl).toBe('data:image/webp;base64,AAAA');
    expect(trimmed[0].backImageUrl).toBeUndefined();
    expect(trimmed[4].customImageUrl).toBeUndefined();
    expect(trimmed[4].dna.category).toBe('trench');

    // 2. V3.0 Micro-Batch Group-Bespoke pre-cut calibration & factory cut-order rollup
    expect(assignPreCutHemBlock(156, 'maxi')).toBe('petite_-6cm');
    expect(assignPreCutHemBlock(168, 'maxi')).toBe('standard_0cm');
    expect(assignPreCutHemBlock(180, 'maxi')).toBe('tall_+6cm');

    const slotPetite = buildBackerPreviewSlot(SEED_GALLERY[0], 156, 'petite', 'en');
    expect(slotPetite.hemBlock).toBe('petite_-6cm');
    expect(slotPetite.confidenceAfterPreCut).toBeGreaterThanOrEqual(92);

    const mb = resolveMicroBatchForDesign(SEED_GALLERY[0], 'en');
    expect(mb.drop.targetPledges).toBe(15);
    expect(mb.savingsPercent).toBeGreaterThanOrEqual(35);
    expect(mb.totalShellBoltMeters).toBeGreaterThan(20);
    expect(mb.factoryCutManifestText).toContain('ZERO-INVENTORY GROUP-BESPOKE CUT ORDER');
    expect(mb.factoryCutManifestText).toContain('< 2%');

    // 3. V3.5 1:1 cm AutoCAD R12 (.DXF) Starter Pattern Block & Vector Tech-Flat (.SVG) Exporter
    const dxfStandard = buildGarmentPatternDxf(SEED_GALLERY[0], {
      size: 'M',
      hemBlock: 'standard_0cm',
    });
    const dxfPetite = buildGarmentPatternDxf(SEED_GALLERY[0], {
      size: 'M',
      hemBlock: 'petite_-6cm',
    });
    expect(dxfStandard.dxfContent).toContain('AC1009');
    expect(dxfStandard.dxfContent).toContain('$INSUNITS\n70\n5'); // 5 = Centimeters
    expect(dxfStandard.dxfContent).toContain('CUT_LINE');
    expect(dxfStandard.dxfContent).toContain('SEW_LINE');
    expect(dxfStandard.dxfContent).toContain('GRAINLINE');
    expect(dxfStandard.dxfContent).toContain('FRONT_BODICE');
    expect(dxfStandard.dxfContent).toContain('EOF');
    expect(dxfPetite.boundingHeightCm).toBeLessThan(dxfStandard.boundingHeightCm);

    const vecSvg = buildCombinedTechFlatSvg(SEED_GALLERY[0]);
    expect(vecSvg).toContain('<svg xmlns="http://www.w3.org/2000/svg"');
    expect(vecSvg).toContain('FASHION TALK VECTOR TECH FLATS');
  });

  it('enforces multi-business Stripe webhook isolation, authenticated ftchk_ bindings, plan switch, period-end cancel, and Portal customer isolation', () => {
    const stg = STRIPE_COMMERCE_CATALOG.staging;
    const prd = STRIPE_COMMERCE_CATALOG.production;

    // 1. Strict environment link guard: Staging NEVER falls back to live links; Production NEVER accepts test links
    expect(sanitizeStripePaymentLinkForEnv(stg.studioPro.checkoutUrl, 'staging')).toBe(
      stg.studioPro.checkoutUrl,
    );
    expect(sanitizeStripePaymentLinkForEnv(prd.studioPro.checkoutUrl, 'staging')).toBe('');
    expect(sanitizeStripePaymentLinkForEnv(prd.studioPro.checkoutUrl, 'production')).toBe(
      prd.studioPro.checkoutUrl,
    );
    expect(sanitizeStripePaymentLinkForEnv(stg.studioPro.checkoutUrl, 'production')).toBe('');

    // 2. Reject livemode mismatch (e.g. test event hitting production)
    const mismatch = evaluateStripeWebhookDecision(
      'production',
      { id: 'evt_1', type: 'checkout.session.completed', livemode: false, created: 1700000100 },
      { alreadyProcessed: false, checkoutBinding: null, boundSubscriptionOwner: null },
    );
    expect(mismatch.kind).toBe('reject_env_mismatch');

    // 3. Monthly Studio Pro checkout WITH verified ftchk_ server binding -> grants Studio Pro & binds cus_ + sub_
    const refId = 'ftchk_0123456789abcdef0123456789abcdef';
    const proGrant = evaluateStripeWebhookDecision(
      'staging',
      {
        id: 'evt_pro_1',
        type: 'checkout.session.completed',
        livemode: false,
        created: 1700000200,
        data: {
          object: {
            id: 'cs_test_1',
            mode: 'subscription',
            payment_status: 'paid',
            payment_link: stg.studioPro.paymentLinkId,
            client_reference_id: refId,
            customer: 'cus_test_ft_1',
            subscription: 'sub_test_ft_1',
          },
        },
      },
      {
        alreadyProcessed: false,
        checkoutBinding: {
          referenceId: refId,
          userId: 'user_atelier_1',
          env: 'staging',
          tier: 'studio_pro',
          expired: false,
        },
        boundSubscriptionOwner: null,
      },
    );
    expect(proGrant).toMatchObject({
      kind: 'grant_studio_pro',
      userId: 'user_atelier_1',
      customerId: 'cus_test_ft_1',
      subscriptionId: 'sub_test_ft_1',
    });

    // 4. Studio Pro checkout WITHOUT server-issued ftchk_ binding (self-typed custom handle only) -> ignored!
    const spoofAttempt = evaluateStripeWebhookDecision(
      'staging',
      {
        id: 'evt_spoof_1',
        type: 'checkout.session.completed',
        livemode: false,
        created: 1700000210,
        data: {
          object: {
            id: 'cs_test_spoof',
            mode: 'subscription',
            payment_status: 'paid',
            payment_link: stg.studioPro.paymentLinkId,
            client_reference_id: 'victim_handle',
            customer: 'cus_spoof',
            subscription: 'sub_spoof',
            custom_fields: [
              {
                key: 'studiohandle',
                label: { custom: 'Studio @handle on Fashion Talk' },
                text: { value: '@victim_handle' },
              },
            ],
          },
        },
      },
      { alreadyProcessed: false, checkoutBinding: null, boundSubscriptionOwner: null },
    );
    expect(spoofAttempt).toEqual({
      kind: 'ignore_unrelated',
      reason: 'unbound_or_expired_checkout_reference',
    });

    // 5. Duplicate event.id -> idempotent duplicate
    const dup = evaluateStripeWebhookDecision(
      'staging',
      { id: 'evt_pro_1', type: 'checkout.session.completed', livemode: false, created: 1700000200 },
      { alreadyProcessed: true, checkoutBinding: null, boundSubscriptionOwner: null },
    );
    expect(dup.kind).toBe('duplicate');

    // 6. Switch Monthly -> Yearly ($49/yr) + 2026-04-22.dahlia item-level current_period_end & cancel-at-period-end
    const boundOwner = {
      userId: 'user_atelier_1',
      stripeCustomerId: 'cus_test_ft_1',
      stripeSubscriptionId: 'sub_test_ft_1',
      stripeSubscriptionStatus: 'active',
      stripeLastEventCreated: 1700000200,
    };

    const annualSwitch = evaluateStripeWebhookDecision(
      'staging',
      {
        id: 'evt_sub_annual',
        type: 'customer.subscription.updated',
        livemode: false,
        created: 1700000300,
        data: {
          object: {
            id: 'sub_test_ft_1',
            customer: 'cus_test_ft_1',
            status: 'active',
            cancel_at_period_end: false,
            items: {
              data: [
                {
                  current_period_end: 1731536300,
                  price: {
                    id: stg.studioPro.yearlyPriceId,
                    product: stg.studioPro.productId,
                  },
                },
              ],
            },
          },
        },
      },
      { alreadyProcessed: false, checkoutBinding: null, boundSubscriptionOwner: boundOwner },
    );
    expect(annualSwitch).toMatchObject({
      kind: 'update_studio_pro_subscription',
      nextPlan: 'pro',
      billingInterval: 'year',
      cancelAtPeriodEnd: false,
      currentPeriodEndMs: 1731536300 * 1000,
    });

    // Out-of-order older event (created 1700000250 < 1700000300) -> ignored
    const staleUpdate = evaluateStripeWebhookDecision(
      'staging',
      {
        id: 'evt_sub_stale',
        type: 'customer.subscription.updated',
        livemode: false,
        created: 1700000250,
        data: {
          object: {
            id: 'sub_test_ft_1',
            customer: 'cus_test_ft_1',
            status: 'active',
            items: { data: [{ price: { id: stg.studioPro.monthlyPriceId } }] },
          },
        },
      },
      {
        alreadyProcessed: false,
        checkoutBinding: null,
        boundSubscriptionOwner: { ...boundOwner, stripeLastEventCreated: 1700000300 },
      },
    );
    expect(staleUpdate).toEqual({ kind: 'ignore_unrelated', reason: 'stale_out_of_order_event' });

    // Cancel at period end keeps Pro active until period expires
    const scheduledCancel = evaluateStripeWebhookDecision(
      'staging',
      {
        id: 'evt_sub_cancel_sched',
        type: 'customer.subscription.updated',
        livemode: false,
        created: 1700000400,
        data: {
          object: {
            id: 'sub_test_ft_1',
            customer: 'cus_test_ft_1',
            status: 'active',
            cancel_at: 1731536300,
            items: { data: [{ price: { id: stg.studioPro.yearlyPriceId } }] },
          },
        },
      },
      {
        alreadyProcessed: false,
        checkoutBinding: null,
        boundSubscriptionOwner: { ...boundOwner, stripeLastEventCreated: 1700000300 },
      },
    );
    expect(scheduledCancel).toMatchObject({
      kind: 'update_studio_pro_subscription',
      nextPlan: 'pro',
      cancelAtPeriodEnd: true,
    });

    // Final subscription deletion revokes Pro -> free
    const finalDelete = evaluateStripeWebhookDecision(
      'staging',
      {
        id: 'evt_sub_deleted',
        type: 'customer.subscription.deleted',
        livemode: false,
        created: 1731536301,
        data: {
          object: {
            id: 'sub_test_ft_1',
            customer: 'cus_test_ft_1',
            status: 'canceled',
            items: { data: [{ price: { id: stg.studioPro.yearlyPriceId } }] },
          },
        },
      },
      {
        alreadyProcessed: false,
        checkoutBinding: null,
        boundSubscriptionOwner: { ...boundOwner, stripeLastEventCreated: 1700000400 },
      },
    );
    expect(finalDelete).toMatchObject({
      kind: 'update_studio_pro_subscription',
      nextPlan: 'free',
      status: 'canceled',
      cancelAtPeriodEnd: false,
    });

    // 7. Patron & Sponsor NEVER grant Studio Pro; foreign business events are 2xx ignored
    const patronDecision = evaluateStripeWebhookDecision(
      'staging',
      {
        id: 'evt_patron_1',
        type: 'checkout.session.completed',
        livemode: false,
        created: 1700000500,
        data: {
          object: {
            id: 'cs_patron_1',
            mode: 'payment',
            payment_status: 'paid',
            payment_link: stg.patron.paymentLinkId,
          },
        },
      },
      { alreadyProcessed: false, checkoutBinding: null, boundSubscriptionOwner: null },
    );
    expect(patronDecision.kind).toBe('record_patron');

    const sponsorDecision = evaluateStripeWebhookDecision(
      'staging',
      {
        id: 'evt_sponsor_1',
        type: 'checkout.session.completed',
        livemode: false,
        created: 1700000600,
        data: {
          object: {
            id: 'cs_sponsor_1',
            mode: 'payment',
            payment_status: 'paid',
            payment_link: stg.sponsor.paymentLinkId,
            custom_fields: [
              { label: { custom: 'Brand or Textile Mill Name' }, text: { value: 'Biella Eco Mill' } },
              { label: { custom: 'Target Website URL' }, text: { value: 'biellamill.it' } },
            ],
          },
        },
      },
      { alreadyProcessed: false, checkoutBinding: null, boundSubscriptionOwner: null },
    );
    expect(sponsorDecision).toMatchObject({
      kind: 'record_sponsor_pending',
      brandName: 'Biella Eco Mill',
      targetUrl: 'https://biellamill.it/',
    });

    const foreignEvent = evaluateStripeWebhookDecision(
      'production',
      {
        id: 'evt_external_product_app',
        type: 'checkout.session.completed',
        livemode: true,
        created: 1700000700,
        data: {
          object: {
            id: 'cs_other_business',
            mode: 'subscription',
            payment_status: 'paid',
            payment_link: 'plink_EXTERNAL_UNRELATED_PRODUCT',
          },
        },
      },
      { alreadyProcessed: false, checkoutBinding: null, boundSubscriptionOwner: null },
    );
    expect(foreignEvent).toEqual({ kind: 'ignore_unrelated', reason: 'foreign_payment_link' });

    // 8. Customer Billing Portal cross-business isolation check
    const cleanCustomer = inspectCustomerCrossBusinessIsolation(
      'production',
      'sub_ft_live_1',
      [{ id: 'sub_ft_live_1', items: { data: [{ price: { id: prd.studioPro.monthlyPriceId } }] } }],
      [{ subscription: 'sub_ft_live_1', lines: { data: [{ price: { id: prd.studioPro.monthlyPriceId } }] } }],
    );
    expect(cleanCustomer.isolated).toBe(true);

    const mixedCustomer = inspectCustomerCrossBusinessIsolation(
      'production',
      'sub_ft_live_1',
      [
        { id: 'sub_ft_live_1', items: { data: [{ price: { id: prd.studioPro.monthlyPriceId } }] } },
        { id: 'sub_other_saas', items: { data: [{ price: { id: 'price_OTHER_BUSINESS_99', product: 'prod_OTHER' } }] } },
      ],
      [],
    );
    expect(mixedCustomer.isolated).toBe(false);

    // 9. Strict STRIPE_PORTAL_CONFIGURATION_ID enforcement (refuses missing, default, or cross-env IDs!)
    expect(validatePortalConfigurationForEnv('staging', '').valid).toBe(false);
    expect(validatePortalConfigurationForEnv('staging', prd.portalConfigurationId).valid).toBe(false);
    expect(validatePortalConfigurationForEnv('production', stg.portalConfigurationId).valid).toBe(false);
    expect(validatePortalConfigurationForEnv('staging', 'bpc_1UmD6ORu3Ze2yenx5dp3nQPM')).toEqual({
      valid: true,
      configurationId: 'bpc_1UmD6ORu3Ze2yenx5dp3nQPM',
      returnUrl: 'https://staging.fashiontalk.app',
    });
    expect(validatePortalConfigurationForEnv('production', 'bpc_1UmD8wRw2Vo72sFjajHUoZoQ')).toEqual({
      valid: true,
      configurationId: 'bpc_1UmD8wRw2Vo72sFjajHUoZoQ',
      returnUrl: 'https://fashiontalk.app',
    });

    // Bound subscription ownership check before opening Customer Portal
    expect(
      verifyBoundStudioProSubscriptionOnStripe('production', 'sub_ft_live_1', [
        {
          id: 'sub_ft_live_1',
          livemode: true,
          items: {
            data: [{ price: { id: prd.studioPro.yearlyPriceId, product: prd.studioPro.productId } }],
          },
        },
      ]).verified,
    ).toBe(true);
    expect(
      verifyBoundStudioProSubscriptionOnStripe('production', 'sub_ft_live_1', [
        {
          id: 'sub_ft_live_1',
          livemode: true,
          items: {
            data: [{ price: { id: 'price_FOREIGN_EXTERNAL', product: 'prod_FOREIGN' } }],
          },
        },
      ]).verified,
    ).toBe(false);
  });

  it('provides pre-processed AI couture showcase plates and generates trilingual Agent + Calling-Card marketing playbooks', () => {
    expect(AI_SHOWCASE_CASES.length).toBeGreaterThanOrEqual(2);
    expect(AI_SHOWCASE_CASES[0].variants[0].imageUrl).toBe('/looks/ai-lab/trench-v2-linen.jpg');
    expect(AI_SHOWCASE_CASES[0].variants[1].imageUrl).toBe('/looks/ai-lab/trench-v3-vermilion.jpg');
    expect(AI_SHOWCASE_CASES[1].variants[0].imageUrl).toBe('/looks/ai-lab/blazer-v2-leather.jpg');

    const playbookZh = buildAiCreationAndMarketingPlaybook(SEED_GALLERY[0], {
      studioHandle: '@lin_atelier',
      origin: 'https://fashiontalk.app',
      locale: 'zh',
    });
    expect(playbookZh.visualPrompt).toContain('[SILHOUETTE LOCK:');
    expect(playbookZh.agentMcpPrompt).toContain('https://fashiontalk.app/api/mcp');
    expect(playbookZh.agentMcpPrompt).toContain('fashiontalk_publish_look');
    expect(playbookZh.socialLaunchCopy).toContain('https://fashiontalk.app/@lin_atelier');
    expect(playbookZh.socialLaunchCopy).toContain('lin_atelier.fashiontalk.app');
  });

  it('encodes shareable Calling Card marketing preview links, resolves /start & /preview routes, and builds 1-click Cursor/Shopify/DM deploy kits', () => {
    expect(derivePreviewHandle('Maison Étoile · 东京', 'fallback')).toBe('maison_etoile');

    const token = encodeCardPreviewToken({
      displayName: '云织工坊 Cloud Loom',
      handle: 'cloud_loom',
      specialty: '手工植物染比利时亚麻 · 小个子风衣',
      location: '上海 · 京都',
      bio: '155–178cm 实测比例，1 件起订手工定制。',
      cardTheme: 'linen',
      avatarHex: '#555E4A',
      featuredLookSlug: 'ft-006-moonlight-linen-shirt',
    });

    const decoded = decodeCardPreviewToken(token);
    expect(decoded).not.toBeNull();
    expect(decoded?.displayName).toBe('云织工坊 Cloud Loom');
    expect(decoded?.handle).toBe('cloud_loom');
    expect(decoded?.featuredLookSlug).toBe('ft-006-moonlight-linen-shirt');

    const previewUrl = buildCardPreviewShareUrl(decoded!, 'https://staging.fashiontalk.app');
    expect(previewUrl).toContain('https://staging.fashiontalk.app/preview/@cloud_loom?c=');

    const parsedUrl = new URL(previewUrl);
    const route = resolveFaultTolerantRoute(parsedUrl.pathname, parsedUrl.search);
    expect(route).toEqual({
      kind: 'designer-card',
      handle: 'cloud_loom',
      previewToken: token,
      marketingPreview: true,
    });

    expect(resolveFaultTolerantRoute('/start', '')).toEqual({
      kind: 'quickstart',
      tab: 'preview',
    });
    expect(resolveFaultTolerantRoute('/deploy', '')).toEqual({
      kind: 'quickstart',
      tab: 'deploy',
    });

    // Cursor 1-click MCP install deeplink encodes inner server config object accurately
    const cursorLink = buildCursorOneClickMcpDeepLink(
      'https://staging.fashiontalk.app/api/mcp',
      'ft_live_demo123',
    );
    expect(cursorLink.startsWith('cursor://anysphere.cursor-deeplink/mcp/install?name=fashion-talk&config=')).toBe(
      true,
    );
    const cfgB64 = decodeURIComponent(new URL(cursorLink).searchParams.get('config') || '');
    const innerCfg = JSON.parse(atob(cfgB64));
    expect(innerCfg).toEqual({
      url: 'https://staging.fashiontalk.app/api/mcp',
      headers: { Authorization: 'Bearer ft_live_demo123' },
    });

    const profile = draftToDesignerProfile(decoded!);
    const liquid = buildShopifyCustomLiquidSnippet(
      profile,
      decoded!.featuredLookSlug,
      'https://staging.fashiontalk.app',
    );
    expect(liquid).toContain('{% comment %}');
    expect(liquid).toContain('data-studio="cloud_loom"');

    const dmKit = buildDirectBuyerDmFitKit(
      profile,
      decoded!.featuredLookSlug,
      'https://staging.fashiontalk.app',
      'zh',
    );
    expect(dmKit.fitUrl).toBe('https://staging.fashiontalk.app/embed/look/ft-006-moonlight-linen-shirt');
    expect(dmKit.dmMessage).toContain('云织工坊 Cloud Loom');

    const launchPost = buildStudioMarketingLaunchPost(profile, previewUrl, 'en');
    expect(launchPost).toContain('Cloud Loom');
    expect(launchPost).toContain(previewUrl);
  });

  it('guarantees handle deduplication suggestions, reserved-route safety, forward-compatible card URLs, and readable multi-paragraph bios', () => {
    // 1. Reserved app route keywords cannot be registered as handles, and derivePreviewHandle auto-recovers
    expect(validateHandle('preview').valid).toBe(false);
    expect(validateHandle('start').valid).toBe(false);
    expect(validateHandle('deploy').valid).toBe(false);
    expect(validateHandle('studio').valid).toBe(false);
    expect(validateHandle(derivePreviewHandle('Studio')).valid).toBe(true);
    expect(validateHandle(derivePreviewHandle('Preview')).valid).toBe(true);
    expect(validateHandle(derivePreviewHandle('Li')).valid).toBe(true);

    // 2. Deduplication fallback suggestions are all valid, distinct, and <= 24 chars
    const suggestions = buildCandidateHandleSuggestions('lin_atelier');
    expect(suggestions.length).toBeGreaterThanOrEqual(3);
    for (const s of suggestions) {
      expect(s).not.toBe('lin_atelier');
      expect(validateHandle(s).valid).toBe(true);
    }

    // 3. Forward-compatible Calling Card URL shapes (/card/, /cards/, /profile/, /creator/, /brand/, ?card=...)
    expect(resolveFaultTolerantRoute('/card/@Lin.Atelier', '')).toEqual({
      kind: 'designer-card',
      handle: 'lin-atelier',
      previewToken: undefined,
      marketingPreview: undefined,
    });
    expect(resolveFaultTolerantRoute('/profile/maison_kawa/', '')).toEqual({
      kind: 'designer-card',
      handle: 'maison_kawa',
      previewToken: undefined,
      marketingPreview: undefined,
    });
    const tok = encodeCardPreviewToken({
      displayName: 'Atelier Kawa',
      handle: 'atelier_kawa',
      bio: 'Paragraph 1: Hand-loomed wool.\n\nParagraph 2: Custom 158cm petite blocks.',
    });
    expect(resolveFaultTolerantRoute('/@atelier_kawa', `?card=${tok}`)).toEqual({
      kind: 'designer-card',
      handle: 'atelier_kawa',
      previewToken: tok,
      marketingPreview: true,
    });

    // 4. Readable Studio Bio: user-edited `bio` is never shadowed by stale signup boilerplate in ZH/ES
    const editedUser = {
      ...draftToDesignerProfile(decodeCardPreviewToken(tok)!),
      bio: '我们在京都与上海手工制作小批量植物染亚麻风衣。\n支持 155–182cm 定制衣长。',
      bioZh: 'Fashion Talk 独立语音时尚创作者。',
      bioEs: 'Creador independiente de moda por voz en Fashion Talk.',
    };
    expect(getLocalizedDesignerBio(editedUser, 'zh')).toContain('植物染亚麻风衣');
    expect(getLocalizedDesignerBio(editedUser, 'zh')).toContain('\n');
    expect(getLocalizedDesignerBio(editedUser, 'es')).toContain('植物染亚麻风衣');

    const templatesZh = buildReadableBioTemplates(
      { displayName: '云织工坊', specialty: '比利时亚麻风衣', location: '上海' },
      'zh',
    );
    expect(templatesZh.length).toBe(3);
    expect(templatesZh[0].text).toContain('云织工坊');
    expect(templatesZh[0].text).toContain('\n');
  });

  it('computes directional spatial view-transition choreography across primary tabs and sub-spaces', async () => {
    const { resolvePrimaryNavDirection } = await import('../viewTransition');
    expect(resolvePrimaryNavDirection('stage', 'designers', false)).toBe('lateral-next');
    expect(resolvePrimaryNavDirection('designers', 'closet', false)).toBe('lateral-next');
    expect(resolvePrimaryNavDirection('closet', 'designers', false)).toBe('lateral-prev');
    expect(resolvePrimaryNavDirection('designers', 'stage', false)).toBe('lateral-prev');
    expect(resolvePrimaryNavDirection('designer-card', 'designers', true)).toBe('drill-out');
    expect(resolvePrimaryNavDirection('stage', 'stage', true)).toBe('drill-out');
    expect(resolvePrimaryNavDirection('protocol', 'stage', true)).toBe('drill-out');
  });
});
