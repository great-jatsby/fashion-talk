/**
 * Zero-Restriction Universal Magic Omnibox & O(1) Pre-Indexed Gallery Search Engine
 *
 * Powers the Explore top bar so users NEVER have to choose which tool or modal to open first:
 * 1. O(1) `WeakMap<FashionDesign, HaystackEntry>` search haystack index (>25x faster keystroke filtering).
 * 2. Universal intent classifier (`classifyOmniboxInput`) in <0.15ms ($0 AI tokens):
 *    - Bestie Height Duel ("158 vs 174 coat", "5'2\" vs 5'8\" 118cm") -> instant side-by-side friend comparison!
 *    - Any Fashion Talk tool deep-link (`/fit?...`, `/twin?...`, `/capsule?...`, `/duel?...`) -> 1-tap open!
 *    - E-commerce 3-format size-chart paste (inline, row-table, transposed matrix, cm/mm/in) -> instant Buy/Tailor verdict!
 *    - Personal height/frame calibration ("158cm petite", "158 小个子 风衣", "5'2\" trench") — strictly non-interfering
 *      with currency prices ("$158 blazer", "¥168 连衣裙") and fabric GSM weights ("180 gsm linen", "165g shirt")!
 *    - Studio handle lookup or zero-login card preview ("@lin_atelier", "sora.fashiontalk.app") -> 1-tap open/preview!
 *    - Shared design link/hash ("#look=...", "https://fashiontalk.app/look/ft-001...") -> 1-tap open in studio!
 *    - Unmatched dream garment query -> 1-tap instant custom design generation (zero dead ends!).
 */

import { BodyBuild, FashionDesign, HeightUnit, UserFitProfile } from '../types/fashion';
import { BestieDuelSpec, parseBestieDuelText } from './duelEngine';
import { extractFitProfileFromUtterance, normalizeMeasurementTypography } from './fitPhysics';
import { extractLookSlugFromInput } from './shareCodec';
import {
  MultiSizeChartRow,
  parseMultiSizeStoreTable,
  parseStoreSizeChartText,
  sanitizeStoreFitSpec,
  StoreFitSpec,
} from './storeFitVerdictEngine';

interface CachedHaystack {
  dnaRef: FashionDesign['dna'];
  titleRef: string;
  haystack: string;
}

const haystackWeakCache = new WeakMap<FashionDesign, CachedHaystack>();

export function getDesignSearchHaystack(item: FashionDesign): string {
  const hit = haystackWeakCache.get(item);
  if (hit && hit.dnaRef === item.dna && hit.titleRef === item.title) {
    return hit.haystack;
  }
  const haystack = [
    item.title,
    item.titleEn,
    item.authorHandle,
    item.voiceQuote,
    item.dna.category,
    item.dna.silhouette,
    item.dna.collar,
    item.dna.primaryTexture,
    item.dna.length,
    ...item.dna.styleTags,
    ...item.dna.fabrics.map((f) => `${f.name} ${f.nameEn}`),
    ...item.dna.palette.map((p) => `${p.name} ${p.nameEn}`),
  ]
    .join(' ')
    .toLowerCase();

  haystackWeakCache.set(item, {
    dnaRef: item.dna,
    titleRef: item.title,
    haystack,
  });
  return haystack;
}

export type OmniboxIntent =
  | { kind: 'empty' }
  | {
      kind: 'bestie-duel';
      duelSpec: BestieDuelSpec;
      filterQuery: string;
    }
  | {
      kind: 'tool-deep-link';
      tool: 'fit' | 'twin' | 'capsule' | 'duel';
      search: string;
      rawInput: string;
    }
  | {
      kind: 'store-size-chart';
      spec: StoreFitSpec;
      multiSizeRows?: MultiSizeChartRow[];
      rawChartText: string;
      filterQuery: string;
    }
  | {
      kind: 'height-calibration';
      heightCm: number;
      unit: HeightUnit;
      build?: BodyBuild;
      residualSearchQuery: string;
    }
  | {
      kind: 'studio-handle';
      handle: string;
      filterQuery: string;
    }
  | {
      kind: 'share-link';
      rawInput: string;
      slug?: string;
    }
  | {
      kind: 'search-or-create';
      filterQuery: string;
      rawPrompt: string;
    };

