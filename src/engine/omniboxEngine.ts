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

import { BodyBuild, HeightUnit, UserFitProfile } from '../types/fashion';
import { BestieDuelSpec, parseBestieDuelText } from './duelEngine';
import { extractFitProfileFromUtterance, normalizeMeasurementTypography } from './fitPhysics';
import { getDesignSearchHaystack } from './searchHaystack';
import { extractLookSlugFromInput } from './shareCodec';
import { hasPlainDesignQueryInSearch } from './urlSpecCodecs';
import {
  MultiSizeChartRow,
  parseMultiSizeStoreTable,
  parseStoreSizeChartText,
  sanitizeStoreFitSpec,
  StoreFitSpec,
} from './storeFitVerdictEngine';

export { getDesignSearchHaystack };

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
      plainCardSearch?: string;
      previewToken?: string;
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

function parseStudioCardOmniboxInput(
  trimmed: string,
): { handle: string; plainCardSearch?: string; previewToken?: string } | null {
  const bareAt = trimmed.match(/^@([a-zA-Z0-9_-]{2,24})$/);
  if (bareAt) {
    return { handle: bareAt[1].toLowerCase() };
  }
  const subdomainMatch = trimmed.match(
    /^https?:\/\/([a-zA-Z0-9_-]{2,24})\.(?:staging\.)?fashiontalk\.app\/?(?:\?([^\s#]*))?$/i,
  );
  if (subdomainMatch) {
    const sub = subdomainMatch[1].toLowerCase();
    if (!['www', 'staging', 'api', 'app', 'mcp'].includes(sub)) {
      const qs = subdomainMatch[2] ? `?${subdomainMatch[2]}` : '';
      const sp = new URLSearchParams(qs);
      const isCard = sp.get('card') === '1' || sp.get('card') === 'new' || sp.get('card') === 'true';
      return {
        handle: sub,
        ...(isCard ? { plainCardSearch: qs } : {}),
        ...(sp.get('c') ? { previewToken: sp.get('c')! } : {}),
      };
    }
  }

  // Match `/@<handle>?card=1&...`, `https://(staging.)fashiontalk.app/@<handle>?...`, `/preview/@<handle>?c=...`, or `/?card=1&name=...`
  const cardUrlMatch = trimmed.match(
    /^(?:https?:\/\/[^\s/]+)?(\/(?:preview\/@?|card-preview\/@?|@|studio\/@?|designer\/@?|atelier\/@?)([a-zA-Z0-9_.-]{2,32})|\/(?:card\/new)?)\/?(?:\?([^\s#]*))?$/i,
  );
  if (cardUrlMatch) {
    const rawHandleSeg = cardUrlMatch[2];
    const qs = cardUrlMatch[3] ? `?${cardUrlMatch[3]}` : '';
    const sp = new URLSearchParams(qs);
    const cardFlag = (sp.get('card') || '').trim().toLowerCase();
    const isPlainCard =
      cardFlag === '1' ||
      cardFlag === 'new' ||
      cardFlag === 'true' ||
      cardUrlMatch[1].toLowerCase() === '/card/new';
    const previewTok = sp.get('c')?.trim() || undefined;
    if (rawHandleSeg) {
      const cleanHandle = rawHandleSeg
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '_')
        .replace(/^[-_]+|[-_]+$/g, '')
        .slice(0, 24);
      if (cleanHandle.length >= 2) {
        return {
          handle: cleanHandle,
          ...(isPlainCard && qs ? { plainCardSearch: qs } : {}),
          ...(previewTok ? { previewToken: previewTok } : {}),
        };
      }
    } else if (isPlainCard && (sp.get('name') || sp.get('n') || sp.get('handle'))) {
      const derived = (sp.get('handle') || sp.get('name') || sp.get('n') || 'my_atelier')
        .trim()
        .toLowerCase()
        .replace(/^@+/, '')
        .replace(/[^a-z0-9_-]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 24) || 'my_atelier';
      return {
        handle: derived.length < 3 ? `${derived}_atelier`.slice(0, 24) : derived,
        plainCardSearch: cardFlag ? qs : `${qs ? `${qs}&` : '?'}card=1`,
      };
    }
  }
  return null;
}

export function classifyOmniboxInput(
  rawInput: string,
  currentProfile: UserFitProfile,
): OmniboxIntent {
  const trimmed = (rawInput || '').trim();
  if (!trimmed) return { kind: 'empty' };

  const normalized = normalizeMeasurementTypography(trimmed);
  const lower = normalized.toLowerCase();

  // 1. Shared `#look=...` hash, `/look/<slug>` URL, plain AI `?design=1&...` / `/design/new` URL, or Garment DNA JSON packet (`Bug B89a` / `C74a` fix)
  if (
    /#?look=[A-Za-z0-9_-]{24,}/.test(trimmed) ||
    /(?:^|https?:\/\/[^\s/]+)\/design\/new(?:$|\?)/i.test(trimmed) ||
    (trimmed.includes('?') && hasPlainDesignQueryInSearch(trimmed.slice(trimmed.indexOf('?')))) ||
    (trimmed.startsWith('{') && /"schema"\s*:\s*"fashion-talk\/garment-dna/i.test(trimmed))
  ) {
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

  // 2. `@handle`, `<handle>.fashiontalk.app`, or ANY Calling Card URL (`/@<handle>?card=1&...`, `/preview/@<handle>?c=...`, `/?card=1&name=...`) (`Bug B77` / `C62` fix)
  const studioInput = parseStudioCardOmniboxInput(trimmed);
  if (studioInput) {
    return {
      kind: 'studio-handle',
      handle: studioInput.handle,
      filterQuery: studioInput.handle,
      ...(studioInput.plainCardSearch ? { plainCardSearch: studioInput.plainCardSearch } : {}),
      ...(studioInput.previewToken ? { previewToken: studioInput.previewToken } : {}),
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
      garmentBustCm: multiRows[0]?.garmentBustCm ?? parsedChart.garmentBustCm,
      garmentWaistCm: multiRows[0]?.garmentWaistCm ?? parsedChart.garmentWaistCm,
      garmentHipCm: multiRows[0]?.garmentHipCm ?? parsedChart.garmentHipCm,
      viewerHeightCm: parsedChart.viewerHeightCm ?? currentProfile.heightCm,
      viewerBuild: parsedChart.viewerBuild ?? currentProfile.build,
      sizeMatrix: multiRows.length >= 2 ? multiRows : undefined,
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
