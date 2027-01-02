import { pick } from '../data/i18n';
import { BodyBuild, FashionDesign, HeightUnit, Locale, UserFitProfile } from '../types/fashion';
import {
  cmToFeetInches,
  evaluateGarmentFit,
  formatHeight,
  normalizeMeasurementTypography,
} from './fitPhysics';
import {
  buildStoreFitShareUrl,
  CompactMultiSizeEntry,
  decodeCompactSizeMatrix,
  encodeCompactSizeMatrix,
  formatSizeMatrixAsChartText,
  parseStoreFitSpecFromSearch,
  sanitizeSizeMatrix,
  sanitizeStoreFitSpec,
  STORE_CATEGORY_DEFAULT_LENGTH,
  StoreFitCategory,
  StoreFitSpec,
  UsualSizeCode,
} from './urlSpecCodecs';
import {
  computeSizeDriftNotice,
  estimateContoursFromUsualSize,
  extractBuyerUsualSizeFromText,
  SizeDriftNotice,
  USUAL_SIZE_TIERS,
  UsualSizeTier,
} from './usualSizeRosetta';

export {
  buildStoreFitShareUrl,
  computeSizeDriftNotice,
  decodeCompactSizeMatrix,
  encodeCompactSizeMatrix,
  estimateContoursFromUsualSize,
  extractBuyerUsualSizeFromText,
  formatSizeMatrixAsChartText,
  parseStoreFitSpecFromSearch,
  sanitizeSizeMatrix,
  sanitizeStoreFitSpec,
  STORE_CATEGORY_DEFAULT_LENGTH,
  USUAL_SIZE_TIERS,
};
export type {
  CompactMultiSizeEntry,
  SizeDriftNotice,
  StoreFitCategory,
  StoreFitSpec,
  UsualSizeCode,
  UsualSizeTier,
};

export type StoreVerdictDecision = 'buy' | 'tailor' | 'skip';

export interface StoreFitVerdictResult {
  spec: StoreFitSpec;
  decision: StoreVerdictDecision;
  confidenceScore: number;
  floorClearanceCm: number;
  relativeDropCm: number;
  buyerHemRatio: number;
  modelHemRatio: number;
  buyerZoneLabel: string;
  modelZoneLabel: string;
  alterationDeltaCm: number;
  goldenTargetCm: number;
  headline: string;
  summary: string;
  tailorTicket: string | null;
  shoulderNote: string | null;
  bustNote: string | null;
  hipNote: string | null;
  betterIndieMatches: Array<{
    design: FashionDesign;
    fitScore: number;
    recommendedSize: 'XS' | 'S' | 'M' | 'L' | 'XL';
  }>;
  shareUrl: string;
}

export interface MultiSizeChartRow {
  sizeLabel: string;
  garmentLengthCm: number;
  shoulderCm?: number;
  garmentBustCm?: number;
  garmentWaistCm?: number;
  garmentHipCm?: number;
}

export interface EvaluatedMultiSizeRow extends MultiSizeChartRow {
  spec: StoreFitSpec;
  verdict: StoreFitVerdictResult;
  totalBindDeficitCm: number;
  optimalityScore: number;
}

export interface MultiSizeVerdictSummary {
  rows: EvaluatedMultiSizeRow[];
  winningRow: EvaluatedMultiSizeRow;
  winningSizeLabel: string;
  sizeDriftNotice: SizeDriftNotice | null;
}

export interface ActiveMultiSizeSelection {
  activeRow: EvaluatedMultiSizeRow;
  isAutoWinner: boolean;
  verdictCardBadge: string;
}

/**
 * Pure Multi-Size Active Row & PNG Badge Coherence Resolver (Invariant I-29b / Bug B35 Fix):
 * Guarantees that:
 * 1. In auto-winner mode (`manualPinnedSizeLabel` is null/absent), `activeRow` ALWAYS tracks
 *    `summary.winningRow` when the buyer changes height or build.
 * 2. In manual-inspect mode (`manualPinnedSizeLabel` matches a row `S_k`), `activeRow` is `S_k`
 *    and `verdictCardBadge` prints `S_k`'s exact `garmentLengthCm` (never mislabeling `S_k`'s
 *    diagram with another size's length).
 */
export function resolveActiveMultiSizeSelection(
  summary: MultiSizeVerdictSummary,
  manualPinnedSizeLabel: string | null | undefined,
  locale: Locale = 'en',
): ActiveMultiSizeSelection {
  const pinnedRow = manualPinnedSizeLabel
    ? summary.rows.find((r) => r.sizeLabel === manualPinnedSizeLabel) ?? null
    : null;
  const activeRow = pinnedRow ?? summary.winningRow;
  const isWinner = activeRow.sizeLabel === summary.winningSizeLabel;
  const verdictCardBadge = isWinner
    ? pick(locale, {
        en: `BEST SIZE: ${activeRow.sizeLabel} (${activeRow.garmentLengthCm}CM)`,
        es: `MEJOR TALLA: ${activeRow.sizeLabel} (${activeRow.garmentLengthCm}CM)`,
        zh: `最佳推荐尺码：${activeRow.sizeLabel} (${activeRow.garmentLengthCm}CM)`,
      })
    : pick(locale, {
        en: `SIZE ${activeRow.sizeLabel} (${activeRow.garmentLengthCm}CM) · BEST: ${summary.winningSizeLabel}`,
        es: `TALLA ${activeRow.sizeLabel} (${activeRow.garmentLengthCm}CM) · MEJOR: ${summary.winningSizeLabel}`,
        zh: `当前尺码：${activeRow.sizeLabel} (${activeRow.garmentLengthCm}CM) · 最佳：${summary.winningSizeLabel}`,
      });
  return {
    activeRow,
    isAutoWinner: pinnedRow === null,
    verdictCardBadge,
  };
}

/**
 * Resolves initial viewer height/build when opening a shared `/fit?cat=coat&cm=124&h=158` URL (Bug B21 Fix):
 * - First-time visitors without a saved `fitProfile` adopt the URL's `viewerHeightCm` (`158cm`) so the
 *   verdict matches the unfurled OG card 1:1 immediately!
 * - Visitors who already saved their own personal `fitProfile` evaluate against THEIR saved height
 *   while exposing `sharedViewerHeightCm` for 1-tap switching.
 */
export function resolveStoreFitInitialViewer(
  initialSpec: StoreFitSpec | null | undefined,
  savedProfile: UserFitProfile,
  hasSavedFitProfile: boolean,
  initialRawChartText?: string | null,
): {
  activeHeightCm: number;
  activeBuild: BodyBuild;
  sharedHeightCm: number | null;
} {
  const explicitSelfH = initialRawChartText
    ? extractBuyerSelfHeightCm(initialRawChartText)
    : undefined;
  if (explicitSelfH !== undefined) {
    const adoptedH = initialSpec?.viewerHeightCm ?? explicitSelfH;
    const adoptedBuild: BodyBuild =
      initialSpec?.viewerBuild ??
      (adoptedH <= 160 ? 'petite' : adoptedH >= 178 ? 'tall' : savedProfile.build);
    return {
      activeHeightCm: adoptedH,
      activeBuild: adoptedBuild,
      sharedHeightCm: null,
    };
  }
  if (!initialSpec) {
    return {
      activeHeightCm: savedProfile.heightCm,
      activeBuild: savedProfile.build,
      sharedHeightCm: null,
    };
  }
  if (!hasSavedFitProfile) {
    return {
      activeHeightCm: initialSpec.viewerHeightCm,
      activeBuild: initialSpec.viewerBuild,
      sharedHeightCm: null,
    };
  }
  return {
    activeHeightCm: savedProfile.heightCm,
    activeBuild: savedProfile.build,
    sharedHeightCm:
      initialSpec.viewerHeightCm !== savedProfile.heightCm ? initialSpec.viewerHeightCm : null,
  };
}