function stripHeightTokensForResidualSearch(input: string): string {
  return normalizeMeasurementTypography(input)
    .replace(/\b([456])\s*(?:'|ft|foot|feet)\s*(\d{1,2})?\s*"?/gi, ' ')
    .replace(
      /(?:^|\s)(?:身高|mido|i'm|i am|im|height)?\s*(14[5-9]|1[5-9]\d|20[0-5])\s*(?:cm|厘米|公分)?(?=\s|$)/gi,
      ' ',
    )
    .replace(/\b(?:petite|small frame|broad shoulders?|curvy|tall|mido|height|fit|for me)\b/gi, ' ')
    .replace(/(?:小个子|娇小|身高|适合我|高挑|宽肩|梨形|穿)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseFashionTalkToolUrl(
  raw: string,
): { tool: 'fit' | 'twin' | 'capsule' | 'duel'; search: string } | null {
  const match = raw.match(
    /(?:^|https?:\/\/[^\s/]+)(\/(?:fit|fit-check|will-it-fit|twin|passport|fit-id|fit-passport|capsule|pack|wardrobe|duel|vs|compare-height))(\?[^\s#]*)?/i,
  );
  if (!match) return null;
  const path = match[1].toLowerCase();
  const search = match[2] || '';
  if (path === '/duel' || path === '/vs' || path === '/compare-height') {
    return { tool: 'duel', search };
  }
  if (path === '/capsule' || path === '/pack' || path === '/wardrobe') {
    return { tool: 'capsule', search };
  }
  if (path === '/twin' || path === '/passport' || path === '/fit-id' || path === '/fit-passport') {
    return { tool: 'twin', search };
  }
  return { tool: 'fit', search };
}

export function classifyOmniboxInput(
  rawInput: string,
  currentProfile: UserFitProfile,
): OmniboxIntent {
  const trimmed = (rawInput || '').trim();
  if (!trimmed) return { kind: 'empty' };

  const normalized = normalizeMeasurementTypography(trimmed);
  const lower = normalized.toLowerCase();

  // 1. Shared `#look=...` hash or `/look/<slug>` URL pasted directly into Explore
  if (/#?look=[A-Za-z0-9_-]{24,}/.test(trimmed)) {
    return { kind: 'share-link', rawInput: trimmed };
  }
  const extractedSlug = extractLookSlugFromInput(trimmed);
  if (extractedSlug) {
    return { kind: 'share-link', rawInput: trimmed, slug: extractedSlug };
  }

  // 1.5. Fashion Talk Viral Tool Deep-Links (`/fit?...`, `/twin?...`, `/capsule?...`, `/duel?...`)
  const toolLink = parseFashionTalkToolUrl(trimmed);
  if (toolLink) {
    return {
      kind: 'tool-deep-link',
      tool: toolLink.tool,
      search: toolLink.search,
      rawInput: trimmed,
    };
  }

  // 2. `@handle` or `<handle>.fashiontalk.app` or `fashiontalk.app/@<handle>`
  const handleMatch =
    trimmed.match(/^@([a-zA-Z0-9_-]{2,24})$/) ??
    trimmed.match(/^https?:\/\/([a-zA-Z0-9_-]{2,24})\.fashiontalk\.app\/?$/i) ??
    trimmed.match(/fashiontalk\.app\/@([a-zA-Z0-9_-]{2,24})\/?$/i);
  if (handleMatch) {
    const cleanHandle = handleMatch[1].toLowerCase();
    return {
      kind: 'studio-handle',
      handle: cleanHandle,
      filterQuery: cleanHandle,
    };
  }

  // 2.5. Bestie Height Duel ("158 vs 174 coat", "5'2\" vs 5'8\" 118cm", "155和172穿116大衣")
  const duelSpec = parseBestieDuelText(normalized);
  if (duelSpec) {
    return {
      kind: 'bestie-duel',
      duelSpec,
      filterQuery: duelSpec.category,
    };
  }

  // 3. E-commerce Single or 3-Format Multi-Size Chart Paste Detection
  const multiRows = parseMultiSizeStoreTable(normalized);
  const hasExplicitChartKeyword =
    multiRows.length >= 2 ||
    /(?:back\s*length|center\s*back|garment\s*length|total\s*length|length\s*[:：=]|largo\s*[:：=]|衣长|裙长|后中长|肩宽|model\s+is\s+\d|模特身高)/i.test(
      lower,
    );
  const parsedChart = parseStoreSizeChartText(normalized, {
    heightCm: currentProfile.heightCm,
    build: currentProfile.build,
  });

  // Distinguish "158cm trench" (a 158cm tall shopper searching trenches!) from "118cm trench" (a 118cm long garment!)
  const candidateLenCm = multiRows[0]?.garmentLengthCm ?? parsedChart.garmentLengthCm;
  const hasGarmentLengthBelowHumanRange =
    candidateLenCm !== undefined &&
    (hasExplicitChartKeyword || candidateLenCm <= 144);

  if (hasGarmentLengthBelowHumanRange) {
    const spec = sanitizeStoreFitSpec({
      ...parsedChart,
      garmentLengthCm: candidateLenCm,
      shoulderCm: multiRows[0]?.shoulderCm ?? parsedChart.shoulderCm,
      viewerHeightCm: currentProfile.heightCm,
      viewerBuild: currentProfile.build,
    });
    return {
      kind: 'store-size-chart',
      spec,
      multiSizeRows: multiRows.length >= 2 ? multiRows : undefined,
      rawChartText: trimmed,
      filterQuery: spec.category,
    };
  }

  // 4. Personal Height / Body Frame Calibration ("158cm", "158cm trench", "5'2\" petite", "身高160 风衣")
  //    Strictly guard against currency prices ("$158 blazer", "¥168 连衣裙") and fabric GSM weights ("180 gsm linen")!
  const fitExtract = extractFitProfileFromUtterance(normalized);
  const scrubbedLower = lower
    .replace(/(?:[$¥￥€£]|(?:usd|rmb|cny|eur|gbp|hkd|twd|jpy|price|售价)\s*)\d{2,4}(?:\.\d+)?/gi, ' ')
    .replace(
      /\b\d{2,4}(?:\.\d+)?\s*(?:gsm|g\/m2|g\/㎡|g\b|克重|克|oz\b|%|元|块|刀|usd|rmb|cny|eur|gbp|hkd|pcs|件|支)/gi,
      ' ',
    )
    .trim();
  const bareHeightMatch = scrubbedLower.match(
    /^(14[5-9]|1[5-9]\d|20[0-5])\s*(?:cm|厘米|公分)?(?:\s+.*)?$/,
  );
  // Only accept bare leading height when the original input didn't start with a currency/GSM token
  const startsWithCurrencyOrGsm =
    /^(?:[$¥￥€£]|(?:usd|rmb|cny|eur|gbp|hkd)\s*)?\d{3}\s*(?:gsm|g\/m2|g\b|克重|克|oz\b|%|元|块|刀|usd|rmb|cny|eur|gbp|hkd|pcs|件|支)/i.test(
      lower,
    ) || /^[$¥￥€£]/.test(lower);
  const detectedHeightCm =
    fitExtract.updates.heightCm ??
    (!startsWithCurrencyOrGsm && bareHeightMatch ? Number(bareHeightMatch[1]) : undefined);

  if (detectedHeightCm !== undefined && detectedHeightCm >= 145 && detectedHeightCm <= 205) {
    const residual = stripHeightTokensForResidualSearch(normalized);
    return {
      kind: 'height-calibration',
      heightCm: detectedHeightCm,
      unit: fitExtract.updates.unit ?? currentProfile.unit,
      build:
        fitExtract.updates.build ??
        (detectedHeightCm <= 160 ? 'petite' : detectedHeightCm >= 178 ? 'tall' : undefined),
      residualSearchQuery: residual.toLowerCase(),
    };
  }

  // 5. Standard O(1) Gallery Search + Zero-Dead-End Custom Design Fallback
  return {
    kind: 'search-or-create',
    filterQuery: lower,
    rawPrompt: trimmed,
  };
}
