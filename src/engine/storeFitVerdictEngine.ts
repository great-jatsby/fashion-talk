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
  parseStoreFitSpecFromSearch,
  sanitizeStoreFitSpec,
  STORE_CATEGORY_DEFAULT_LENGTH,
  StoreFitCategory,
  StoreFitSpec,
} from './urlSpecCodecs';

export {
  buildStoreFitShareUrl,
  parseStoreFitSpecFromSearch,
  sanitizeStoreFitSpec,
  STORE_CATEGORY_DEFAULT_LENGTH,
};
export type { StoreFitCategory, StoreFitSpec };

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
}

export interface EvaluatedMultiSizeRow extends MultiSizeChartRow {
  spec: StoreFitSpec;
  verdict: StoreFitVerdictResult;
  optimalityScore: number;
}

export interface MultiSizeVerdictSummary {
  rows: EvaluatedMultiSizeRow[];
  winningRow: EvaluatedMultiSizeRow;
  winningSizeLabel: string;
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
): {
  activeHeightCm: number;
  activeBuild: BodyBuild;
  sharedHeightCm: number | null;
} {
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

  // 3. Garment length extraction:
  // Order of precedence prevents unit misparsing (inches -> millimeters -> centimeters -> bare natural "<N>cm <category>"):
  const lenKeywordPrefix =
    '(?:back\\s*length|center\\s*back|garment\\s*length|total\\s*length|length|largo|衣长|裙长|后中长)';
  const inchUnit = '(?:"|\'\'|in\\b|inch|inches|pulgadas)';

  const lenInchMatch =
    lower.match(new RegExp(`${lenKeywordPrefix}\\s*[:：=]?\\s*(\\d{2}(?:\\.\\d+)?)\\s*${inchUnit}`, 'i')) ??
    lower.match(new RegExp(`(\\d{2}(?:\\.\\d+)?)\\s*${inchUnit}\\s*(?:total\\s*|back\\s*)?(?:length|long)?`, 'i'));

  const lenMmMatch =
    lower.match(new RegExp(`${lenKeywordPrefix}\\s*[:：=]?\\s*(\\d{3,4}(?:\\.\\d+)?)\\s*(?:mm|毫米)\\b`, 'i')) ??
    lower.match(/(\d{3,4}(?:\.\d+)?)\s*(?:mm|毫米)\s*(?:back\s*)?(?:length|largo|衣长|裙长|长)/i);

  // Notice `(?!\d)` prevents `"1180mm"` from truncating to `"118"`!
  const lenCmMatch =
    lower.match(
      new RegExp(`${lenKeywordPrefix}\\s*[:：=]?\\s*(\\d{2,3}(?:\\.\\d+)?)(?!\\d)\\s*(?:cm|厘米|公分)?`, 'i'),
    ) ??
    lower.match(/(\d{2,3}(?:\.\d+)?)(?!\d)\s*(?:cm|厘米|公分)\s*(?:back\s*)?(?:length|largo|衣长|裙长|长)?/i);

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
  } else if (lenCmMatch) {
    const val = Number(lenCmMatch[1]);
    // Only treat bare `<N>cm` without a `length` keyword as garmentLengthCm when it is NOT immediately
    // preceded by `model/身高/height/mido` (e.g. "I am 158cm" is a human height, NOT a 158cm coat!).
    const fullHit = lenCmMatch[0];
    const hitIdx = lower.indexOf(fullHit);
    const prefixCtx = hitIdx > 0 ? lower.slice(Math.max(0, hitIdx - 18), hitIdx) : '';
    const looksLikeHumanHeight =
      !new RegExp(lenKeywordPrefix, 'i').test(fullHit) &&
      /(?:model|modelo|模特|身高|height|mido|i am|i'm|im )\s*$/i.test(prefixCtx);
    if (!looksLikeHumanHeight && Number.isFinite(val) && val >= 36 && val <= 155) {
      out.garmentLengthCm = Math.round(val);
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

  // 5. Store model height extraction ("Model is 178cm", "Model is 5'10", "Model 5’10”", "模特身高 176")
  const modelCmMatch = lower.match(
    /(?:model|modelo|模特)[^0-9]{0,20}(1[5-9]\d)(?!\d)\s*(?:cm|厘米|公分)?/i,
  );
  const modelFtMatch = lower.match(
    /(?:model|modelo|模特)[^0-9]{0,20}([56])\s*(?:'|ft)\s*(\d{1,2})(?!\d)/i,
  );
  if (modelCmMatch) {
    const mh = Number(modelCmMatch[1]);
    if (mh >= 155 && mh <= 195) out.modelHeightCm = mh;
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

/**
 * Zero-Restriction Multi-Size Store Chart Parser (<0.25ms, $0 AI tokens):
 * Accepts ANY raw multi-size copy-paste from Zara, COS, Uniqlo, SSENSE, Shopify, or Taobao
 * (e.g. "XS 衣长110 肩宽43 / S 衣长114 肩宽45 / M 衣长118", "XS 43.5\" | S 45\" | M 46.5\" | L 48\"",
 * "EU 34: 110cm, EU 36: 114cm, EU 38: 118cm") and extracts all size rows cleanly.
 */
export function parseMultiSizeStoreTable(rawText: string): MultiSizeChartRow[] {
  const normalized = normalizeMeasurementTypography(rawText || '').trim();
  if (!normalized) return [];

  // Match explicit size headers (XXS..XXL, EU/FR/IT 32..46, US/UK 0..16)
  const headerRe =
    /(?:^|[\s/|,;|\n\r·•])(?:(?:size|talla|尺码|码)\s*)?((?:XXS|XS|S|M|L|XL|XXL)|(?:(?:EU|FR|IT)\s*(?:3[2468]|4[0246]))|(?:(?:US|UK)\s*(?:0|2|4|6|8|10|12|14)))(?=[\s:：=\-|]|$)/gi;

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
    const segment = normalized.slice(cur.contentStart, end);

    let lenCm: number | undefined;
    // 1) Explicit mm in segment ("1140mm")
    const mmMatch = segment.match(/(?:衣长|裙长|后中长|length|largo)?[\s:：=-]*(\d{3,4}(?:\.\d+)?)\s*mm\b/i);
    // 2) Explicit inches in segment ("45\"", "45.5 in")
    const inMatch = segment.match(
      /(?:衣长|裙长|后中长|length|largo)?[\s:：=-]*(\d{2}(?:\.\d+)?)\s*(?:"|in(?:ch(?:es)?)?\b)/i,
    );
    // 3) Explicit or bare cm in garment length range [36, 155]
    const labeledCmMatch = segment.match(
      /(?:衣长|裙长|后中长|length|largo)[\s:：=-]*(\d{2,3}(?:\.\d+)?)(?!\d)\s*(?:cm|厘米|公分)?/i,
    );
    const bareCmMatch = segment.match(/(?:^|[\s:：=-])(\d{2,3}(?:\.\d+)?)(?!\d)\s*(?:cm|厘米|公分)?/i);

    if (mmMatch) {
      const converted = Math.round(Number(mmMatch[1]) / 10);
      if (converted >= 36 && converted <= 155) lenCm = converted;
    } else if (inMatch) {
      const converted = Math.round(Number(inMatch[1]) * 2.54);
      if (converted >= 36 && converted <= 155) lenCm = converted;
    } else if (labeledCmMatch) {
      const v = Math.round(Number(labeledCmMatch[1]));
      if (v >= 36 && v <= 155) lenCm = v;
    } else if (bareCmMatch) {
      const v = Math.round(Number(bareCmMatch[1]));
      if (v >= 36 && v <= 155) lenCm = v;
    }

    if (lenCm === undefined) continue;

    let shoulderCm: number | undefined;
    const shMm = segment.match(/(?:肩宽|shoulder|hombro)[\s:：=-]*(\d{3}(?:\.\d+)?)\s*mm\b/i);
    const shIn = segment.match(
      /(?:肩宽|shoulder|hombro)[\s:：=-]*(\d{2}(?:\.\d+)?)\s*(?:"|in(?:ch(?:es)?)?\b)/i,
    );
    const shCm = segment.match(
      /(?:肩宽|shoulder|hombro)[\s:：=-]*(\d{2}(?:\.\d+)?)(?!\d)\s*(?:cm|厘米|公分)?/i,
    );
    if (shMm) {
      const s = Math.round(Number(shMm[1]) / 10);
      if (s >= 30 && s <= 68) shoulderCm = s;
    } else if (shIn) {
      const s = Math.round(Number(shIn[1]) * 2.54);
      if (s >= 30 && s <= 68) shoulderCm = s;
    } else if (shCm) {
      const s = Math.round(Number(shCm[1]));
      if (s >= 30 && s <= 68) shoulderCm = s;
    }

    seen.add(cur.label);
    rows.push({
      sizeLabel: cur.label,
      garmentLengthCm: lenCm,
      shoulderCm,
    });
    if (rows.length >= 7) break;
  }

  return rows.length >= 2 ? rows : [];
}

/**
 * Evaluates every row in a pasted multi-size chart against the buyer's exact height & frame
 * and selects the #1 Winning Size (`argmax(confidenceScore)` with golden-length tie-breaker, Invariant I-28).
 */
export function evaluateMultiSizeStoreTable(
  rawText: string,
  viewer: { heightCm: number; build: BodyBuild; unit?: HeightUnit },
  catalogLooks: FashionDesign[] = [],
  locale: Locale = 'en',
  origin = 'https://fashiontalk.app',
): MultiSizeVerdictSummary | null {
  const rows = parseMultiSizeStoreTable(rawText);
  if (rows.length < 2) return null;

  const baseMeta = parseStoreSizeChartText(rawText, {
    heightCm: viewer.heightCm,
    build: viewer.build,
  });

  const evaluated: EvaluatedMultiSizeRow[] = rows.map((row) => {
    const spec = sanitizeStoreFitSpec({
      category: baseMeta.category,
      hasStretch: baseMeta.hasStretch,
      modelHeightCm: baseMeta.modelHeightCm,
      viewerHeightCm: viewer.heightCm,
      viewerBuild: viewer.build,
      garmentLengthCm: row.garmentLengthCm,
      shoulderCm: row.shoulderCm,
      label: `Size ${row.sizeLabel}`,
    });
    const verdict = evaluateStoreGarmentVerdict(
      spec,
      catalogLooks,
      locale,
      viewer.unit ?? 'cm',
      origin,
    );
    const distFromGolden = Math.abs(spec.garmentLengthCm - verdict.goldenTargetCm);
    const optimalityScore = verdict.confidenceScore * 1000 - distFromGolden;
    return {
      ...row,
      spec,
      verdict,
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
  } else if (relativeDropCm <= -8 && buyerHemRatio < 0.4) {
    score -= 14;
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

  const confidenceScore = Math.min(98, Math.max(42, Math.round(score)));
  const decision: StoreVerdictDecision =
    confidenceScore >= 82 ? 'buy' : confidenceScore >= 64 ? 'tailor' : 'skip';

  const alterationDeltaCm =
    decision === 'buy'
      ? 0
      : buyerHemRatio >= 0.84
        ? -Math.max(4, spec.garmentLengthCm - goldenTargetCm)
        : relativeDropCm <= -8
          ? Math.max(4, goldenTargetCm - spec.garmentLengthCm)
          : -Math.max(4, Math.abs(relativeDropCm));

  const buyerZoneLabel = describeHemZone(buyerHemRatio, locale);
  const modelZoneLabel = describeHemZone(modelHemRatio, locale);
  const heightFmt = formatHeight(spec.viewerHeightCm, unit);

  const headline =
    decision === 'buy'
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
    betterIndieMatches,
    shareUrl: buildStoreFitShareUrl(spec, origin),
  };
}
