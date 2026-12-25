import { pick } from '../data/i18n';
import { FashionDesign, HeightUnit, Locale } from '../types/fashion';
import { formatHeight, normalizeMeasurementTypography } from './fitPhysics';
import {
  evaluateStoreGarmentVerdict,
  parseStoreSizeChartText,
  StoreFitVerdictResult,
} from './storeFitVerdictEngine';
import {
  BestieDuelSpec,
  buildDuelShareUrl,
  parseDuelSpecFromSearch,
  sanitizeDuelSpec,
  STORE_CATEGORY_DEFAULT_LENGTH,
  StoreFitCategory,
} from './urlSpecCodecs';

export { buildDuelShareUrl, parseDuelSpecFromSearch, sanitizeDuelSpec };
export type { BestieDuelSpec };

export interface BestieDuelResult {
  spec: BestieDuelSpec;
  verdictA: StoreFitVerdictResult;
  verdictB: StoreFitVerdictResult;
  absFloorClearanceDiffCm: number;
  sharedSweetSpotCm: [number, number] | null;
  compatibilityHeadline: string;
  compatibilitySummary: string;
  shareUrl: string;
}

function parseSingleHumanHeightToken(token: string): number | null {
  const clean = normalizeMeasurementTypography(token).trim().toLowerCase();
  const ftMatch = clean.match(/^([456])\s*(?:'|ft|foot|feet)\s*(\d{1,2})?\s*"?$/i);
  if (ftMatch) {
    const ft = Number(ftMatch[1]);
    const inch = ftMatch[2] !== undefined ? Number(ftMatch[2]) : 0;
    if (inch >= 0 && inch <= 11) {
      const cm = Math.round((ft * 12 + inch) * 2.54);
      if (cm >= 145 && cm <= 205) return cm;
    }
    return null;
  }
  const cmMatch = clean.match(/^(14[5-9]|1[5-9]\d|20[0-5])\s*(?:cm|厘米|公分)?$/i);
  if (cmMatch) {
    const cm = Number(cmMatch[1]);
    if (cm >= 145 && cm <= 205) return cm;
  }
  return null;
}

/**
 * Zero-Token Natural Duel Query Parser (<0.15ms):
 * Recognizes instant friend-comparison inputs like:
 * - "158 vs 174"
 * - "158cm vs 175cm 118cm coat"
 * - "5'2\" vs 5'8\" maxi dress"
 * - "155和172穿116大衣"
 */
export function parseBestieDuelText(rawText: string): BestieDuelSpec | null {
  const norm = normalizeMeasurementTypography(rawText || '').trim();
  if (!norm) return null;

  const duelPattern =
    /((?:[456]\s*(?:'|ft)\s*\d{0,2}\s*"?)|(?:14[5-9]|1[5-9]\d|20[0-5])\s*(?:cm|厘米|公分)?)\s*(?:vs\.?|versus|v\.s\.|对比|和|跟|&)\s*((?:[456]\s*(?:'|ft)\s*\d{0,2}\s*"?)|(?:14[5-9]|1[5-9]\d|20[0-5])\s*(?:cm|厘米|公分)?)/i;
  const m = norm.match(duelPattern);
  if (!m) return null;

  const hA = parseSingleHumanHeightToken(m[1]);
  const hB = parseSingleHumanHeightToken(m[2]);
  if (hA === null || hB === null) return null;

  // Strip the matched height pair before running category/garment-length detection
  const remainder = `${norm.slice(0, m.index)} ${norm.slice((m.index ?? 0) + m[0].length)}`.trim();
  const parsedGarment = parseStoreSizeChartText(remainder);
  const category: StoreFitCategory = parsedGarment.category ?? 'coat';
  const garmentLengthCm =
    parsedGarment.garmentLengthCm ?? STORE_CATEGORY_DEFAULT_LENGTH[category];

  return sanitizeDuelSpec({
    heightACm: hA,
    heightBCm: hB,
    category,
    garmentLengthCm,
  });
}

/**
 * Evaluates how the exact same garment lands on two friends side-by-side and computes
 * their symmetric Joint Sisterhood Length Sweet-Spot (Invariant I-32).
 */
export function evaluateBestieDuel(
  rawSpec: Partial<BestieDuelSpec>,
  catalogLooks: FashionDesign[] = [],
  locale: Locale = 'en',
  unit: HeightUnit = 'cm',
  origin = 'https://fashiontalk.app',
): BestieDuelResult {
  const spec = sanitizeDuelSpec(rawSpec);
  const buildFor = (h: number) => (h <= 160 ? 'petite' : h >= 176 ? 'tall' : 'balanced');

  const verdictA = evaluateStoreGarmentVerdict(
    {
      category: spec.category,
      garmentLengthCm: spec.garmentLengthCm,
      viewerHeightCm: spec.heightACm,
      viewerBuild: buildFor(spec.heightACm),
      modelHeightCm: 178,
    },
    catalogLooks,
    locale,
    unit,
    origin,
  );
  const verdictB = evaluateStoreGarmentVerdict(
    {
      category: spec.category,
      garmentLengthCm: spec.garmentLengthCm,
      viewerHeightCm: spec.heightBCm,
      viewerBuild: buildFor(spec.heightBCm),
      modelHeightCm: 178,
    },
    catalogLooks,
    locale,
    unit,
    origin,
  );

  const absFloorClearanceDiffCm = Math.abs(
    verdictA.floorClearanceCm - verdictB.floorClearanceCm,
  );

  // Compute symmetric shared comfort window [max(minA, minB), min(maxA, maxB)]
  // so swapping A <-> B leaves sharedSweetSpotCm 100% invariant!
  const windowBand =
    spec.category === 'blazer'
      ? ([0.46, 0.56] as const)
      : spec.category === 'top'
        ? ([0.38, 0.48] as const)
        : ([0.68, 0.87] as const);

  const spanLow = Math.min(spec.heightACm, spec.heightBCm) * 0.815;
  const spanHigh = Math.max(spec.heightACm, spec.heightBCm) * 0.815;
  const jointMin = Math.round(spanHigh * windowBand[0]);
  const jointMax = Math.floor(spanLow * windowBand[1]);
  const sharedSweetSpotCm: [number, number] | null =
    jointMax - jointMin >= 3 ? [jointMin, jointMax] : null;

  const bothClean = verdictA.decision === 'buy' && verdictB.decision === 'buy';
  const hAFmt = formatHeight(spec.heightACm, unit);
  const hBFmt = formatHeight(spec.heightBCm, unit);

  const compatibilityHeadline = bothClean
    ? pick(locale, {
        en: `Shared Closet Winner · Fits Both ${spec.heightACm}cm & ${spec.heightBCm}cm!`,
        es: `¡Pieza Compartible · Ideal para ${spec.heightACm}cm y ${spec.heightBCm}cm!`,
        zh: `闺蜜同穿神裤/神衣 · ${spec.heightACm}cm 与 ${spec.heightBCm}cm 都能直接冲！`,
      })
    : sharedSweetSpotCm
      ? pick(locale, {
          en: `${absFloorClearanceDiffCm}cm Hem Shift · Shared Sweet-Spot: ${sharedSweetSpotCm[0]}–${sharedSweetSpotCm[1]}cm`,
          es: `${absFloorClearanceDiffCm}cm de Diferencia · Largo Compartido: ${sharedSweetSpotCm[0]}–${sharedSweetSpotCm[1]}cm`,
          zh: `同衣上身落差 ${absFloorClearanceDiffCm}cm · 两人共穿黄金衣长：${sharedSweetSpotCm[0]}–${sharedSweetSpotCm[1]}cm`,
        })
      : pick(locale, {
          en: `${absFloorClearanceDiffCm}cm Height Split · Pick Petite vs Tall Hem Blocks`,
          es: `${absFloorClearanceDiffCm}cm de Diferencia · Requiere Largo Petite vs Tall`,
          zh: `身高跨度较大（落差 ${absFloorClearanceDiffCm}cm）· 建议分选小个子版与高挑版衣长`,
        });

  const compatibilitySummary = pick(locale, {
    en: `A ${spec.garmentLengthCm}cm ${spec.category} hits ${verdictA.buyerZoneLabel} on ${hAFmt} vs ${verdictB.buyerZoneLabel} on ${hBFmt}.`,
    es: `Una prenda de ${spec.garmentLengthCm}cm cae en ${verdictA.buyerZoneLabel} (${hAFmt}) vs ${verdictB.buyerZoneLabel} (${hBFmt}).`,
    zh: `同一件 ${spec.garmentLengthCm}cm 单品：在 ${hAFmt} 身上落在「${verdictA.buyerZoneLabel}」，在 ${hBFmt} 身上落在「${verdictB.buyerZoneLabel}」。`,
  });

  return {
    spec,
    verdictA,
    verdictB,
    absFloorClearanceDiffCm,
    sharedSweetSpotCm,
    compatibilityHeadline,
    compatibilitySummary,
    shareUrl: buildDuelShareUrl(spec, origin),
  };
}