export function extractBuyerSelfHeightCm(rawText: string): number | undefined {
  const norm = normalizeMeasurementTypography(rawText || '');
  // Scrub store-model clauses (including parenthesized "Model (52kg, 175cm) wears size S." and "模特身高172cm 体重49kg 试穿S码。")
  // without crossing commas into buyer self-height clauses (", I'm 158cm")!
  const scrubbed = norm
    .replace(
      /(?:model|modelo|模特)(?:\s*\([^)]{0,36}\)|(?:\s*(?:is|height|身高|体重|weight)?\s*\d{2,3}\s*(?:kg|公斤|斤|lbs?)[\s,/]*)?[^0-9.\n,;|/]{0,24}(?:(?:[456]\s*(?:'|ft)\s*\d{0,2}\s*"?)|(?:1[5-9]\d)\s*(?:cm|厘米|公分)?))(?:\s*[,，]?\s*(?:体重|weight)?\s*\d{2,3}\s*(?:kg|公斤|斤|lbs?)\s*\)?)?(?:\s*(?:and\s+|,?\s*)?(?:is\s+)?(?:wears?|wearing|in\s+size|is\s+in|lleva|usa|试穿|身穿|穿)\s*(?:a\s+|la\s+)?(?:size|talla|尺码|码)?\s*(?:1[5-8]\d\s*\/\s*\d{2,3}[a-z]?|(?:xxs|xs|s|m|l|xl|xxl)|(?:(?:eu|fr|it|us|uk)\s*\d{1,2}))(?:\s*码|\b))?(?:\s*[.。;；])?/gi,
      ' ',
    )
    .replace(/(?:[$¥￥€£]|(?:usd|rmb|cny|eur|gbp|hkd|twd|jpy|price|售价)\s*)\d{2,4}(?:\.\d+)?/gi, ' ')
    .replace(
      /\b\d{2,4}(?:\.\d+)?\s*(?:gsm|g\/m2|g\/㎡|g\b|克重|克|oz\b|%|元|块|刀|usd|rmb|cny|eur|gbp|hkd|pcs|件|支)/gi,
      ' ',
    );

  const ftSelf = scrubbed.match(
    /(?:(?:i'm|i am|im|my\s*height(?:\s*is)?|viewer|buyer|mido|我(?:身高)?|本人(?:身高)?|身高)\s*[:：=]?\s*|(?:^|\s))([456])\s*(?:'|ft|foot|feet)\s*(\d{1,2})?(?!\d)\s*"?(?=[\s|,;/]|$)/i,
  );
  if (ftSelf) {
    const ft = Number(ftSelf[1]);
    const inch = ftSelf[2] !== undefined ? Number(ftSelf[2]) : 0;
    if (inch >= 0 && inch <= 11) {
      const cm = Math.round((ft * 12 + inch) * 2.54);
      if (cm >= 145 && cm <= 205) return cm;
    }
  }

  const explicitCmSelf = scrubbed.match(
    /(?:i'm|i am|im|my\s*height(?:\s*is)?|viewer|buyer|mido|我(?:身高)?|本人(?:身高)?|身高)\s*[:：=]?\s*(14[5-9]|1[5-9]\d|20[0-5])(?!\d)\s*(?:cm|厘米|公分)?/i,
  );
  if (explicitCmSelf) {
    return Number(explicitCmSelf[1]);
  }

  // Leading "<145..205>cm | <garment or table>" prefix (strictly >= 145cm so never collides with <= 144cm garment lengths)
  const leadingPrefixSelf = scrubbed.match(
    /(?:^|\n)\s*(14[5-9]|1[5-9]\d|20[0-5])\s*(?:cm|厘米|公分)(?=\s*(?:[|,;/]|my\b|usually\b|normally\b|i\s+wear\b|平时|日常|bust\b|chest\b|waist\b|hips?\b|胸围|腰围|臀围|xs\b|s\b|m\b|l\b))/i,
  );
  if (leadingPrefixSelf) {
    return Number(leadingPrefixSelf[1]);
  }

  return undefined;
}

const SELF_HEIGHT_PREFIX_FRAGMENT =
  '(?:(?:14[5-9]|1[5-9]\\d|20[0-5])\\s*(?:cm|厘米|公分)?|[456]\\s*(?:\'|ft|foot|feet)\\s*\\d{0,2}\\s*"?)';

function extractBuyerSelfBustCm(rawText: string): number | undefined {
  const norm = normalizeMeasurementTypography(rawText || '');
  const selfPatterns = [
    /(?:my\s*(?:bust|chest)|buyer\s*(?:bust|chest)|wearer\s*(?:bust|chest)|mi\s*(?:pecho|busto)|我(?:的)?胸围|本人胸围|净胸围)\s*[:：=]?\s*(\d{2,3}(?:\.\d+)?)\s*("|''|in\b|inch(?:es)?\b|cm\b|厘米|公分)?/i,
    new RegExp(
      `(?:^|[\\s,;])${SELF_HEIGHT_PREFIX_FRAGMENT}[\\s,/|]+(?:(?:bust|chest|pecho|胸围)\\s*[:：=]?\\s*(\\d{2,3}(?:\\.\\d+)?)\\s*("|in\\b|cm\\b|厘米)?|(\\d{2,3}(?:\\.\\d+)?)\\s*("|in\\b|cm\\b|厘米)?\\s*(?:bust|chest|胸围))`,
      'i',
    ),
  ];
  for (const re of selfPatterns) {
    const m = norm.match(re);
    if (!m) continue;
    const rawVal = Number(m[1] ?? m[3]);
    const unit = (m[2] ?? m[4] ?? '').toLowerCase();
    if (!Number.isFinite(rawVal)) continue;
    const cm =
      unit === '"' || unit === "''" || unit.startsWith('in')
        ? Math.round(rawVal * 2.54)
        : Math.round(rawVal);
    if (cm >= 68 && cm <= 145) return cm;
  }
  return undefined;
}

function extractBuyerSelfWaistCm(rawText: string): number | undefined {
  const norm = normalizeMeasurementTypography(rawText || '');
  const selfPatterns = [
    /(?:my\s*waist|buyer\s*waist|wearer\s*waist|mi\s*cintura|我(?:的)?腰围|本人腰围|净腰围)\s*[:：=]?\s*(\d{2,3}(?:\.\d+)?)\s*("|''|in\b|inch(?:es)?\b|cm\b|厘米|公分)?/i,
    new RegExp(
      `(?:^|[\\s,;])${SELF_HEIGHT_PREFIX_FRAGMENT}[\\s,/|]+(?:(?:waist|cintura|腰围)\\s*[:：=]?\\s*(\\d{2,3}(?:\\.\\d+)?)\\s*("|in\\b|cm\\b|厘米)?|(\\d{2,3}(?:\\.\\d+)?)\\s*("|in\\b|cm\\b|厘米)?\\s*(?:waist|cintura|腰围))`,
      'i',
    ),
  ];
  for (const re of selfPatterns) {
    const m = norm.match(re);
    if (!m) continue;
    const rawVal = Number(m[1] ?? m[3]);
    const unit = (m[2] ?? m[4] ?? '').toLowerCase();
    if (!Number.isFinite(rawVal)) continue;
    const cm =
      unit === '"' || unit === "''" || unit.startsWith('in')
        ? Math.round(rawVal * 2.54)
        : Math.round(rawVal);
    if (cm >= 50 && cm <= 140) return cm;
  }
  return undefined;
}

function extractBuyerSelfHipCm(rawText: string): number | undefined {
  const norm = normalizeMeasurementTypography(rawText || '');
  const selfPatterns = [
    /(?:my\s*hips?|buyer\s*hips?|wearer\s*hips?|mi\s*cadera|我(?:的)?臀围|本人臀围|净臀围)\s*[:：=]?\s*(\d{2,3}(?:\.\d+)?)\s*("|''|in\b|inch(?:es)?\b|cm\b|厘米|公分)?/i,
    new RegExp(
      `(?:^|[\\s,;])${SELF_HEIGHT_PREFIX_FRAGMENT}[\\s,/|]+(?:(?:hips?|cadera|臀围)\\s*[:：=]?\\s*(\\d{2,3}(?:\\.\\d+)?)\\s*("|in\\b|cm\\b|厘米)?|(\\d{2,3}(?:\\.\\d+)?)\\s*("|in\\b|cm\\b|厘米)?\\s*(?:hips?|cadera|臀围))`,
      'i',
    ),
  ];
  for (const re of selfPatterns) {
    const m = norm.match(re);
    if (!m) continue;
    const rawVal = Number(m[1] ?? m[3]);
    const unit = (m[2] ?? m[4] ?? '').toLowerCase();
    if (!Number.isFinite(rawVal)) continue;
    const cm =
      unit === '"' || unit === "''" || unit.startsWith('in')
        ? Math.round(rawVal * 2.54)
        : Math.round(rawVal);
    if (cm >= 70 && cm <= 160) return cm;
  }
  return undefined;
}

function convertRawContourCellToFullCm(
  val: number,
  unitRaw: string | undefined,
  defaultUnit: 'cm' | 'in' | 'mm',
  isExplicitHalf: boolean,
  flatLayHalfRange: [number, number],
  fullDomainRange: [number, number],
): number | undefined {
  if (!Number.isFinite(val) || val <= 0) return undefined;
  const u = (unitRaw || '').toLowerCase();
  let cm: number;
  if (u === '"' || u === "''" || u.startsWith('in') || u.startsWith('pulg')) {
    cm = val * 2.54;
  } else if (u === 'mm' || u === '毫米') {
    cm = val / 10;
  } else if (u === 'cm' || u === '厘米' || u === '公分') {
    cm = val;
  } else if (defaultUnit === 'in') {
    cm = val * 2.54;
  } else if (defaultUnit === 'mm') {
    cm = val / 10;
  } else {
    cm = val;
  }
  const fullCm = Math.round(
    isExplicitHalf || (cm >= flatLayHalfRange[0] && cm <= flatLayHalfRange[1]) ? cm * 2 : cm,
  );
  return fullCm >= fullDomainRange[0] && fullCm <= fullDomainRange[1] ? fullCm : undefined;
}

function convertRawBustCellToFullCm(
  val: number,
  unitRaw: string | undefined,
  defaultUnit: 'cm' | 'in' | 'mm',
  isExplicitHalf: boolean,
): number | undefined {
  return convertRawContourCellToFullCm(val, unitRaw, defaultUnit, isExplicitHalf, [38, 67], [70, 160]);
}

function convertRawWaistCellToFullCm(
  val: number,
  unitRaw: string | undefined,
  defaultUnit: 'cm' | 'in' | 'mm',
  isExplicitHalf: boolean,
): number | undefined {
  return convertRawContourCellToFullCm(val, unitRaw, defaultUnit, isExplicitHalf, [27, 51], [52, 150]);
}

function convertRawHipCellToFullCm(
  val: number,
  unitRaw: string | undefined,
  defaultUnit: 'cm' | 'in' | 'mm',
  isExplicitHalf: boolean,
): number | undefined {
  return convertRawContourCellToFullCm(val, unitRaw, defaultUnit, isExplicitHalf, [39, 69], [72, 170]);
}

/**
 * Deterministic Zero-Token E-Commerce Size-Chart Text Parser (<0.2ms):
 * Parses pasted product specs from Zara, COS, SSENSE, Totême, Shopify, Uniqlo, or Taobao in EN/ES/ZH,
 * supporting `cm`, `mm`, and imperial `in` / `"` / iOS curly `”` / `″` measurements, plus natural
 * zero-prefix queries like `"124cm maxi coat"` or `"48.5 inch dress"`.
 */
export function parseStoreSizeChartText(
  rawText: string,
  fallbackViewer?: { heightCm: number; build: BodyBuild },
): Partial<StoreFitSpec> {
  const text = normalizeMeasurementTypography(rawText || '').trim();
  const lower = text.toLowerCase();
  const out: Partial<StoreFitSpec> = {
    viewerHeightCm: fallbackViewer?.heightCm ?? 165,
    viewerBuild: fallbackViewer?.build ?? 'balanced',
  };
  if (!text) return out;

  // 1. Category detection
  if (/(trench|gabardina|风衣)/i.test(lower)) out.category = 'trench';
  else if (/(dress|gown|slip|maxi skirt|vestido|连衣裙|长裙|礼服)/i.test(lower)) out.category = 'dress';
  else if (/(blazer|suit jacket|americana|西装|西服)/i.test(lower)) out.category = 'blazer';
  else if (/(shirt|knit|sweater|cardigan|hoodie|tee|top|blouse|camisa|suéter|衬衫|毛衣|针织|上衣|卫衣)/i.test(lower))
    out.category = 'top';
  else if (/(coat|overcoat|parka|abrigo|大衣|外套)/i.test(lower)) out.category = 'coat';

  // 2. Stretch / knit detection
  if (/(elastane|spandex|lycra|stretch|ribbed|knit|jersey|elástic|氨纶|弹力|微弹|针织|罗纹)/i.test(lower)) {
    out.hasStretch = true;
  }

  // 2.5. Buyer self-height extraction (strictly disjoint from "Model is 178cm")
  const explicitSelfHeight = extractBuyerSelfHeightCm(text);
  if (explicitSelfHeight !== undefined) {
    out.viewerHeightCm = explicitSelfHeight;
    if (!fallbackViewer) {
      out.viewerBuild =
        explicitSelfHeight <= 160 ? 'petite' : explicitSelfHeight >= 178 ? 'tall' : 'balanced';
    } else if (explicitSelfHeight !== fallbackViewer.heightCm) {
      out.viewerBuild =
        explicitSelfHeight <= 160
          ? 'petite'
          : explicitSelfHeight >= 178
            ? 'tall'
            : fallbackViewer.build;
    }
  }

  // 3. Garment length extraction:
  // Strip model-height clauses, buyer self-height clauses, and sleeve/inseam/bust/waist/hip measurements first
  // so "I'm 158cm, Model is 178cm, 124cm coat" or "Sleeve length: 60cm, Back length: 118cm" NEVER hijacks garmentLengthCm!
  const cleanedForLength = lower
    .replace(/\(\s*1[5-8]\d\s*\/\s*\d{2,3}[a-z]?\s*\)/gi, ' ')
    .replace(
      /(?:model|modelo|模特)[^0-9.\n,;|/]{0,24}(?:(?:[456]\s*(?:'|ft)\s*\d{0,2}\s*"?)|(?:1[5-9]\d)\s*(?:cm|厘米|公分)?)/gi,
      ' ',
    )
    .replace(
      /(?:i'm|i am|im|my\s*height(?:\s*is)?|viewer|buyer|mido|我(?:身高)?|本人(?:身高)?|身高)\s*[:：=]?\s*(?:(?:[456]\s*(?:'|ft)\s*\d{0,2}\s*"?)|(?:14[5-9]|1[5-9]\d|20[0-5])\s*(?:cm|厘米|公分)?)/gi,
      ' ',
    )
    .replace(
      /(?:sleeve\s*length|inseam|half\s*(?:bust|chest|waist|hips?)|1\/2\s*(?:bust|chest|waist|hips?)|pit[\s-]*to[\s-]*pit|bust|chest|pecho|waist|cintura|hips?|cadera|cuff|袖长|裤长|内长|半胸围|1\/2胸围|胸围|半腰围|1\/2腰围|腰围|半臀围|1\/2臀围|臀围|袖口)\s*[:：=]?\s*\d{1,4}(?:\.\d+)?\s*(?:"|''|in\b|inch|inches|pulgadas|mm|毫米|cm|厘米|公分)?/gi,
      ' ',
    );

  // Order of precedence prevents unit misparsing (inches -> millimeters -> labeled cm -> bare natural "<N>cm <category>"):
  const lenKeywordPrefix =
    '(?:back\\s*length|center\\s*back(?:\\s*length)?|garment\\s*length|total\\s*length|body\\s*length|length|largo(?:\\s*total)?|衣长|裙长|后中长|全长)';
  const inchUnit = '(?:"|\'\'|in\\b|inch|inches|pulgadas)';

  const lenInchMatch =
    cleanedForLength.match(
      new RegExp(`${lenKeywordPrefix}\\s*[:：=]?\\s*(\\d{2}(?:\\.\\d+)?)\\s*${inchUnit}`, 'i'),
    ) ??
    cleanedForLength.match(
      new RegExp(`(\\d{2}(?:\\.\\d+)?)\\s*${inchUnit}\\s*(?:total\\s*|back\\s*)?(?:length|long)?`, 'i'),
    );

  const lenMmMatch =
    cleanedForLength.match(
      new RegExp(`${lenKeywordPrefix}\\s*[:：=]?\\s*(\\d{3,4}(?:\\.\\d+)?)\\s*(?:mm|毫米)\\b`, 'i'),
    ) ??
    cleanedForLength.match(
      /(\d{3,4}(?:\.\d+)?)\s*(?:mm|毫米)\s*(?:back\s*)?(?:length|largo|衣长|裙长|长)/i,
    );

  // Notice `(?!\d)` prevents `"1180mm"` from truncating to `"118"`!
  const labeledLenCmMatch = cleanedForLength.match(
    new RegExp(`${lenKeywordPrefix}\\s*[:：=]?\\s*(\\d{2,3}(?:\\.\\d+)?)(?!\\d)\\s*(?:cm|厘米|公分)?`, 'i'),
  );

  if (lenInchMatch) {
    const inches = Number(lenInchMatch[1]);
    if (Number.isFinite(inches) && inches >= 14 && inches <= 61) {
      out.garmentLengthCm = Math.min(155, Math.max(36, Math.round(inches * 2.54)));
    }
  } else if (lenMmMatch) {
    const mm = Number(lenMmMatch[1]);
    const cm = Math.round(mm / 10);
    if (Number.isFinite(cm) && cm >= 36 && cm <= 155) {
      out.garmentLengthCm = cm;
    }
  } else if (labeledLenCmMatch) {
    const val = Number(labeledLenCmMatch[1]);
    if (Number.isFinite(val) && val >= 36 && val <= 155) {
      out.garmentLengthCm = Math.round(val);
    }
  } else {
    // Scan all bare `<N>cm` candidates so leading heights >= 145cm never shadow a subsequent `124cm coat`!
    const bareCmRe =
      /(\d{2,3}(?:\.\d+)?)(?!\d)\s*(?:cm|厘米|公分)\s*(?:back\s*)?(?:length|largo|衣长|裙长|长)?/gi;
    let bm: RegExpExecArray | null;
    while ((bm = bareCmRe.exec(cleanedForLength)) !== null) {
      const val = Number(bm[1]);
      if (!Number.isFinite(val) || val < 36 || val > 144) continue;
      const prefixCtx = bm.index > 0 ? cleanedForLength.slice(Math.max(0, bm.index - 18), bm.index) : '';
      if (/(?:model|modelo|模特|身高|height|mido|i am|i'm|im )\s*$/i.test(prefixCtx)) continue;
      out.garmentLengthCm = Math.round(val);
      break;
    }
  }

  // 4. Shoulder width extraction (`in`, `mm`, `cm`)
  const shoulderPrefix = '(?:across\\s*shoulder|shoulder\\s*width|shoulders?|hombros?|肩宽)';
  const shoulderInchMatch = lower.match(
    new RegExp(`${shoulderPrefix}\\s*[:：=]?\\s*(\\d{2}(?:\\.\\d+)?)\\s*${inchUnit}`, 'i'),
  );
  const shoulderMmMatch = lower.match(
    new RegExp(`${shoulderPrefix}\\s*[:：=]?\\s*(\\d{3}(?:\\.\\d+)?)\\s*(?:mm|毫米)\\b`, 'i'),
  );
  const shoulderCmMatch = lower.match(
    new RegExp(`${shoulderPrefix}\\s*[:：=]?\\s*(\\d{2}(?:\\.\\d+)?)(?!\\d)\\s*(?:cm|厘米|公分)?`, 'i'),
  );
  if (shoulderInchMatch) {
    const cm = Math.round(Number(shoulderInchMatch[1]) * 2.54);
    if (cm >= 30 && cm <= 68) out.shoulderCm = cm;
  } else if (shoulderMmMatch) {
    const cm = Math.round(Number(shoulderMmMatch[1]) / 10);
    if (cm >= 30 && cm <= 68) out.shoulderCm = cm;
  } else if (shoulderCmMatch) {
    const cm = Math.round(Number(shoulderCmMatch[1]));
    if (cm >= 30 && cm <= 68) out.shoulderCm = cm;
  }

  // 4.5. Buyer self-contours (bust / waist / hip) & zero-tape Usual Size Rosetta extraction
  const usualSize = extractBuyerUsualSizeFromText(text);
  if (usualSize !== undefined) {
    out.usualSize = usualSize;
  }
  const selfBust = extractBuyerSelfBustCm(text);
  if (selfBust !== undefined) {
    out.viewerBustCm = selfBust;
  }
  const selfWaist = extractBuyerSelfWaistCm(text);
  if (selfWaist !== undefined) {
    out.viewerWaistCm = selfWaist;
  }
  const selfHip = extractBuyerSelfHipCm(text);
  if (selfHip !== undefined) {
    out.viewerHipCm = selfHip;
  }
  const scrubbedForGarmentContours = lower
    .replace(
      /(?:my\s*(?:bust|chest|waist|hips?)|buyer\s*(?:bust|chest|waist|hips?)|wearer\s*(?:bust|chest|waist|hips?)|mi\s*(?:pecho|busto|cintura|cadera)|我(?:的)?(?:胸围|腰围|臀围)|本人(?:胸围|腰围|臀围)|净(?:胸围|腰围|臀围))\s*[:：=]?\s*\d{2,3}(?:\.\d+)?\s*(?:"|''|in\b|inch(?:es)?\b|cm\b|厘米|公分)?/gi,
      ' ',
    )
    .replace(
      /(?:^|[\s,;])(?:14[5-9]|1[5-9]\d|20[0-5])\s*(?:cm|厘米|公分)?[\s,/]+(?:(?:bust|chest|pecho|waist|cintura|hips?|cadera|胸围|腰围|臀围)\s*[:：=]?\s*\d{2,3}(?:\.\d+)?\s*(?:"|in\b|cm\b|厘米)?|\d{2,3}(?:\.\d+)?\s*(?:"|in\b|cm\b|厘米)?\s*(?:bust|chest|waist|cintura|hips?|cadera|胸围|腰围|臀围))/gi,
      ' ',
    );

  const bustMatch = scrubbedForGarmentContours.match(
    /(half\s*(?:bust|chest)|1\/2\s*(?:bust|chest)|pit[\s-]*to[\s-]*pit|(?:bust|chest)\s*width|flat\s*(?:bust|chest)|半胸围|1\/2胸围|bust|chest|pecho|胸围)\s*[:：=]\s*(\d{2,4}(?:\.\d+)?)\s*("|''|in\b|inch(?:es)?\b|pulgadas\b|mm\b|毫米|cm\b|厘米|公分)?/i,
  );
  if (bustMatch) {
    const isHalf = /half|1\/2|pit|width|flat|半/.test(bustMatch[1].toLowerCase());
    const fullBust = convertRawBustCellToFullCm(
      Number(bustMatch[2]),
      bustMatch[3],
      'cm',
      isHalf,
    );
    if (fullBust !== undefined) out.garmentBustCm = fullBust;
  }

  const waistMatch = scrubbedForGarmentContours.match(
    /(half\s*waist|1\/2\s*waist|waist\s*width|flat\s*waist|半腰围|1\/2腰围|waist|cintura|腰围)\s*[:：=]\s*(\d{2,4}(?:\.\d+)?)\s*("|''|in\b|inch(?:es)?\b|pulgadas\b|mm\b|毫米|cm\b|厘米|公分)?/i,
  );
  if (waistMatch) {
    const isHalf = /half|1\/2|width|flat|半/.test(waistMatch[1].toLowerCase());
    const fullWaist = convertRawWaistCellToFullCm(
      Number(waistMatch[2]),
      waistMatch[3],
      'cm',
      isHalf,
    );
    if (fullWaist !== undefined) out.garmentWaistCm = fullWaist;
  }

  const hipMatch = scrubbedForGarmentContours.match(
    /(half\s*hips?|1\/2\s*hips?|hips?\s*width|flat\s*hips?|半臀围|1\/2臀围|hips?|cadera|臀围)\s*[:：=]\s*(\d{2,4}(?:\.\d+)?)\s*("|''|in\b|inch(?:es)?\b|pulgadas\b|mm\b|毫米|cm\b|厘米|公分)?/i,
  );
  if (hipMatch) {
    const isHalf = /half|1\/2|width|flat|半/.test(hipMatch[1].toLowerCase());
    const fullHip = convertRawHipCellToFullCm(
      Number(hipMatch[2]),
      hipMatch[3],
      'cm',
      isHalf,
    );
    if (fullHip !== undefined) out.garmentHipCm = fullHip;
  }

  // 5. Store model height extraction ("Model is 178cm", "Model (52kg, 175cm)", "Model is 5'10", "模特身高 176")
  const modelCmMatch = lower.match(
    /(?:model|modelo|模特)(?:\s*\([^)]{0,24}?(1[5-9]\d)(?!\d|\s*(?:lbs?|pounds?|kg|公斤|斤))|(?:\s*(?:体重|weight)?\s*\d{2,3}\s*(?:kg|公斤|斤|lbs?)[\s,/]+|[^0-9.\n,;|/]{0,20})(1[5-9]\d)(?!\d|\s*(?:lbs?|pounds?|kg|公斤|斤)))\s*(?:cm|厘米|公分)?/i,
  );
  const modelFtMatch = lower.match(
    /(?:model|modelo|模特)(?:\s*\([^)]{0,24}?|[^0-9.\n,;|/]{0,20})([56])\s*(?:'|ft)\s*(\d{1,2})(?!\d)/i,
  );
  const extractedModelCm = modelCmMatch ? Number(modelCmMatch[1] ?? modelCmMatch[2]) : NaN;
  if (Number.isFinite(extractedModelCm)) {
    if (extractedModelCm >= 155 && extractedModelCm <= 195) out.modelHeightCm = extractedModelCm;
  } else if (modelFtMatch) {
    const ft = Number(modelFtMatch[1]);
    const inch = Number(modelFtMatch[2]);
    if (inch >= 0 && inch <= 11) {
      const mh = Math.round((ft * 12 + inch) * 2.54);
      if (mh >= 155 && mh <= 195) out.modelHeightCm = mh;
    }
  }

  return out;
}

const SIZE_TOKEN_BODY =
  '(?:(?:XXS|XS|XXL|XL|S|M|L)|(?:(?:EU|FR)\\s*(?:3[2468]|4[02468]))|(?:IT\\s*(?:3[68]|4[02468]|5[02]))|(?:(?:US|UK)\\s*(?:20|18|16|14|12|10|8|6|4|2|0))|(?:JP\\s*(?:15|13|11|9|7|5)))(?![0-9A-Za-z])';

function collapseDualRegionSizeAliases(input: string): string {
  // 1. Scrub third-person model-wear narrative clauses ("Model (175cm, 52kg) wears size S",
  //    "模特身高172cm 体重49kg 试穿S码") and first-person buyer usual-size preambles ("usually wear S",
  //    "平时穿S码") BEFORE size-row segmentation so neither creates a phantom "S" row (Bug B60 / C46)!
  const withoutNarratives = input
    .replace(
      /(?:model|modelo|模特)[^.。;；\n/|]{0,56}?(?:wears?|wearing|in\s+size|is\s+in|lleva|usa|试穿|身穿|穿)\s*(?:a\s+|la\s+)?(?:size|talla|尺码|码)?\s*(?:1[5-8]\d\s*\/\s*\d{2,3}[a-z]?|(?:xxs|xs|s|m|l|xl|xxl)|(?:(?:eu|fr|it|us|uk|jp)\s*\d{1,2}))\s*码?(?:\s*[.。;；])?/gi,
      ' ',
    )
    .replace(
      /(?:i\s+(?:usually\s+|normally\s+)?wear|usually(?:\s+wear|\s+a|\s+in)?(?:\s+size)?|normally(?:\s+wear)?(?:\s+size)?|my\s+usual\s+size(?:\s+is)?|normalmente\s+(?:uso|llevo)|suelo\s+(?:usar|llevar)|talla\s+habitual|我?(?:平时|日常|一般|通常)(?:都?穿)?(?:尺?码)?|本人(?:平时)?穿|我的?常穿尺?码)\s*[:：=]?\s*(?:1[5-8]\d\s*\/\s*\d{2,3}[a-z]?|(?:us|uk)\s*\d{1,2}|(?:eu|fr|it|jp)\s*\d{1,2}|xxs|xs|s|m|l|xl|xxl)\s*码?/gi,
      ' ',
    );

  // 2. Collapse "EU 36 / US 4" or "S / EU 36" or "UK 8 / US 4" into the primary size label
  //    so dual-region e-commerce headers don't split one row into an empty first segment.
  const dualRe = new RegExp(
    `(\\b${SIZE_TOKEN_BODY})\\s*(?:\\/|\\()\\s*${SIZE_TOKEN_BODY}\\)?`,
    'gi',
  );
  return withoutNarratives
    .replace(/\(\s*1[5-8]\d\s*\/\s*\d{2,3}[a-z]?\s*\)/gi, ' ')
    .replace(dualRe, '$1');
}

function detectTableDefaultUnit(rawText: string): 'cm' | 'in' | 'mm' {
  if (/(?:\(\s*(?:in|inch|inches)\s*\)|unit\s*[:：]?\s*inch|单位\s*[:：]?\s*英寸)/i.test(rawText)) {
    return 'in';
  }
  if (/(?:\(\s*mm\s*\)|unit\s*[:：]?\s*mm|单位\s*[:：]?\s*毫米)/i.test(rawText)) {
    return 'mm';
  }
  return 'cm';
}

function convertRawCellToCm(
  val: number,
  unitRaw: string | undefined,
  defaultUnit: 'cm' | 'in' | 'mm',
  minCm: number,
  maxCm: number,
): number | undefined {
  if (!Number.isFinite(val) || val <= 0) return undefined;
  const u = (unitRaw || '').toLowerCase();
  // Reject non-linear mass units (`kg`, `lbs`, `斤`) so body-weight cells NEVER masquerade as garment cm!
  if (u === 'kg' || u === '公斤' || u === '千克' || u === '斤' || u.startsWith('lb') || u.startsWith('pound')) {
    return undefined;
  }
  let cm: number;
  if (u === '"' || u.startsWith('in') || u.startsWith('pulg')) {
    cm = Math.round(val * 2.54);
  } else if (u === 'mm' || u === '毫米') {
    cm = Math.round(val / 10);
  } else if (u === 'cm' || u === '厘米' || u === '公分') {
    cm = Math.round(val);
  } else if (defaultUnit === 'in') {
    cm = Math.round(val * 2.54);
  } else if (defaultUnit === 'mm') {
    cm = Math.round(val / 10);
  } else {
    cm = Math.round(val);
  }
  return cm >= minCm && cm <= maxCm ? cm : undefined;
}

function extractNumericCellsFromLine(
  line: string,
): Array<{ value: number; unit?: string }> {
  const cells: Array<{ value: number; unit?: string }> = [];
  // Keep numeric ranges like "45-52kg" or "86~90cm" as a SINGLE logical column cell so Format 2
  // column indices NEVER shift right when a Taobao/boutique table includes a Weight range column!
  const cellRe =
    /(\d{1,4}(?:\.\d+)?)(?:\s*[-~～]\s*(\d{1,4}(?:\.\d+)?))?\s*("|in(?:ch(?:es)?)?\b|pulgadas\b|mm\b|毫米|cm\b|厘米|公分|kg\b|公斤|千克|斤|lbs?\b|pounds?\b)?/gi;
  let m: RegExpExecArray | null;
  while ((m = cellRe.exec(line)) !== null) {
    const lo = Number(m[1]);
    const hi = m[2] !== undefined ? Number(m[2]) : lo;
    cells.push({ value: (lo + hi) / 2, unit: m[3] });
  }
  return cells;
}

/**
 * Zero-Restriction 3-Format Multi-Size Store Chart Parser (<0.3ms, $0 AI tokens, Invariant I-29a):
 * Supports all 3 real-world copy-paste layouts from Zara, Uniqlo, COS, SSENSE, Net-a-Porter, Shopify, & Taobao:
 * 1. Transposed Matrix Table (`XS  S  M  L` across columns; `Chest`, `Shoulder`, `Back Length` down rows)
 * 2. Column-Header Row Table (`Size | Bust | Shoulder | Back Length` across top; one size per line)
 * 3. Inline / Freeform Multi-Size Paste (`XS: Back length 104cm / S: Back length 110cm...`, dual-region `EU 36 / US 4`)
 */
export function parseMultiSizeStoreTable(rawText: string): MultiSizeChartRow[] {
  const rawNorm = normalizeMeasurementTypography(rawText || '').trim();
  if (!rawNorm) return [];
  const normalized = collapseDualRegionSizeAliases(rawNorm);
  const defaultUnit = detectTableDefaultUnit(normalized);

  const lines = normalized
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // -------------------------------------------------------------------------
  // FORMAT 1 & 2: Multi-Line Structured HTML / Spreadsheet Table Paste
  // -------------------------------------------------------------------------
  if (lines.length >= 2) {
    const sizeHeaderGlobalRe = new RegExp(
      `(?:^|[\\s|/,;·•])(?:(?:size|talla|尺码|码)\\s*)?(${SIZE_TOKEN_BODY})(?=[\\s|/,;:：=\\-]|$)`,
      'gi',
    );

    // FORMAT 1: Transposed Matrix (Header row has >= 2 Size labels, later row starts with Length label)
    for (let hIdx = 0; hIdx < Math.min(3, lines.length - 1); hIdx++) {
      const hdr = lines[hIdx];
      // Reject header line if it already contains standalone measurement numbers >= 50 (e.g. inline rows)
      const withoutSizeNums = hdr.replace(new RegExp(SIZE_TOKEN_BODY, 'gi'), ' ');
      if (/\b\d{2,4}(?:\.\d+)?\b/.test(withoutSizeNums)) continue;

      const colSizes: string[] = [];
      let sm: RegExpExecArray | null;
      sizeHeaderGlobalRe.lastIndex = 0;
      while ((sm = sizeHeaderGlobalRe.exec(hdr)) !== null) {
        const lbl = sm[1].toUpperCase().replace(/\s+/g, '');
        if (!colSizes.includes(lbl)) colSizes.push(lbl);
      }

      if (colSizes.length >= 2) {
        let lengthCells: Array<{ value: number; unit?: string }> | null = null;
        let shoulderCells: Array<{ value: number; unit?: string }> | null = null;
        let bustCells: Array<{ value: number; unit?: string }> | null = null;
        let bustIsHalf = false;
        let waistCells: Array<{ value: number; unit?: string }> | null = null;
        let waistIsHalf = false;
        let hipCells: Array<{ value: number; unit?: string }> | null = null;
        let hipIsHalf = false;

        for (let rIdx = hIdx + 1; rIdx < lines.length; rIdx++) {
          const rowLine = lines[rIdx];
          if (/^(?:sleeve(?:\s*length)?|inseam|manga|袖长|裤长|内长)\b/i.test(rowLine)) {
            continue;
          }
          const lenRowMatch = rowLine.match(
            /^(?:back\s*length|center\s*back(?:\s*length)?|garment\s*length|total\s*length|body\s*length|length|largo(?:\s*total)?|衣长|裙长|后中长|全长)\b(.*)$/i,
          );
          if (lenRowMatch && !lengthCells) {
            const rowUnit = detectTableDefaultUnit(rowLine) !== 'cm' ? detectTableDefaultUnit(rowLine) : defaultUnit;
            const rawCells = extractNumericCellsFromLine(lenRowMatch[1]);
            if (rawCells.length >= 2) {
              lengthCells = rawCells.map((c) => ({
                value: c.value,
                unit: c.unit || (rowUnit !== 'cm' ? rowUnit : undefined),
              }));
            }
            continue;
          }
          const shRowMatch = rowLine.match(
            /^(?:across\s*shoulder|shoulder\s*width|shoulders?|hombros?|肩宽)\b(.*)$/i,
          );
          if (shRowMatch && !shoulderCells) {
            const rowUnit = detectTableDefaultUnit(rowLine) !== 'cm' ? detectTableDefaultUnit(rowLine) : defaultUnit;
            const rawCells = extractNumericCellsFromLine(shRowMatch[1]);
            if (rawCells.length >= 2) {
              shoulderCells = rawCells.map((c) => ({
                value: c.value,
                unit: c.unit || (rowUnit !== 'cm' ? rowUnit : undefined),
              }));
            }
            continue;
          }
          const bustRowMatch = rowLine.match(
            /^(half\s*(?:bust|chest)|1\/2\s*(?:bust|chest)|pit[\s-]*to[\s-]*pit|(?:bust|chest)\s*width|flat\s*(?:bust|chest)|半胸围|1\/2胸围|bust|chest|pecho|胸围)\b(.*)$/i,
          );
          if (bustRowMatch && !bustCells) {
            const rowUnit = detectTableDefaultUnit(rowLine) !== 'cm' ? detectTableDefaultUnit(rowLine) : defaultUnit;
            const rawCells = extractNumericCellsFromLine(bustRowMatch[2]);
            if (rawCells.length >= 2) {
              bustIsHalf = /half|1\/2|pit|width|flat|半/.test(bustRowMatch[1].toLowerCase());
              bustCells = rawCells.map((c) => ({
                value: c.value,
                unit: c.unit || (rowUnit !== 'cm' ? rowUnit : undefined),
              }));
            }
            continue;
          }
          const waistRowMatch = rowLine.match(
            /^(half\s*waist|1\/2\s*waist|waist\s*width|flat\s*waist|半腰围|1\/2腰围|waist|cintura|腰围)\b(.*)$/i,
          );
          if (waistRowMatch && !waistCells) {
            const rowUnit = detectTableDefaultUnit(rowLine) !== 'cm' ? detectTableDefaultUnit(rowLine) : defaultUnit;
            const rawCells = extractNumericCellsFromLine(waistRowMatch[2]);
            if (rawCells.length >= 2) {
              waistIsHalf = /half|1\/2|width|flat|半/.test(waistRowMatch[1].toLowerCase());
              waistCells = rawCells.map((c) => ({
                value: c.value,
                unit: c.unit || (rowUnit !== 'cm' ? rowUnit : undefined),
              }));
            }
            continue;
          }
          const hipRowMatch = rowLine.match(
            /^(half\s*hips?|1\/2\s*hips?|hips?\s*width|flat\s*hips?|半臀围|1\/2臀围|hips?|cadera|臀围)\b(.*)$/i,
          );
          if (hipRowMatch && !hipCells) {
            const rowUnit = detectTableDefaultUnit(rowLine) !== 'cm' ? detectTableDefaultUnit(rowLine) : defaultUnit;
            const rawCells = extractNumericCellsFromLine(hipRowMatch[2]);
            if (rawCells.length >= 2) {
              hipIsHalf = /half|1\/2|width|flat|半/.test(hipRowMatch[1].toLowerCase());
              hipCells = rawCells.map((c) => ({
                value: c.value,
                unit: c.unit || (rowUnit !== 'cm' ? rowUnit : undefined),
              }));
            }
          }
        }

        if (lengthCells && lengthCells.length >= 2) {
          const matrixRows: MultiSizeChartRow[] = [];
          const count = Math.min(7, colSizes.length, lengthCells.length);
          for (let j = 0; j < count; j++) {
            const lenCm = convertRawCellToCm(
              lengthCells[j].value,
              lengthCells[j].unit,
              defaultUnit,
              36,
              155,
            );
            if (lenCm === undefined) continue;
            const shCell = shoulderCells?.[j];
            const shoulderCm = shCell
              ? convertRawCellToCm(shCell.value, shCell.unit, defaultUnit, 30, 68)
              : undefined;
            const bCell = bustCells?.[j];
            const garmentBustCm = bCell
              ? convertRawBustCellToFullCm(bCell.value, bCell.unit, defaultUnit, bustIsHalf)
              : undefined;
            const wCell = waistCells?.[j];
            const garmentWaistCm = wCell
              ? convertRawWaistCellToFullCm(wCell.value, wCell.unit, defaultUnit, waistIsHalf)
              : undefined;
            const hCell = hipCells?.[j];
            const garmentHipCm = hCell
              ? convertRawHipCellToFullCm(hCell.value, hCell.unit, defaultUnit, hipIsHalf)
              : undefined;
            matrixRows.push({
              sizeLabel: colSizes[j],
              garmentLengthCm: lenCm,
              shoulderCm,
              ...(garmentBustCm !== undefined ? { garmentBustCm } : {}),
              ...(garmentWaistCm !== undefined ? { garmentWaistCm } : {}),
              ...(garmentHipCm !== undefined ? { garmentHipCm } : {}),
            });
          }
          if (matrixRows.length >= 2) return matrixRows;
        }
      }
    }

    // FORMAT 2: Column-Header Row Table (`Size | Bust | Shoulder | Back Length` on header line)
  }

  // FORMAT 2 (Multi-Line AND HTML5-<input>-Flattened Single-Line Column-Header Tables, Invariant I-29c / Bug B40 Fix):
  // Even when `<input type="text">` strips `\n` into spaces ("Size | Bust | Shoulder | Back Length XS | 92 | 41 | 104 S | 96..."),
  // isolate the header prefix before the first `<SizeToken> <Number>` row start and segment logical rows by `<SizeToken> <Number>`!
  {
    const semanticColRe =
      /(sleeve(?:\s*length)?|inseam|manga|袖长|裤长)|((?:across\s*)?shoulders?(?:\s*width)?|hombros?|肩宽)|((?:back|center\s*back|garment|total|body)\s*length|length|largo(?:\s*total)?|衣长|裙长|后中长|全长)|(half\s*(?:bust|chest)|1\/2\s*(?:bust|chest)|pit[\s-]*to[\s-]*pit|(?:bust|chest)\s*width|flat\s*(?:bust|chest)|半胸围|1\/2胸围)|(bust|chest|pecho|胸围)|(half\s*waist|1\/2\s*waist|waist\s*width|flat\s*waist|半腰围|1\/2腰围)|(waist|cintura|腰围)|(half\s*hips?|1\/2\s*hips?|hips?\s*width|flat\s*hips?|半臀围|1\/2臀围)|(hips?|cadera|臀围)|(hem|下摆|cuff|袖口|weight|体重)|(size|talla|尺码|号型)/gi;

    const rowBoundaryRe = new RegExp(
      `(?:^|[\\s|/,;·•\\n\\r])(?:(?:size|talla|尺码|码)\\s*)?(${SIZE_TOKEN_BODY})(?=[\\s|/,;:：=\\-]+\\d)`,
      'gi',
    );
    const rowStarts: Array<{ sizeLabel: string; matchIndex: number; cellsStart: number }> = [];
    let rbm: RegExpExecArray | null;
    while ((rbm = rowBoundaryRe.exec(normalized)) !== null) {
      rowStarts.push({
        sizeLabel: rbm[1].toUpperCase().replace(/\s+/g, ''),
        matchIndex: rbm.index,
        cellsStart: rbm.index + rbm[0].length,
      });
    }

    if (rowStarts.length >= 2 && rowStarts[0].matchIndex > 0) {
      // Scrub buyer self-measurement preamble (e.g. "162cm | my hip 99cm | Size | Bust | Hip | Back Length")
      // before scanning column headers so preamble keywords NEVER shift column indices!
      const hdrPrefix = normalized
        .slice(0, rowStarts[0].matchIndex)
        .replace(
          /(?:my\s*(?:bust|chest|waist|hips?)|buyer\s*(?:bust|chest|waist|hips?)|wearer\s*(?:bust|chest|waist|hips?)|mi\s*(?:pecho|busto|cintura|cadera)|我(?:的)?(?:胸围|腰围|臀围)|本人(?:胸围|腰围|臀围)|净(?:胸围|腰围|臀围))\s*[:：=]?\s*\d{2,3}(?:\.\d+)?\s*(?:"|''|in\b|inch(?:es)?\b|cm\b|厘米|公分)?/gi,
          ' ',
        )
        .replace(
          /(?:^|[\s,;])(?:14[5-9]|1[5-9]\d|20[0-5])\s*(?:cm|厘米|公分)?[\s,/]+(?:(?:bust|chest|pecho|waist|cintura|hips?|cadera|胸围|腰围|臀围)\s*[:：=]?\s*\d{2,3}(?:\.\d+)?\s*(?:"|in\b|cm\b|厘米)?|\d{2,3}(?:\.\d+)?\s*(?:"|in\b|cm\b|厘米)?\s*(?:bust|chest|waist|cintura|hips?|cadera|胸围|腰围|臀围))/gi,
          ' ',
        )
        .replace(/\b1\/2\b/g, 'half');

      const metricCols: Array<
        | 'sleeve'
        | 'shoulder'
        | 'length'
        | 'half_bust'
        | 'bust'
        | 'half_waist'
        | 'waist'
        | 'half_hip'
        | 'hip'
        | 'other'
      > = [];
      let sawHeaderKeyword = false;
      let cmMatch: RegExpExecArray | null;
      semanticColRe.lastIndex = 0;
      while ((cmMatch = semanticColRe.exec(hdrPrefix)) !== null) {
        if (cmMatch[1]) {
          metricCols.push('sleeve');
          sawHeaderKeyword = true;
        } else if (cmMatch[2]) {
          metricCols.push('shoulder');
          sawHeaderKeyword = true;
        } else if (cmMatch[3]) {
          metricCols.push('length');
          sawHeaderKeyword = true;
        } else if (cmMatch[4]) {
          metricCols.push('half_bust');
          sawHeaderKeyword = true;
        } else if (cmMatch[5]) {
          metricCols.push('bust');
          sawHeaderKeyword = true;
        } else if (cmMatch[6]) {
          metricCols.push('half_waist');
          sawHeaderKeyword = true;
        } else if (cmMatch[7]) {
          metricCols.push('waist');
          sawHeaderKeyword = true;
        } else if (cmMatch[8]) {
          metricCols.push('half_hip');
          sawHeaderKeyword = true;
        } else if (cmMatch[9]) {
          metricCols.push('hip');
          sawHeaderKeyword = true;
        } else if (cmMatch[10]) {
          metricCols.push('other');
          sawHeaderKeyword = true;
        } else if (cmMatch[11]) {
          sawHeaderKeyword = true;
        }
      }

      const lengthColIdx = metricCols.indexOf('length');
      const shoulderColIdx = metricCols.indexOf('shoulder');
      const bustColIdx = metricCols.findIndex((c) => c === 'bust' || c === 'half_bust');
      const bustColIsHalf = bustColIdx >= 0 && metricCols[bustColIdx] === 'half_bust';
      const waistColIdx = metricCols.findIndex((c) => c === 'waist' || c === 'half_waist');
      const waistColIsHalf = waistColIdx >= 0 && metricCols[waistColIdx] === 'half_waist';
      const hipColIdx = metricCols.findIndex((c) => c === 'hip' || c === 'half_hip');
      const hipColIsHalf = hipColIdx >= 0 && metricCols[hipColIdx] === 'half_hip';
      if (sawHeaderKeyword && lengthColIdx >= 0 && metricCols.length >= 2) {
        const tableRows: MultiSizeChartRow[] = [];
        const seenSizes = new Set<string>();

        for (let i = 0; i < rowStarts.length; i++) {
          const cur = rowStarts[i];
          if (seenSizes.has(cur.sizeLabel)) continue;
          const segEnd = i + 1 < rowStarts.length ? rowStarts[i + 1].matchIndex : normalized.length;
          const rowBody = normalized.slice(cur.cellsStart, segEnd);
          const cells = extractNumericCellsFromLine(rowBody);
          if (cells.length <= lengthColIdx) continue;
          const lenCell = cells[lengthColIdx];
          const lenCm = convertRawCellToCm(lenCell.value, lenCell.unit, defaultUnit, 36, 155);
          if (lenCm === undefined) continue;
          const shCell =
            shoulderColIdx >= 0 && shoulderColIdx < cells.length
              ? cells[shoulderColIdx]
              : undefined;
          const shoulderCm = shCell
            ? convertRawCellToCm(shCell.value, shCell.unit, defaultUnit, 30, 68)
            : undefined;
          const bCell =
            bustColIdx >= 0 && bustColIdx < cells.length ? cells[bustColIdx] : undefined;
          const garmentBustCm = bCell
            ? convertRawBustCellToFullCm(bCell.value, bCell.unit, defaultUnit, bustColIsHalf)
            : undefined;
          const wCell =
            waistColIdx >= 0 && waistColIdx < cells.length ? cells[waistColIdx] : undefined;
          const garmentWaistCm = wCell
            ? convertRawWaistCellToFullCm(wCell.value, wCell.unit, defaultUnit, waistColIsHalf)
            : undefined;
          const hCell =
            hipColIdx >= 0 && hipColIdx < cells.length ? cells[hipColIdx] : undefined;
          const garmentHipCm = hCell
            ? convertRawHipCellToFullCm(hCell.value, hCell.unit, defaultUnit, hipColIsHalf)
            : undefined;
          seenSizes.add(cur.sizeLabel);
          tableRows.push({
            sizeLabel: cur.sizeLabel,
            garmentLengthCm: lenCm,
            shoulderCm,
            ...(garmentBustCm !== undefined ? { garmentBustCm } : {}),
            ...(garmentWaistCm !== undefined ? { garmentWaistCm } : {}),
            ...(garmentHipCm !== undefined ? { garmentHipCm } : {}),
          });
          if (tableRows.length >= 7) break;
        }

        if (tableRows.length >= 2) return tableRows;
      }
    }
  }

  // -------------------------------------------------------------------------
  // FORMAT 3: Inline / Freeform Multi-Size Paste
  // -------------------------------------------------------------------------
  const headerRe = new RegExp(
    `(?:^|[\\s/|,;|\\n\\r·•])(?:(?:size|talla|尺码|码)\\s*)?(${SIZE_TOKEN_BODY})(?=[\\s:：=\\-|]|$)`,
    'gi',
  );

  const matches: Array<{ label: string; start: number; contentStart: number }> = [];
  let m: RegExpExecArray | null;
  while ((m = headerRe.exec(normalized)) !== null) {
    const rawLabel = m[1].toUpperCase().replace(/\s+/g, '');
    matches.push({
      label: rawLabel,
      start: m.index,
      contentStart: m.index + m[0].length,
    });
  }

  if (matches.length < 2) return [];

  const seen = new Set<string>();
  const rows: MultiSizeChartRow[] = [];

  for (let i = 0; i < matches.length; i++) {
    const cur = matches[i];
    if (seen.has(cur.label)) continue;
    const end = i + 1 < matches.length ? matches[i + 1].start : normalized.length;
    const rawSegment = normalized.slice(cur.contentStart, end);

    // Extract shoulder & bust/half-chest first before scrubbing non-length metrics
    let shoulderCm: number | undefined;
    const shMm = rawSegment.match(/(?:肩宽|shoulder|hombros?)[\s:：=-]*(\d{3}(?:\.\d+)?)\s*mm\b/i);
    const shIn = rawSegment.match(
      /(?:肩宽|shoulder|hombros?)[\s:：=-]*(\d{2}(?:\.\d+)?)\s*(?:"|in(?:ch(?:es)?)?\b)/i,
    );
    const shCm = rawSegment.match(
      /(?:肩宽|shoulder|hombros?)[\s:：=-]*(\d{2}(?:\.\d+)?)(?!\d)\s*(?:cm|厘米|公分)?/i,
    );
    if (shMm) {
      shoulderCm = convertRawCellToCm(Number(shMm[1]), 'mm', defaultUnit, 30, 68);
    } else if (shIn) {
      shoulderCm = convertRawCellToCm(Number(shIn[1]), 'in', defaultUnit, 30, 68);
    } else if (shCm) {
      shoulderCm = convertRawCellToCm(Number(shCm[1]), 'cm', defaultUnit, 30, 68);
    }

    let garmentBustCm: number | undefined;
    const bustSegMatch = rawSegment.match(
      /(half\s*(?:bust|chest)|1\/2\s*(?:bust|chest)|pit[\s-]*to[\s-]*pit|(?:bust|chest)\s*width|flat\s*(?:bust|chest)|半胸围|1\/2胸围|bust|chest|pecho|胸围)[\s:：=-]*(\d{2,4}(?:\.\d+)?)\s*("|''|in(?:ch(?:es)?)?\b|pulgadas\b|mm\b|毫米|cm\b|厘米|公分)?/i,
    );
    if (bustSegMatch) {
      const isHalf = /half|1\/2|pit|width|flat|半/.test(bustSegMatch[1].toLowerCase());
      garmentBustCm = convertRawBustCellToFullCm(
        Number(bustSegMatch[2]),
        bustSegMatch[3],
        defaultUnit,
        isHalf,
      );
    }

    let garmentWaistCm: number | undefined;
    const waistSegMatch = rawSegment.match(
      /(half\s*waist|1\/2\s*waist|waist\s*width|flat\s*waist|半腰围|1\/2腰围|waist|cintura|腰围)[\s:：=-]*(\d{2,4}(?:\.\d+)?)\s*("|''|in(?:ch(?:es)?)?\b|pulgadas\b|mm\b|毫米|cm\b|厘米|公分)?/i,
    );
    if (waistSegMatch) {
      const isHalf = /half|1\/2|width|flat|半/.test(waistSegMatch[1].toLowerCase());
      garmentWaistCm = convertRawWaistCellToFullCm(
        Number(waistSegMatch[2]),
        waistSegMatch[3],
        defaultUnit,
        isHalf,
      );
    }

    let garmentHipCm: number | undefined;
    const hipSegMatch = rawSegment.match(
      /(half\s*hips?|1\/2\s*hips?|hips?\s*width|flat\s*hips?|半臀围|1\/2臀围|hips?|cadera|臀围)[\s:：=-]*(\d{2,4}(?:\.\d+)?)\s*("|''|in(?:ch(?:es)?)?\b|pulgadas\b|mm\b|毫米|cm\b|厘米|公分)?/i,
    );
    if (hipSegMatch) {
      const isHalf = /half|1\/2|width|flat|半/.test(hipSegMatch[1].toLowerCase());
      garmentHipCm = convertRawHipCellToFullCm(
        Number(hipSegMatch[2]),
        hipSegMatch[3],
        defaultUnit,
        isHalf,
      );
    }

    // Strip non-length labeled measurements (Bust/Chest/Waist/Hip/Sleeve/Shoulder/Weight) AND standalone
    // `kg / 斤 / lbs` weight tokens so bare fallback NEVER grabs 52kg or Bust 96cm instead of Length 112cm!
    const segment = rawSegment
      .replace(
        /(?:建议体重|适合体重|参考体重|体重|weight|peso)\s*[:：=-]?\s*\d{1,3}(?:\.\d+)?(?:\s*[-~～/]\s*\d{1,3}(?:\.\d+)?)?\s*(?:kg|公斤|千克|斤|lbs?|pounds?)?/gi,
        ' ',
      )
      .replace(
        /\b\d{1,3}(?:\.\d+)?(?:\s*[-~～]\s*\d{1,3}(?:\.\d+)?)?\s*(?:kg\b|公斤|千克|斤|lbs?\b|pounds?\b)/gi,
        ' ',
      )
      .replace(
        /(?:half\s*(?:bust|chest|waist|hips?)|1\/2\s*(?:bust|chest|waist|hips?)|pit[\s-]*to[\s-]*pit|(?:bust|chest|waist|hips?)\s*width|flat\s*(?:bust|chest|waist|hips?)|半胸围|1\/2胸围|bust|chest|pecho|胸围|半腰围|1\/2腰围|waist|cintura|腰围|半臀围|1\/2臀围|hips?|cadera|臀围|sleeve(?:\s*length)?|manga|袖长|inseam|裤长|shoulders?|hombros?|肩宽|cuff|袖口)\s*[:：=-]?\s*\d{1,4}(?:\.\d+)?(?:\s*[-~～]\s*\d{1,4}(?:\.\d+)?)?\s*(?:"|in(?:ch(?:es)?)?\b|mm\b|毫米|cm\b|厘米|公分)?/gi,
        ' ',
      );

    let lenCm: number | undefined;
    const mmMatch = segment.match(
      /(?:衣长|裙长|后中长|全长|back\s*length|length|largo)?[\s:：=-]*(\d{3,4}(?:\.\d+)?)\s*(?:mm|毫米)\b/i,
    );
    const inMatch = segment.match(
      /(?:衣长|裙长|后中长|全长|back\s*length|length|largo)?[\s:：=-]*(\d{2}(?:\.\d+)?)\s*(?:"|in(?:ch(?:es)?)?\b|pulgadas\b)/i,
    );
    const labeledCmMatch = segment.match(
      /(?:衣长|裙长|后中长|全长|back\s*length|center\s*back|garment\s*length|total\s*length|length|largo)[\s:：=-]*(\d{2,3}(?:\.\d+)?)(?!\d)\s*(?:cm|厘米|公分)?/i,
    );
    const bareCmMatch = segment.match(
      /(?:^|[\s:：=-])(\d{2,3}(?:\.\d+)?)(?!\d)\s*(?:cm|厘米|公分)?/i,
    );

    if (mmMatch) {
      lenCm = convertRawCellToCm(Number(mmMatch[1]), 'mm', defaultUnit, 36, 155);
    } else if (inMatch) {
      lenCm = convertRawCellToCm(Number(inMatch[1]), 'in', defaultUnit, 36, 155);
    } else if (labeledCmMatch) {
      lenCm = convertRawCellToCm(Number(labeledCmMatch[1]), undefined, defaultUnit, 36, 155);
    } else if (bareCmMatch) {
      lenCm = convertRawCellToCm(Number(bareCmMatch[1]), undefined, defaultUnit, 36, 155);
    }

    if (lenCm === undefined) continue;

    seen.add(cur.label);
    rows.push({
      sizeLabel: cur.label,
      garmentLengthCm: lenCm,
      shoulderCm,
      ...(garmentBustCm !== undefined ? { garmentBustCm } : {}),
      ...(garmentWaistCm !== undefined ? { garmentWaistCm } : {}),
      ...(garmentHipCm !== undefined ? { garmentHipCm } : {}),
    });
    if (rows.length >= 7) break;
  }

  return rows.length >= 2 ? rows : [];
}

export interface MultiSizeTableContext {
  categoryOverride?: StoreFitCategory;
  modelHeightOverride?: number;
  hasStretchOverride?: boolean;
  studioHandle?: string;
  studioName?: string;
  studioWhatsapp?: string;
}

/**
 * Evaluates every row in a pasted multi-size chart against the buyer's exact height, frame & optional contours
 * (bust / waist / hip) and selects the #1 Winning Size (`argmax(optimalityScore)`, Invariants I-28, I-38, I-43 & I-66).
 * Preserves studio attribution (`Bug B75a` / `C60a` fix) and embeds the full `sizeMatrix` into `verdict.shareUrl`.
 */
export function evaluateMultiSizeStoreTable(
  rawText: string,
  viewer: {
    heightCm: number;
    build: BodyBuild;
    unit?: HeightUnit;
    bustCm?: number;
    waistCm?: number;
    hipCm?: number;
    usualSize?: UsualSizeTier;
    usualSizeOverridesText?: boolean;
    heightOverridesText?: boolean;
  },
  catalogLooks: FashionDesign[] = [],
  locale: Locale = 'en',
  origin = 'https://fashiontalk.app',
  context?: MultiSizeTableContext,
): MultiSizeVerdictSummary | null {
  const rows = parseMultiSizeStoreTable(rawText);
  if (rows.length < 2) return null;
  const canonicalMatrix = sanitizeSizeMatrix(rows);

  const baseMeta = parseStoreSizeChartText(rawText, {
    heightCm: viewer.heightCm,
    build: viewer.build,
  });
  const useExplicitTextHeight =
    !viewer.heightOverridesText && extractBuyerSelfHeightCm(rawText) !== undefined;
  const effectiveViewerHeightCm = useExplicitTextHeight
    ? (baseMeta.viewerHeightCm ?? viewer.heightCm)
    : viewer.heightCm;
  const effectiveViewerBuild = useExplicitTextHeight
    ? (baseMeta.viewerBuild ?? viewer.build)
    : viewer.build;
  const effectiveUsualSize = viewer.usualSizeOverridesText
    ? viewer.usualSize
    : (viewer.usualSize ?? baseMeta.usualSize);
  const rosettaContours = effectiveUsualSize
    ? estimateContoursFromUsualSize(effectiveUsualSize, effectiveViewerBuild)
    : null;

  // Explicit tape measurements ALWAYS override Rosetta usual-size estimates (Invariant I-51),
  // while keeping spec.viewerBustCm/WaistCm/HipCm undefined in pure zero-tape mode so /fit never
  // auto-expands optional tape sliders or shadows subsequent Usual Size pill clicks!
  const explicitViewerBustCm = viewer.bustCm ?? baseMeta.viewerBustCm;
  const explicitViewerWaistCm = viewer.waistCm ?? baseMeta.viewerWaistCm;
  const explicitViewerHipCm = viewer.hipCm ?? baseMeta.viewerHipCm;

  const effectiveViewerBustCm = explicitViewerBustCm ?? rosettaContours?.bustCm;
  const effectiveViewerWaistCm = explicitViewerWaistCm ?? rosettaContours?.waistCm;
  const effectiveViewerHipCm = explicitViewerHipCm ?? rosettaContours?.hipCm;

  const evaluated: EvaluatedMultiSizeRow[] = rows.map((row) => {
    const spec = sanitizeStoreFitSpec({
      category: context?.categoryOverride ?? baseMeta.category,
      hasStretch:
        context?.hasStretchOverride !== undefined ? context.hasStretchOverride : baseMeta.hasStretch,
      modelHeightCm: context?.modelHeightOverride ?? baseMeta.modelHeightCm,
      viewerHeightCm: effectiveViewerHeightCm,
      viewerBuild: effectiveViewerBuild,
      garmentLengthCm: row.garmentLengthCm,
      shoulderCm: row.shoulderCm,
      garmentBustCm: row.garmentBustCm,
      viewerBustCm: explicitViewerBustCm,
      garmentWaistCm: row.garmentWaistCm,
      viewerWaistCm: explicitViewerWaistCm,
      garmentHipCm: row.garmentHipCm,
      viewerHipCm: explicitViewerHipCm,
      usualSize: effectiveUsualSize,
      label: `Size ${row.sizeLabel}`,
      studioHandle: context?.studioHandle,
      studioName: context?.studioName,
      studioWhatsapp: context?.studioWhatsapp,
      sizeMatrix: canonicalMatrix,
    });
    const verdict = evaluateStoreGarmentVerdict(
      spec,
      catalogLooks,
      locale,
      viewer.unit ?? 'cm',
      origin,
    );
    const distFromGolden = Math.abs(spec.garmentLengthCm - verdict.goldenTargetCm);
    const bindFloor = spec.hasStretch ? -4 : 2;
    const waistBindFloor = spec.hasStretch ? -4 : 1;
    const bustDeficit =
      effectiveViewerBustCm !== undefined && row.garmentBustCm !== undefined
        ? Math.max(0, bindFloor - (row.garmentBustCm - effectiveViewerBustCm))
        : 0;
    const hipDeficit =
      spec.category !== 'top' && effectiveViewerHipCm !== undefined && row.garmentHipCm !== undefined
        ? Math.max(0, bindFloor - (row.garmentHipCm - effectiveViewerHipCm))
        : 0;
    const waistDeficit =
      effectiveViewerWaistCm !== undefined && row.garmentWaistCm !== undefined
        ? Math.max(0, waistBindFloor - (row.garmentWaistCm - effectiveViewerWaistCm))
        : 0;
    const totalBindDeficitCm = bustDeficit + hipDeficit + waistDeficit;

    const idealBustEase =
      spec.category === 'coat' || spec.category === 'trench' || spec.category === 'blazer' ? 8 : 5;
    const bustTieBreak =
      effectiveViewerBustCm !== undefined && row.garmentBustCm !== undefined
        ? Math.abs(row.garmentBustCm - effectiveViewerBustCm - idealBustEase) * 0.25
        : 0;
    const idealHipEase =
      spec.category === 'coat' || spec.category === 'trench' ? 8 : 5;
    const hipTieBreak =
      effectiveViewerHipCm !== undefined && row.garmentHipCm !== undefined
        ? Math.abs(row.garmentHipCm - effectiveViewerHipCm - idealHipEase) * 0.25
        : 0;
    const waistTieBreak =
      effectiveViewerWaistCm !== undefined && row.garmentWaistCm !== undefined
        ? Math.abs(row.garmentWaistCm - effectiveViewerWaistCm - 4) * 0.2
        : 0;
    // Invariant I-53 (Tailor's First Law / Counterexample C47 / Bug B61):
    // You can shorten a hem, you cannot invent missing chest/hip circumference!
    // Weighting totalBindDeficitCm by 100,000 (> max possible confidenceScore*1000 spread of 56,000)
    // enforces strict lexicographical non-binding dominance: D(r2) <= D(r1) - 1 ==> score(r2) > score(r1) ALWAYS,
    // while evaluating to 0 on all non-binding rows (preserving exact proportion ranking among wearable sizes).
    const optimalityScore =
      verdict.confidenceScore * 1000 -
      totalBindDeficitCm * 100_000 -
      distFromGolden -
      bustTieBreak -
      hipTieBreak -
      waistTieBreak;
    return {
      ...row,
      spec,
      verdict,
      totalBindDeficitCm,
      optimalityScore,
    };
  });

  let winningRow = evaluated[0];
  for (let i = 1; i < evaluated.length; i++) {
    if (evaluated[i].optimalityScore > winningRow.optimalityScore) {
      winningRow = evaluated[i];
    }
  }

  return {
    rows: evaluated,
    winningRow,
    winningSizeLabel: winningRow.sizeLabel,
    sizeDriftNotice: computeSizeDriftNotice(
      effectiveUsualSize,
      winningRow.sizeLabel,
      locale,
      winningRow.totalBindDeficitCm > 0,
    ),
  };
}

function describeHemZone(ratio: number, locale: Locale): string {
  if (ratio >= 0.96) {
    return pick(locale, {
      en: 'Floor-Sweeping (Drags in Flats)',
      es: 'Roza el Suelo (Arrastra sin Tacón)',
      zh: '触地风险区（平底鞋易拖地）',
    });
  }
  if (ratio >= 0.87) {
    return pick(locale, { en: 'Ankle-Grazing', es: 'Al Tobillo', zh: '及踝超长落点' });
  }
  if (ratio >= 0.72) {
    return pick(locale, {
      en: 'Golden Mid-Calf (Clean Midi)',
      es: 'Media Pantorrilla (Midi Ideal)',
      zh: '小腿肚黄金中长位',
    });
  }
  if (ratio >= 0.6) {
    return pick(locale, { en: 'At the Knee', es: 'A la Rodilla', zh: '齐膝位置' });
  }
  if (ratio >= 0.48) {
    return pick(locale, { en: 'Low-Hip / Upper Thigh', es: 'Cadera Baja', zh: '盖臀显腿长位' });
  }
  if (ratio >= 0.38) {
    return pick(locale, { en: 'Mid-Hip', es: 'Media Cadera', zh: '中臀利落位' });
  }
  return pick(locale, { en: 'High-Waist Cropped', es: 'Corto / Cintura Alta', zh: '高腰短款位' });
}

export function evaluateStoreGarmentVerdict(
  rawSpec: Partial<StoreFitSpec>,
  catalogLooks: FashionDesign[],
  locale: Locale,
  unit: 'cm' | 'ft' = 'cm',
  origin = 'https://fashiontalk.app',
): StoreFitVerdictResult {
  const spec = sanitizeStoreFitSpec(rawSpec);
  const buyerSpan = spec.viewerHeightCm * 0.815;
  const modelSpan = spec.modelHeightCm * 0.815;

  const buyerHemRatio = Number((spec.garmentLengthCm / buyerSpan).toFixed(4));
  const modelHemRatio = Number((spec.garmentLengthCm / modelSpan).toFixed(4));
  const floorClearanceCm = Math.round(buyerSpan - spec.garmentLengthCm);
  const relativeDropCm = Math.round((buyerHemRatio - modelHemRatio) * buyerSpan);

  const goldenRatioTarget =
    spec.category === 'blazer'
      ? 0.51
      : spec.category === 'top'
        ? 0.42
        : 0.74;
  const goldenTargetCm = Math.round(buyerSpan * goldenRatioTarget);

  let score = 95;
  if (buyerHemRatio >= 0.96) {
    score -= 38;
  } else if (buyerHemRatio >= 0.9) {
    score -= 22;
  } else if (relativeDropCm >= 9 && buyerHemRatio >= 0.83) {
    score -= 16;
  } else if (buyerHemRatio < 0.36 && spec.category !== 'top') {
    score -= 14;
  }

  // Smooth unimodal proportion-deviation gradient beyond ±5cm comfort band around `goldenTargetCm`
  // (Invariant I-33 / Bug B41 Fix: eliminates the 64cm-wide flat 95% plateau on tall/petite buyers!)
  const devBeyondSweetBand = Math.max(0, Math.abs(spec.garmentLengthCm - goldenTargetCm) - 5);
  score -= Math.min(14, Math.round(devBeyondSweetBand * 0.45));

  // Upper-body (`blazer` / `top`) overhang proportion guard (`Bug B93` / `C78` fix, preserving I-33 unimodality):
  // Floor-drag ratios (`>= 0.83`) never fire on hip-length categories, so without an overhang ramp a 76–98cm
  // blazer on a 155–158cm petite shopper falsely scored 83–93% "Buy Confidently" despite swallowing the hips.
  const upperOverhangCm = spec.garmentLengthCm - goldenTargetCm;
  if ((spec.category === 'blazer' || spec.category === 'top') && upperOverhangCm > 5) {
    score -= Math.min(34, Math.round((upperOverhangCm - 5) * 2.6));
  }

  let shoulderNote: string | null = null;
  if (spec.shoulderCm !== undefined) {
    const idealShoulder =
      spec.viewerBuild === 'petite'
        ? 39
        : spec.viewerBuild === 'broad' || spec.viewerBuild === 'tall'
          ? 45
          : 42;
    const diff = spec.shoulderCm - idealShoulder;
    if (diff <= -3 && !spec.hasStretch) {
      score -= 15;
      shoulderNote = pick(locale, {
        en: `Shoulder (${spec.shoulderCm}cm) runs narrow for your ${spec.viewerBuild} frame with non-stretch fabric — size up 1.`,
        es: `Hombro (${spec.shoulderCm}cm) estrecho sin elasticidad — sube una talla.`,
        zh: `肩宽 ${spec.shoulderCm}cm 且无弹力，对你的骨架偏紧，建议选大一码。`,
      });
    } else if (diff >= 10) {
      score -= 8;
      shoulderNote = pick(locale, {
        en: `Generous drop-shoulder (${spec.shoulderCm}cm) — expect an oversized slouch silhouette.`,
        es: `Hombro caído amplio (${spec.shoulderCm}cm) — silueta oversize marcada.`,
        zh: `肩宽 ${spec.shoulderCm}cm 属明显大落肩廓形，小骨架留意压肩感。`,
      });
    } else {
      shoulderNote = pick(locale, {
        en: `Shoulder width (${spec.shoulderCm}cm) sits comfortably on your frame.`,
        es: `Ancho de hombros (${spec.shoulderCm}cm) equilibrado para tu complexión.`,
        zh: `肩宽 ${spec.shoulderCm}cm 与你的肩线活动余量匹配舒适。`,
      });
    }
  }

  // 2D Bust / Chest Biomechanical Ease Verification (Invariant I-38 & I-51: zero penalty when both viewerBustCm & usualSize omitted; explicit viewerBustCm overrides usualSize Rosetta)
  const rosettaFallback = spec.usualSize
    ? estimateContoursFromUsualSize(spec.usualSize, spec.viewerBuild)
    : null;
  const effectiveViewerBustCm = spec.viewerBustCm ?? rosettaFallback?.bustCm;
  const effectiveViewerWaistCm = spec.viewerWaistCm ?? rosettaFallback?.waistCm;
  const effectiveViewerHipCm = spec.viewerHipCm ?? rosettaFallback?.hipCm;

  let bustNote: string | null = null;
  let cannotCloseBust = false;
  if (spec.garmentBustCm !== undefined && effectiveViewerBustCm !== undefined) {
    const easeCm = spec.garmentBustCm - effectiveViewerBustCm;
    const minComfortEase = spec.hasStretch ? 0 : 4;
    const bindFloor = spec.hasStretch ? -4 : 2;
    if (easeCm < bindFloor) {
      cannotCloseBust = true;
      score -= easeCm < 0 && !spec.hasStretch ? 36 : 26;
      bustNote = pick(locale, {
        en: `Chest alert: garment bust (${spec.garmentBustCm}cm) leaves ${easeCm >= 0 ? `+${easeCm}` : easeCm}cm ease on your ${effectiveViewerBustCm}cm bust — will bind; size up.`,
        es: `Alerta de pecho: ${spec.garmentBustCm}cm deja ${easeCm >= 0 ? `+${easeCm}` : easeCm}cm sobre tu busto (${effectiveViewerBustCm}cm) — sube de talla.`,
        zh: `胸围预警：成衣胸围 ${spec.garmentBustCm}cm 相对你（${effectiveViewerBustCm}cm）余量仅 ${easeCm >= 0 ? `+${easeCm}` : easeCm}cm，扣合紧绷，请选大码。`,
      });
    } else if (easeCm < minComfortEase) {
      score -= 10;
      bustNote = pick(locale, {
        en: `Close chest fit: ${spec.garmentBustCm}cm (+${easeCm}cm ease over ${effectiveViewerBustCm}cm) — wear over thin base layers.`,
        es: `Pecho entallado: ${spec.garmentBustCm}cm (+${easeCm}cm sobre ${effectiveViewerBustCm}cm).`,
        zh: `胸围偏修身：成衣 ${spec.garmentBustCm}cm（余量 +${easeCm}cm），仅适合薄内搭。`,
      });
    } else if (easeCm > 34) {
      score -= 6;
      bustNote = pick(locale, {
        en: `Generous boxy chest volume: ${spec.garmentBustCm}cm (+${easeCm}cm ease over ${effectiveViewerBustCm}cm).`,
        es: `Volumen amplio en pecho: ${spec.garmentBustCm}cm (+${easeCm}cm sobre ${effectiveViewerBustCm}cm).`,
        zh: `胸围量感充裕：成衣 ${spec.garmentBustCm}cm（余量 +${easeCm}cm），属宽松廓形。`,
      });
    } else {
      bustNote = pick(locale, {
        en: `Comfortable chest ease: ${spec.garmentBustCm}cm (+${easeCm}cm breathing & layering room over ${effectiveViewerBustCm}cm).`,
        es: `Holgura cómoda en pecho: ${spec.garmentBustCm}cm (+${easeCm}cm sobre ${effectiveViewerBustCm}cm).`,
        zh: `胸围余量舒适：成衣 ${spec.garmentBustCm}cm（比净胸围 ${effectiveViewerBustCm}cm 多 +${easeCm}cm 活动与叠穿空间）。`,
      });
    }
  } else if (spec.garmentBustCm !== undefined) {
    bustNote = pick(locale, {
      en: `Garment chest circumference: ${spec.garmentBustCm}cm.`,
      es: `Contorno de pecho de prenda: ${spec.garmentBustCm}cm.`,
      zh: `已识别成衣胸围：${spec.garmentBustCm}cm。`,
    });
  }

  // 3D Waist & Hip Contour Biomechanical Ease Verification (Invariant I-43 & I-51)
  let hipNote: string | null = null;
  let cannotCloseHipOrWaist = false;
  if (spec.garmentHipCm !== undefined && effectiveViewerHipCm !== undefined) {
    const hipEase = spec.garmentHipCm - effectiveViewerHipCm;
    const hipBindFloor = spec.hasStretch ? -4 : 2;
    const minHipComfort = spec.hasStretch ? 0 : 4;
    if (hipEase < hipBindFloor && spec.category !== 'top') {
      cannotCloseHipOrWaist = true;
      score -= hipEase < 0 && !spec.hasStretch ? 36 : 26;
      hipNote = pick(locale, {
        en: `Hip alert: garment hip (${spec.garmentHipCm}cm) leaves ${hipEase >= 0 ? `+${hipEase}` : hipEase}cm ease on your ${effectiveViewerHipCm}cm hip — will pull/bind; size up.`,
        es: `Alerta de cadera: ${spec.garmentHipCm}cm deja ${hipEase >= 0 ? `+${hipEase}` : hipEase}cm sobre tu cadera (${effectiveViewerHipCm}cm) — sube de talla.`,
        zh: `臀围预警：成衣臀围 ${spec.garmentHipCm}cm 相对你（${effectiveViewerHipCm}cm）余量仅 ${hipEase >= 0 ? `+${hipEase}` : hipEase}cm，下摆卡胯，请选大码。`,
      });
    } else if (hipEase < minHipComfort && spec.category !== 'top') {
      score -= 10;
      hipNote = pick(locale, {
        en: `Close hip fit: ${spec.garmentHipCm}cm (+${hipEase}cm ease over ${effectiveViewerHipCm}cm).`,
        es: `Cadera entallada: ${spec.garmentHipCm}cm (+${hipEase}cm sobre ${effectiveViewerHipCm}cm).`,
        zh: `臀围偏贴身：成衣 ${spec.garmentHipCm}cm（余量 +${hipEase}cm），坐姿偏修身。`,
      });
    } else {
      hipNote = pick(locale, {
        en: `Comfortable hip drape: ${spec.garmentHipCm}cm (+${hipEase}cm ease over ${effectiveViewerHipCm}cm).`,
        es: `Holgura cómoda en cadera: ${spec.garmentHipCm}cm (+${hipEase}cm sobre ${effectiveViewerHipCm}cm).`,
        zh: `臀围余量顺畅：成衣 ${spec.garmentHipCm}cm（比净臀围 ${effectiveViewerHipCm}cm 多 +${hipEase}cm 走动垂坠余量）。`,
      });
    }
  }
  if (spec.garmentWaistCm !== undefined && effectiveViewerWaistCm !== undefined) {
    const waistEase = spec.garmentWaistCm - effectiveViewerWaistCm;
    const waistBindFloor = spec.hasStretch ? -4 : 1;
    if (waistEase < waistBindFloor) {
      cannotCloseHipOrWaist = true;
      score -= waistEase < 0 && !spec.hasStretch ? 34 : 24;
      hipNote = pick(locale, {
        en: `Waist alert: garment waist (${spec.garmentWaistCm}cm) binds on your ${effectiveViewerWaistCm}cm waist (${waistEase >= 0 ? `+${waistEase}` : waistEase}cm) — size up.`,
        es: `Alerta de cintura: ${spec.garmentWaistCm}cm oprime tu cintura (${effectiveViewerWaistCm}cm) — sube de talla.`,
        zh: `腰围预警：成衣腰围 ${spec.garmentWaistCm}cm 相对你（${effectiveViewerWaistCm}cm）余量不足（${waistEase >= 0 ? `+${waistEase}` : waistEase}cm），请选大码。`,
      });
    } else if (waistEase < (spec.hasStretch ? 0 : 3)) {
      score -= 8;
    }
  }

  const cannotCloseContour = cannotCloseBust || cannotCloseHipOrWaist;
  const confidenceScore = Math.min(98, Math.max(42, Math.round(score)));
  const decision: StoreVerdictDecision = cannotCloseContour
    ? 'skip'
    : confidenceScore >= 82
      ? 'buy'
      : confidenceScore >= 64
        ? 'tailor'
        : 'skip';

  const alterationDeltaCm =
    decision === 'buy' || cannotCloseContour
      ? 0
      : spec.garmentLengthCm > goldenTargetCm
        ? -Math.max(4, spec.garmentLengthCm - goldenTargetCm)
        : spec.garmentLengthCm < goldenTargetCm
          ? Math.max(4, goldenTargetCm - spec.garmentLengthCm)
          : -Math.max(4, Math.abs(relativeDropCm));

  const buyerZoneLabel = describeHemZone(buyerHemRatio, locale);
  const modelZoneLabel = describeHemZone(modelHemRatio, locale);
  const heightFmt = formatHeight(spec.viewerHeightCm, unit);

  const headline = cannotCloseBust
    ? pick(locale, {
        en: `Size Up · Chest Too Tight (${spec.garmentBustCm}cm on ${effectiveViewerBustCm}cm)`,
        es: `Sube de Talla · Pecho Estrecho (${spec.garmentBustCm}cm)`,
        zh: `建议换大码 · 胸围余量不足（成衣 ${spec.garmentBustCm}cm）`,
      })
    : cannotCloseHipOrWaist
      ? pick(locale, {
          en:
            spec.garmentHipCm !== undefined && effectiveViewerHipCm !== undefined
              ? `Size Up · Hip Too Tight (${spec.garmentHipCm}cm on ${effectiveViewerHipCm}cm)`
              : `Size Up · Waist Too Tight (${spec.garmentWaistCm}cm on ${effectiveViewerWaistCm}cm)`,
          es: `Sube de Talla · Contorno Estrecho`,
          zh:
            spec.garmentHipCm !== undefined && effectiveViewerHipCm !== undefined
              ? `建议换大码 · 臀围卡码（成衣 ${spec.garmentHipCm}cm）`
              : `建议换大码 · 腰围余量不足（成衣 ${spec.garmentWaistCm}cm）`,
        })
      : decision === 'buy'
      ? pick(locale, {
          en: `Buy Confidently · ${confidenceScore}% Proportion Match`,
          es: `Compra Segura · ${confidenceScore}% Ajuste`,
          zh: `放心入手 · ${confidenceScore}% 真实身高契合`,
        })
      : decision === 'tailor'
        ? pick(locale, {
            en: `Tailor Hem ${alterationDeltaCm > 0 ? `+${alterationDeltaCm}` : alterationDeltaCm}cm · ${confidenceScore}% Match`,
            es: `Ajustar Bajo ${alterationDeltaCm > 0 ? `+${alterationDeltaCm}` : alterationDeltaCm}cm · ${confidenceScore}%`,
            zh: `建议改衣长 ${alterationDeltaCm > 0 ? `+${alterationDeltaCm}` : alterationDeltaCm}cm · 当前 ${confidenceScore}%`,
          })
        : pick(locale, {
            en: `High Return / Drag Risk · ${confidenceScore}% Match`,
            es: `Alto Riesgo de Arrastre · ${confidenceScore}%`,
            zh: `高退货/压个子预警 · 匹配度 ${confidenceScore}%`,
          });

  const clearanceText =
    floorClearanceCm >= 0
      ? pick(locale, {
          en: `${floorClearanceCm}cm above floor`,
          es: `${floorClearanceCm}cm sobre el suelo`,
          zh: `距地面 ${floorClearanceCm}cm`,
        })
      : pick(locale, {
          en: `drags ${Math.abs(floorClearanceCm)}cm on floor`,
          es: `arrastra ${Math.abs(floorClearanceCm)}cm en el suelo`,
          zh: `平底鞋拖地 ${Math.abs(floorClearanceCm)}cm`,
        });

  const summary = pick(locale, {
    en: `A ${spec.garmentLengthCm}cm ${spec.category} lands at ${buyerZoneLabel} on ${heightFmt} (${clearanceText}, ${relativeDropCm >= 0 ? `+${relativeDropCm}` : relativeDropCm}cm vs ${spec.modelHeightCm}cm store model).`,
    es: `Esta prenda de ${spec.garmentLengthCm}cm cae en ${buyerZoneLabel} para ${heightFmt} (${clearanceText}).`,
    zh: `这件 ${spec.garmentLengthCm}cm 单品穿在 ${heightFmt} 身上落在「${buyerZoneLabel}」（${clearanceText}，比 ${spec.modelHeightCm}cm 官图模特下移 ${relativeDropCm >= 0 ? `+${relativeDropCm}` : relativeDropCm}cm）。`,
  });

  const tailorTicket =
    alterationDeltaCm !== 0
      ? pick(locale, {
          en: `Alteration Ticket: ${alterationDeltaCm < 0 ? 'Shorten' : 'Lengthen'} hem ${Math.abs(alterationDeltaCm)}cm → ${spec.garmentLengthCm + alterationDeltaCm}cm (${spec.viewerHeightCm}cm (${cmToFeetInches(spec.viewerHeightCm)}) golden proportion).`,
          es: `Nota de Sastre: ${alterationDeltaCm < 0 ? 'Acortar' : 'Alargar'} ${Math.abs(alterationDeltaCm)}cm → ${spec.garmentLengthCm + alterationDeltaCm}cm para ${spec.viewerHeightCm}cm.`,
          zh: `裁缝改衣口令：下摆${alterationDeltaCm < 0 ? '改短' : '加长'} ${Math.abs(alterationDeltaCm)}cm 至 ${spec.garmentLengthCm + alterationDeltaCm}cm（${spec.viewerHeightCm}cm 黄金比例位）。`,
        })
      : null;

  const profile: UserFitProfile = {
    heightCm: spec.viewerHeightCm,
    build: spec.viewerBuild,
    fitPref: 'relaxed',
    unit,
  };
  const catTargets: Record<StoreFitCategory, string[]> = {
    coat: ['coat', 'trench', 'jacket'],
    trench: ['trench', 'coat'],
    dress: ['dress'],
    blazer: ['blazer', 'jacket'],
    top: ['shirt', 'hoodie', 'vest'],
  };
  const targetSet = new Set(catTargets[spec.category]);

  const betterIndieMatches = catalogLooks
    .map((design) => {
      const fit = evaluateGarmentFit(design, profile, locale);
      const catBonus = targetSet.has(design.dna.category) ? 16 : 0;
      return {
        design,
        fitScore: fit.confidenceScore,
        recommendedSize: fit.recommendedSize,
        rank: fit.confidenceScore + catBonus,
      };
    })
    .sort((a, b) => b.rank - a.rank)
    .slice(0, 2)
    .map(({ design, fitScore, recommendedSize }) => ({ design, fitScore, recommendedSize }));

  return {
    spec,
    decision,
    confidenceScore,
    floorClearanceCm,
    relativeDropCm,
    buyerHemRatio,
    modelHemRatio,
    buyerZoneLabel,
    modelZoneLabel,
    alterationDeltaCm,
    goldenTargetCm,
    headline,
    summary,
    tailorTicket,
    shoulderNote,
    bustNote,
    hipNote,
    betterIndieMatches,
    shareUrl: buildStoreFitShareUrl(spec, origin),
  };
}
