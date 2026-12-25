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
  // Strip sleeve/inseam/bust/waist/hip measurements first so "Sleeve length: 60cm, Back length: 118cm"
  // or "Bust: 96cm" NEVER hijacks garment length extraction!
  const cleanedForLength = lower
    .replace(/\(\s*1[5-8]\d\s*\/\s*\d{2,3}[a-z]?\s*\)/gi, ' ')
    .replace(
      /(?:sleeve\s*length|inseam|bust|chest|waist|hips?|cuff|袖长|裤长|内长|胸围|腰围|臀围|袖口)\s*[:：=]?\s*\d{1,4}(?:\.\d+)?\s*(?:"|''|in\b|inch|inches|pulgadas|mm|毫米|cm|厘米|公分)?/gi,
      ' ',
    );

  // Order of precedence prevents unit misparsing (inches -> millimeters -> centimeters -> bare natural "<N>cm <category>"):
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
  const lenCmMatch =
    cleanedForLength.match(
      new RegExp(`${lenKeywordPrefix}\\s*[:：=]?\\s*(\\d{2,3}(?:\\.\\d+)?)(?!\\d)\\s*(?:cm|厘米|公分)?`, 'i'),
    ) ??
    cleanedForLength.match(
      /(\d{2,3}(?:\.\d+)?)(?!\d)\s*(?:cm|厘米|公分)\s*(?:back\s*)?(?:length|largo|衣长|裙长|长)?/i,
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
  } else if (lenCmMatch) {
    const val = Number(lenCmMatch[1]);
    // Only treat bare `<N>cm` without a `length` keyword as garmentLengthCm when it is NOT immediately
    // preceded by `model/身高/height/mido` (e.g. "I am 158cm" is a human height, NOT a 158cm coat!).
    const fullHit = lenCmMatch[0];
    const hitIdx = cleanedForLength.indexOf(fullHit);
    const prefixCtx = hitIdx > 0 ? cleanedForLength.slice(Math.max(0, hitIdx - 18), hitIdx) : '';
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

const SIZE_TOKEN_BODY =
  '(?:(?:XXS|XS|S|M|L|XL|XXL)|(?:(?:EU|FR|IT)\\s*(?:3[2468]|4[02468]))|(?:(?:US|UK)\\s*(?:0|2|4|6|8|10|12|14|16)))';

function collapseDualRegionSizeAliases(input: string): string {
  // Collapse "EU 36 / US 4" or "S / EU 36" or "UK 8 / US 4" into the primary size label
  // so dual-region e-commerce headers don't split one row into an empty first segment.
  const dualRe = new RegExp(
    `(\\b${SIZE_TOKEN_BODY})\\s*(?:\\/|\\()\\s*${SIZE_TOKEN_BODY}\\)?`,
    'gi',
  );
  return input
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
  const cellRe = /(\d{1,4}(?:\.\d+)?)\s*("|in(?:ch(?:es)?)?\b|pulgadas\b|mm\b|毫米|cm\b|厘米|公分)?/gi;
  let m: RegExpExecArray | null;
  while ((m = cellRe.exec(line)) !== null) {
    cells.push({ value: Number(m[1]), unit: m[2] });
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
            matrixRows.push({
              sizeLabel: colSizes[j],
              garmentLengthCm: lenCm,
              shoulderCm,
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
      /(sleeve(?:\s*length)?|inseam|manga|袖长|裤长)|((?:across\s*)?shoulders?(?:\s*width)?|hombros?|肩宽)|((?:back|center\s*back|garment|total|body)\s*length|length|largo(?:\s*total)?|衣长|裙长|后中长|全长)|(bust|chest|胸围|waist|cintura|腰围|hips?|cadera|臀围|hem|下摆|cuff|袖口|weight|体重)|(size|talla|尺码|号型)/gi;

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
      const hdrPrefix = normalized.slice(0, rowStarts[0].matchIndex);
      const metricCols: Array<'sleeve' | 'shoulder' | 'length' | 'other'> = [];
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
          metricCols.push('other');
          sawHeaderKeyword = true;
        } else if (cmMatch[5]) {
          sawHeaderKeyword = true;
        }
      }

      const lengthColIdx = metricCols.indexOf('length');
      const shoulderColIdx = metricCols.indexOf('shoulder');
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
          seenSizes.add(cur.sizeLabel);
          tableRows.push({
            sizeLabel: cur.sizeLabel,
            garmentLengthCm: lenCm,
            shoulderCm,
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

    // Extract shoulder first before scrubbing non-length metrics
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

    // Strip non-length labeled measurements (Bust/Chest/Waist/Hip/Sleeve/Shoulder) so bare fallback
    // NEVER grabs Bust 96cm or Shoulder 42cm instead of Length 112cm!
    const segment = rawSegment.replace(
      /(?:bust|chest|胸围|waist|cintura|腰围|hips?|cadera|臀围|sleeve(?:\s*length)?|manga|袖长|inseam|裤长|shoulders?|hombros?|肩宽|cuff|袖口)\s*[:：=-]?\s*\d{1,4}(?:\.\d+)?\s*(?:"|in(?:ch(?:es)?)?\b|mm\b|毫米|cm\b|厘米|公分)?/gi,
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
  } else if (buyerHemRatio < 0.36 && spec.category !== 'top') {
    score -= 14;
  }

  // Smooth unimodal proportion-deviation gradient beyond ±5cm comfort band around `goldenTargetCm`
  // (Invariant I-33 / Bug B41 Fix: eliminates the 64cm-wide flat 95% plateau on tall/petite buyers!)
  const devBeyondSweetBand = Math.max(0, Math.abs(spec.garmentLengthCm - goldenTargetCm) - 5);
  score -= Math.min(14, Math.round(devBeyondSweetBand * 0.45));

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
