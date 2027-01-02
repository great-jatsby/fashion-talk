/**
 * Ultra-Lightweight Zero-Dependency URL Spec Codecs (~3 kB, 0 Canvas/Catalog Imports)
 *
 * Keeps `routeResolver.ts` and the critical first-paint `index.js` bundle completely free of
 * heavy garment catalogs, visual directors, and Canvas 2D PNG renderers while preserving 100%
 * canonical bijection across `/twin`, `/fit`, and `/capsule` deep links.
 */

import { BodyBuild } from '../types/fashion';
import { base64UrlToUtf8 } from './base64Url';
import type { ClimateCondition } from './climateStylist';

export type PassportAesthetic = 'eastern' | 'tailoring' | 'architectural' | 'linen';
export type StoreFitCategory = 'coat' | 'trench' | 'dress' | 'blazer' | 'top';
export type CapsuleCityId = 'tokyo' | 'paris' | 'milan' | 'nyc' | 'kyoto';
export type UsualSizeCode = 'XS' | 'S' | 'M' | 'L' | 'XL';

export interface FitPassportSpec {
  heightCm: number;
  build: BodyBuild;
  aesthetic: PassportAesthetic;
  displayName?: string;
}

export interface CompactMultiSizeEntry {
  sizeLabel: string;
  garmentLengthCm: number;
  garmentBustCm?: number;
  garmentWaistCm?: number;
  garmentHipCm?: number;
  shoulderCm?: number;
}

export interface StoreFitSpec {
  category: StoreFitCategory;
  garmentLengthCm: number;
  modelHeightCm: number;
  viewerHeightCm: number;
  viewerBuild: BodyBuild;
  shoulderCm?: number;
  garmentBustCm?: number;
  viewerBustCm?: number;
  garmentWaistCm?: number;
  viewerWaistCm?: number;
  garmentHipCm?: number;
  viewerHipCm?: number;
  usualSize?: UsualSizeCode;
  hasStretch: boolean;
  label?: string;
  studioHandle?: string;
  studioName?: string;
  studioWhatsapp?: string;
  sizeMatrix?: CompactMultiSizeEntry[];
}

export interface CapsuleSpec {
  heightCm: number;
  build: BodyBuild;
  cityId: CapsuleCityId;
  tempC: number;
  condition: ClimateCondition;
  vibe: PassportAesthetic;
  ownerName?: string;
}

const VALID_BUILDS = new Set<BodyBuild>(['petite', 'balanced', 'broad', 'curvy', 'tall']);
const VALID_AESTHETICS = new Set<PassportAesthetic>([
  'eastern',
  'tailoring',
  'architectural',
  'linen',
]);
const VALID_STORE_CATEGORIES = new Set<StoreFitCategory>([
  'coat',
  'trench',
  'dress',
  'blazer',
  'top',
]);
const VALID_CITIES = new Set<CapsuleCityId>(['tokyo', 'paris', 'milan', 'nyc', 'kyoto']);
const VALID_CONDS = new Set<ClimateCondition>(['clear', 'rain', 'wind', 'humid']);

export const STORE_CATEGORY_DEFAULT_LENGTH: Record<StoreFitCategory, number> = {
  coat: 120,
  trench: 114,
  dress: 128,
  blazer: 74,
  top: 60,
};

const CITY_DEFAULTS: Record<
  CapsuleCityId,
  { tempC: number; condition: ClimateCondition; defaultVibe: PassportAesthetic }
> = {
  tokyo: { tempC: 14, condition: 'rain', defaultVibe: 'eastern' },
  paris: { tempC: 19, condition: 'clear', defaultVibe: 'tailoring' },
  milan: { tempC: 7, condition: 'wind', defaultVibe: 'architectural' },
  nyc: { tempC: 2, condition: 'wind', defaultVibe: 'architectural' },
  kyoto: { tempC: 26, condition: 'humid', defaultVibe: 'linen' },
};

// ---------------------------------------------------------------------------
// 1. Fit Twin Passport (/twin) URL Codec
// ---------------------------------------------------------------------------

export function sanitizeFitPassportSpec(raw: Partial<FitPassportSpec>): FitPassportSpec {
  const numericHeight = Number.isFinite(raw.heightCm) ? Math.round(Number(raw.heightCm)) : 165;
  const heightCm = Math.min(205, Math.max(145, numericHeight));
  const build: BodyBuild =
    raw.build && VALID_BUILDS.has(raw.build) ? raw.build : heightCm <= 160 ? 'petite' : 'balanced';
  const aesthetic: PassportAesthetic =
    raw.aesthetic && VALID_AESTHETICS.has(raw.aesthetic) ? raw.aesthetic : 'eastern';
  const cleanName = (raw.displayName || '')
    .replace(/[\r\n<>]+/g, '')
    .trim()
    .slice(0, 20)
    .trim();
  return {
    heightCm,
    build,
    aesthetic,
    displayName: cleanName || undefined,
  };
}

export function buildFitPassportShareUrl(spec: FitPassportSpec, origin: string): string {
  const clean = sanitizeFitPassportSpec(spec);
  const base = (origin || 'https://fashiontalk.app').replace(/\/+$/, '');
  const sp = new URLSearchParams();
  sp.set('h', String(clean.heightCm));
  sp.set('b', clean.build);
  sp.set('a', clean.aesthetic);
  if (clean.displayName) {
    sp.set('n', clean.displayName);
  }
  return `${base}/twin?${sp.toString()}`;
}

export function parseFitPassportFromSearch(search: string): FitPassportSpec | null {
  const sp = new URLSearchParams(search || '');
  const rawH = sp.get('h');
  if (!rawH) return null;
  const parsedH = Number(rawH);
  if (!Number.isFinite(parsedH)) return null;
  return sanitizeFitPassportSpec({
    heightCm: parsedH,
    build: (sp.get('b') as BodyBuild | null) ?? undefined,
    aesthetic: (sp.get('a') as PassportAesthetic | null) ?? undefined,
    displayName: sp.get('n') ?? undefined,
  });
}

// ---------------------------------------------------------------------------
// 2. Any-Store Fit Verdict (/fit) URL Codec & Compact Multi-Size Matrix (`sizes=`)
// ---------------------------------------------------------------------------

const VALID_COMPACT_SIZE_LABEL_RE =
  /^(?:XXS|XS|XXL|XL|S|M|L|(?:EU|FR)(?:3[2468]|4[02468])|IT(?:3[68]|4[02468]|5[02])|(?:US|UK)(?:20|18|16|14|12|10|8|6|4|2|0)|JP(?:15|13|11|9|7|5))$/;

function parseOptionalBoundedInt(
  val: unknown,
  min: number,
  max: number,
): number | undefined {
  if (val === undefined || val === null || val === '') return undefined;
  const n = typeof val === 'string' ? (val.trim() ? Number(val.trim()) : NaN) : Number(val);
  if (!Number.isFinite(n)) return undefined;
  const rounded = Math.round(n);
  return rounded >= min && rounded <= max ? rounded : undefined;
}

/**
 * Sanitizes a multi-size chart (`2..7` distinct canonical size rows) for compact URL transport.
 * Returns `undefined` when fewer than 2 valid rows are present so single-size specs stay minimal.
 */
export function sanitizeSizeMatrix(
  raw?: readonly Partial<CompactMultiSizeEntry>[] | null,
): CompactMultiSizeEntry[] | undefined {
  if (!Array.isArray(raw) || raw.length < 2) return undefined;
  const seen = new Set<string>();
  const out: CompactMultiSizeEntry[] = [];
  for (const row of raw) {
    if (!row || typeof row !== 'object') continue;
    const sizeLabel = String(row.sizeLabel || '')
      .trim()
      .toUpperCase()
      .replace(/\s+/g, '');
    if (!VALID_COMPACT_SIZE_LABEL_RE.test(sizeLabel) || seen.has(sizeLabel)) continue;
    const rawLen = Number(row.garmentLengthCm);
    if (!Number.isFinite(rawLen)) continue;
    const garmentLengthCm = Math.min(155, Math.max(36, Math.round(rawLen)));
    const garmentBustCm = parseOptionalBoundedInt(row.garmentBustCm, 70, 160);
    const garmentWaistCm = parseOptionalBoundedInt(row.garmentWaistCm, 52, 150);
    const garmentHipCm = parseOptionalBoundedInt(row.garmentHipCm, 72, 170);
    const shoulderCm = parseOptionalBoundedInt(row.shoulderCm, 30, 68);
    seen.add(sizeLabel);
    out.push({
      sizeLabel,
      garmentLengthCm,
      ...(garmentBustCm !== undefined ? { garmentBustCm } : {}),
      ...(garmentWaistCm !== undefined ? { garmentWaistCm } : {}),
      ...(garmentHipCm !== undefined ? { garmentHipCm } : {}),
      ...(shoulderCm !== undefined ? { shoulderCm } : {}),
    });
    if (out.length >= 7) break;
  }
  return out.length >= 2 ? out : undefined;
}

/**
 * Encodes `2..7` multi-size rows into compact, human- & AI-readable query syntax:
 * `XS:104:86:::40,S:110:92:::42,M:116:98:::44,L:122:104:::46` (with trailing empty colons trimmed).
 */
export function encodeCompactSizeMatrix(
  rows?: readonly Partial<CompactMultiSizeEntry>[] | null,
): string {
  const clean = sanitizeSizeMatrix(rows);
  if (!clean) return '';
  return clean
    .map((r) => {
      const cols = [
        r.sizeLabel,
        String(r.garmentLengthCm),
        r.garmentBustCm !== undefined ? String(r.garmentBustCm) : '',
        r.garmentWaistCm !== undefined ? String(r.garmentWaistCm) : '',
        r.garmentHipCm !== undefined ? String(r.garmentHipCm) : '',
        r.shoulderCm !== undefined ? String(r.shoulderCm) : '',
      ];
      while (cols.length > 2 && cols[cols.length - 1] === '') {
        cols.pop();
      }
      return cols.join(':');
    })
    .join(',');
}

export function decodeCompactSizeMatrix(
  encoded?: string | null,
): CompactMultiSizeEntry[] | undefined {
  if (!encoded) return undefined;
  const trimmed = encoded.trim();
  if (!trimmed || trimmed.length > 480) return undefined;
  const candidates: Partial<CompactMultiSizeEntry>[] = [];
  for (const seg of trimmed.split(',').slice(0, 10)) {
    const parts = seg.trim().split(':');
    if (parts.length < 2) continue;
    const lenStr = (parts[1] || '').trim();
    if (!lenStr) continue;
    const parsedLen = Number(lenStr);
    if (!Number.isFinite(parsedLen)) continue;
    candidates.push({
      sizeLabel: parts[0],
      garmentLengthCm: parsedLen,
      garmentBustCm: parseOptionalBoundedInt(parts[2], 70, 160),
      garmentWaistCm: parseOptionalBoundedInt(parts[3], 52, 150),
      garmentHipCm: parseOptionalBoundedInt(parts[4], 72, 170),
      shoulderCm: parseOptionalBoundedInt(parts[5], 30, 68),
    });
  }
  return sanitizeSizeMatrix(candidates);
}

/**
 * Formats a `CompactMultiSizeEntry[]` back into canonical inline size-chart prose that is both
 * effortless for shoppers to read/edit AND 100% bijective under `parseMultiSizeStoreTable`.
 */
export function formatSizeMatrixAsChartText(
  rows?: readonly Partial<CompactMultiSizeEntry>[] | null,
): string {
  const clean = sanitizeSizeMatrix(rows);
  if (!clean) return '';
  return clean
    .map((r) => {
      const fields = [
        r.garmentBustCm !== undefined ? `Bust ${r.garmentBustCm}cm` : '',
        r.garmentWaistCm !== undefined ? `Waist ${r.garmentWaistCm}cm` : '',
        r.garmentHipCm !== undefined ? `Hip ${r.garmentHipCm}cm` : '',
        r.shoulderCm !== undefined ? `Shoulder ${r.shoulderCm}cm` : '',
        `Back length ${r.garmentLengthCm}cm`,
      ].filter(Boolean);
      return `${r.sizeLabel}: ${fields.join(' ')}`;
    })
    .join(' / ');
}

export function sanitizeStoreFitSpec(raw: Partial<StoreFitSpec>): StoreFitSpec {
  const category: StoreFitCategory =
    raw.category && VALID_STORE_CATEGORIES.has(raw.category) ? raw.category : 'coat';
  const defaultLen = STORE_CATEGORY_DEFAULT_LENGTH[category];
  const rawLen = Number(raw.garmentLengthCm);
  const garmentLengthCm = Number.isFinite(rawLen)
    ? Math.min(155, Math.max(36, Math.round(rawLen)))
    : defaultLen;

  const rawModelH = Number(raw.modelHeightCm);
  const modelHeightCm = Number.isFinite(rawModelH)
    ? Math.min(195, Math.max(155, Math.round(rawModelH)))
    : 178;

  const rawViewerH = Number(raw.viewerHeightCm);
  const viewerHeightCm = Number.isFinite(rawViewerH)
    ? Math.min(205, Math.max(145, Math.round(rawViewerH)))
    : 165;

  const viewerBuild: BodyBuild =
    raw.viewerBuild && VALID_BUILDS.has(raw.viewerBuild)
      ? raw.viewerBuild
      : viewerHeightCm <= 160
        ? 'petite'
        : 'balanced';

  const rawShoulder = Number(raw.shoulderCm);
  const shoulderCm =
    raw.shoulderCm !== undefined &&
    Number.isFinite(rawShoulder) &&
    rawShoulder >= 30 &&
    rawShoulder <= 68
      ? Math.round(rawShoulder)
      : undefined;

  const rawGarmentBust = Number(raw.garmentBustCm);
  const garmentBustCm =
    raw.garmentBustCm !== undefined &&
    Number.isFinite(rawGarmentBust) &&
    rawGarmentBust >= 70 &&
    rawGarmentBust <= 160
      ? Math.round(rawGarmentBust)
      : undefined;

  const rawViewerBust = Number(raw.viewerBustCm);
  const viewerBustCm =
    raw.viewerBustCm !== undefined &&
    Number.isFinite(rawViewerBust) &&
    rawViewerBust >= 68 &&
    rawViewerBust <= 145
      ? Math.round(rawViewerBust)
      : undefined;

  const rawGarmentWaist = Number(raw.garmentWaistCm);
  const garmentWaistCm =
    raw.garmentWaistCm !== undefined &&
    Number.isFinite(rawGarmentWaist) &&
    rawGarmentWaist >= 52 &&
    rawGarmentWaist <= 150
      ? Math.round(rawGarmentWaist)
      : undefined;

  const rawViewerWaist = Number(raw.viewerWaistCm);
  const viewerWaistCm =
    raw.viewerWaistCm !== undefined &&
    Number.isFinite(rawViewerWaist) &&
    rawViewerWaist >= 50 &&
    rawViewerWaist <= 140
      ? Math.round(rawViewerWaist)
      : undefined;

  const rawGarmentHip = Number(raw.garmentHipCm);
  const garmentHipCm =
    raw.garmentHipCm !== undefined &&
    Number.isFinite(rawGarmentHip) &&
    rawGarmentHip >= 72 &&
    rawGarmentHip <= 170
      ? Math.round(rawGarmentHip)
      : undefined;

  const rawViewerHip = Number(raw.viewerHipCm);
  const viewerHipCm =
    raw.viewerHipCm !== undefined &&
    Number.isFinite(rawViewerHip) &&
    rawViewerHip >= 70 &&
    rawViewerHip <= 160
      ? Math.round(rawViewerHip)
      : undefined;

  const usualSize: UsualSizeCode | undefined =
    raw.usualSize === 'XS' ||
    raw.usualSize === 'S' ||
    raw.usualSize === 'M' ||
    raw.usualSize === 'L' ||
    raw.usualSize === 'XL'
      ? raw.usualSize
      : undefined;

  const cleanLabel = (raw.label || '')
    .replace(/[\r\n<>]+/g, '')
    .trim()
    .slice(0, 28)
    .trim();

  const cleanStudioHandleRaw = (raw.studioHandle || '')
    .trim()
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/^@+/, '')
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24)
    .replace(/^_+|_+$/g, '');
  const studioHandle = cleanStudioHandleRaw.length >= 2 ? cleanStudioHandleRaw : undefined;

  const studioName =
    (raw.studioName || '')
      .replace(/[\x00-\x1F\x7F<>]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 42)
      .trim() || undefined;

  const waDigits = (raw.studioWhatsapp || '')
    .trim()
    .replace(/^https?:\/\/(?:api\.whatsapp\.com\/send\?phone=|wa\.me\/)/i, '')
    .split(/[?&/#]/)[0]
    .replace(/\D+/g, '')
    .replace(/^00+/, '');
  const studioWhatsapp =
    waDigits.length >= 7 && waDigits.length <= 15 ? waDigits : undefined;

  const sizeMatrix = sanitizeSizeMatrix(raw.sizeMatrix);

  return {
    category,
    garmentLengthCm,
    modelHeightCm,
    viewerHeightCm,
    viewerBuild,
    shoulderCm,
    ...(garmentBustCm !== undefined ? { garmentBustCm } : {}),
    ...(viewerBustCm !== undefined ? { viewerBustCm } : {}),
    ...(garmentWaistCm !== undefined ? { garmentWaistCm } : {}),
    ...(viewerWaistCm !== undefined ? { viewerWaistCm } : {}),
    ...(garmentHipCm !== undefined ? { garmentHipCm } : {}),
    ...(viewerHipCm !== undefined ? { viewerHipCm } : {}),
    ...(usualSize !== undefined ? { usualSize } : {}),
    hasStretch: Boolean(raw.hasStretch),
    label: cleanLabel || undefined,
    ...(studioHandle ? { studioHandle } : {}),
    ...(studioName ? { studioName } : {}),
    ...(studioWhatsapp ? { studioWhatsapp } : {}),
    ...(sizeMatrix ? { sizeMatrix } : {}),
  };
}

export function buildStoreFitShareUrl(
  rawSpec: Partial<StoreFitSpec>,
  origin = 'https://fashiontalk.app',
): string {
  const s = sanitizeStoreFitSpec(rawSpec);
  const base = (origin || 'https://fashiontalk.app').replace(/\/+$/, '');
  const sp = new URLSearchParams();
  sp.set('cat', s.category);
  sp.set('cm', String(s.garmentLengthCm));
  sp.set('m', String(s.modelHeightCm));
  sp.set('h', String(s.viewerHeightCm));
  sp.set('b', s.viewerBuild);
  if (s.hasStretch) sp.set('st', '1');
  if (s.shoulderCm !== undefined) sp.set('sh', String(s.shoulderCm));
  if (s.garmentBustCm !== undefined) sp.set('gb', String(s.garmentBustCm));
  if (s.viewerBustCm !== undefined) sp.set('vb', String(s.viewerBustCm));
  if (s.garmentWaistCm !== undefined) sp.set('gw', String(s.garmentWaistCm));
  if (s.viewerWaistCm !== undefined) sp.set('vw', String(s.viewerWaistCm));
  if (s.garmentHipCm !== undefined) sp.set('gh', String(s.garmentHipCm));
  if (s.viewerHipCm !== undefined) sp.set('vh', String(s.viewerHipCm));
  if (s.usualSize !== undefined) sp.set('us', s.usualSize);
  if (s.label) sp.set('n', s.label);
  if (s.studioHandle) sp.set('studio', s.studioHandle);
  if (s.studioName) sp.set('sn', s.studioName);
  if (s.studioWhatsapp) sp.set('wa', s.studioWhatsapp);
  if (s.sizeMatrix && s.sizeMatrix.length >= 2) {
    sp.set('sizes', encodeCompactSizeMatrix(s.sizeMatrix));
  }
  return `${base}/fit?${sp.toString()}`;
}

export function parseStoreFitSpecFromSearch(search: string): StoreFitSpec | null {
  const sp = new URLSearchParams(search || '');
  const sizeMatrix = decodeCompactSizeMatrix(sp.get('sizes'));
  const rawCm = sp.get('cm') ?? sp.get('len');
  if (!rawCm && !sizeMatrix) return null;
  const parsedCm = rawCm
    ? Number(rawCm)
    : sizeMatrix![Math.floor(sizeMatrix!.length / 2)].garmentLengthCm;
  if (!Number.isFinite(parsedCm)) return null;
  return sanitizeStoreFitSpec({
    category: (sp.get('cat') as StoreFitCategory | null) ?? undefined,
    garmentLengthCm: parsedCm,
    modelHeightCm: sp.get('m') ? Number(sp.get('m')) : undefined,
    viewerHeightCm: sp.get('h') ? Number(sp.get('h')) : undefined,
    viewerBuild: (sp.get('b') as BodyBuild | null) ?? undefined,
    shoulderCm: sp.get('sh') ? Number(sp.get('sh')) : undefined,
    garmentBustCm: sp.get('gb') ? Number(sp.get('gb')) : undefined,
    viewerBustCm: sp.get('vb') ? Number(sp.get('vb')) : undefined,
    garmentWaistCm: sp.get('gw') ? Number(sp.get('gw')) : undefined,
    viewerWaistCm: sp.get('vw') ? Number(sp.get('vw')) : undefined,
    garmentHipCm: sp.get('gh') ? Number(sp.get('gh')) : undefined,
    viewerHipCm: sp.get('vh') ? Number(sp.get('vh')) : undefined,
    usualSize: (sp.get('us') as UsualSizeCode | null) ?? undefined,
    hasStretch: sp.get('st') === '1',
    label: sp.get('n') ?? sp.get('title') ?? undefined,
    studioHandle: sp.get('studio') ?? undefined,
    studioName: sp.get('sn') ?? undefined,
    studioWhatsapp: sp.get('wa') ?? undefined,
    sizeMatrix,
  });
}

// ---------------------------------------------------------------------------
// 3. Height × City Capsule (/capsule) URL Codec
// ---------------------------------------------------------------------------

export function sanitizeCapsuleSpec(raw: Partial<CapsuleSpec>): CapsuleSpec {
  const cityId: CapsuleCityId =
    raw.cityId && VALID_CITIES.has(raw.cityId) ? raw.cityId : 'tokyo';
  const preset = CITY_DEFAULTS[cityId];

  const rawH = Number(raw.heightCm);
  const heightCm = Number.isFinite(rawH) ? Math.min(205, Math.max(145, Math.round(rawH))) : 165;

  const build: BodyBuild =
    raw.build && VALID_BUILDS.has(raw.build)
      ? raw.build
      : heightCm <= 160
        ? 'petite'
        : 'balanced';

  const rawTemp = Number(raw.tempC);
  const tempC =
    raw.tempC !== undefined && Number.isFinite(rawTemp)
      ? Math.min(36, Math.max(-5, Math.round(rawTemp)))
      : preset.tempC;

  const condition: ClimateCondition =
    raw.condition && VALID_CONDS.has(raw.condition) ? raw.condition : preset.condition;

  const vibe: PassportAesthetic =
    raw.vibe && VALID_AESTHETICS.has(raw.vibe) ? raw.vibe : preset.defaultVibe;

  const cleanName = (raw.ownerName || '')
    .replace(/[\r\n<>]+/g, '')
    .trim()
    .slice(0, 20)
    .trim();

  return {
    heightCm,
    build,
    cityId,
    tempC,
    condition,
    vibe,
    ownerName: cleanName || undefined,
  };
}

export function buildCapsuleShareUrl(rawSpec: Partial<CapsuleSpec>, origin: string): string {
  const s = sanitizeCapsuleSpec(rawSpec);
  const base = (origin || 'https://fashiontalk.app').replace(/\/+$/, '');
  const sp = new URLSearchParams();
  sp.set('h', String(s.heightCm));
  sp.set('b', s.build);
  sp.set('city', s.cityId);
  sp.set('c', String(s.tempC));
  sp.set('cond', s.condition);
  sp.set('vibe', s.vibe);
  if (s.ownerName) sp.set('n', s.ownerName);
  return `${base}/capsule?${sp.toString()}`;
}

export function parseCapsuleSpecFromSearch(search: string): CapsuleSpec | null {
  const sp = new URLSearchParams(search || '');
  const hasSignal = sp.has('city') || sp.has('c') || sp.has('h') || sp.has('vibe');
  if (!hasSignal) return null;
  const rawTemp = sp.get('c');
  const rawH = sp.get('h');
  return sanitizeCapsuleSpec({
    heightCm: rawH !== null && rawH !== '' ? Number(rawH) : undefined,
    build: (sp.get('b') as BodyBuild | null) ?? undefined,
    cityId: (sp.get('city') as CapsuleCityId | null) ?? undefined,
    tempC: rawTemp !== null && rawTemp !== '' ? Number(rawTemp) : undefined,
    condition: (sp.get('cond') as ClimateCondition | null) ?? undefined,
    vibe: (sp.get('vibe') as PassportAesthetic | null) ?? undefined,
    ownerName: sp.get('n') ?? undefined,
  });
}

// ---------------------------------------------------------------------------
// 4. Zero-Dependency Calling Card Preview Token Handle Reader (`?c=<b64url>`)
//    Avoids pulling `SEED_GALLERY` (35 KB) into the critical first-paint router bundle.
// ---------------------------------------------------------------------------

export function peekCardPreviewHandle(token?: string | null): string | null {
  if (!token) return null;
  const trimmed = token.trim();
  if (!trimmed || trimmed.length > 2400) return null;
  try {
    const raw = base64UrlToUtf8(trimmed);
    const parsed = JSON.parse(raw) as { v?: number; h?: string; n?: string } | null;
    if (!parsed || parsed.v !== 1 || typeof parsed.n !== 'string') return null;
    const candidate = (parsed.h || parsed.n || '')
      .trim()
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/^@+/, '')
      .replace(/[^a-z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 24)
      .replace(/^_+|_+$/g, '');
    if (!candidate) return 'my_atelier';
    return candidate.length < 3 ? `${candidate}_atelier`.slice(0, 24) : candidate;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// 5. Bestie Height Duel (/duel) URL Codec (Invariant I-32)
// ---------------------------------------------------------------------------

export interface BestieDuelSpec {
  heightACm: number;
  heightBCm: number;
  category: StoreFitCategory;
  garmentLengthCm: number;
  nameA?: string;
  nameB?: string;
}

export function sanitizeDuelSpec(raw: Partial<BestieDuelSpec>): BestieDuelSpec {
  const category: StoreFitCategory =
    raw.category && VALID_STORE_CATEGORIES.has(raw.category) ? raw.category : 'coat';
  const rawA = Number(raw.heightACm);
  const heightACm = Number.isFinite(rawA) ? Math.min(205, Math.max(145, Math.round(rawA))) : 158;
  const rawB = Number(raw.heightBCm);
  const heightBCm = Number.isFinite(rawB)
    ? Math.min(205, Math.max(145, Math.round(rawB)))
    : heightACm <= 165
      ? 174
      : 158;
  const rawLen = Number(raw.garmentLengthCm);
  const garmentLengthCm = Number.isFinite(rawLen)
    ? Math.min(155, Math.max(36, Math.round(rawLen)))
    : STORE_CATEGORY_DEFAULT_LENGTH[category];

  const cleanNameA = (raw.nameA || '')
    .replace(/[\r\n<>]+/g, '')
    .trim()
    .slice(0, 16)
    .trim();
  const cleanNameB = (raw.nameB || '')
    .replace(/[\r\n<>]+/g, '')
    .trim()
    .slice(0, 16)
    .trim();

  return {
    heightACm,
    heightBCm,
    category,
    garmentLengthCm,
    nameA: cleanNameA || undefined,
    nameB: cleanNameB || undefined,
  };
}

export function buildDuelShareUrl(rawSpec: Partial<BestieDuelSpec>, origin: string): string {
  const s = sanitizeDuelSpec(rawSpec);
  const base = (origin || 'https://fashiontalk.app').replace(/\/+$/, '');
  const sp = new URLSearchParams();
  sp.set('a', String(s.heightACm));
  sp.set('b', String(s.heightBCm));
  sp.set('cat', s.category);
  sp.set('cm', String(s.garmentLengthCm));
  if (s.nameA) sp.set('na', s.nameA);
  if (s.nameB) sp.set('nb', s.nameB);
  return `${base}/duel?${sp.toString()}`;
}

export function parseDuelSpecFromSearch(search: string): BestieDuelSpec | null {
  const sp = new URLSearchParams(search || '');
  const hasSignal = sp.has('a') || sp.has('b') || sp.has('h1') || sp.has('h2');
  if (!hasSignal) return null;
  const rawA = sp.get('a') ?? sp.get('h1');
  const rawB = sp.get('b') ?? sp.get('h2');
  const rawLen = sp.get('cm') ?? sp.get('len');
  return sanitizeDuelSpec({
    heightACm: rawA !== null && rawA !== '' ? Number(rawA) : undefined,
    heightBCm: rawB !== null && rawB !== '' ? Number(rawB) : undefined,
    category: (sp.get('cat') as StoreFitCategory | null) ?? undefined,
    garmentLengthCm: rawLen !== null && rawLen !== '' ? Number(rawLen) : undefined,
    nameA: sp.get('na') ?? undefined,
    nameB: sp.get('nb') ?? undefined,
  });
}

// ---------------------------------------------------------------------------
// 5. Plain-URL AI Tool Action Link Peekers (Zero Heavy Catalog Dependencies)
// ---------------------------------------------------------------------------

export function peekPlainCardHandleFromSearch(
  search: string,
  pathnameHandleHint?: string | null,
): string | null {
  const sp = new URLSearchParams(search || '');
  const cardFlag = (sp.get('card') || '').trim().toLowerCase();
  const rawName = (sp.get('name') || sp.get('n') || sp.get('studio_name') || '').trim();
  const rawHandle = (sp.get('handle') || sp.get('h') || pathnameHandleHint || '').trim();
  if (cardFlag !== '1' && cardFlag !== 'new' && cardFlag !== 'true') {
    return null;
  }
  const basis = (rawHandle || rawName)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/^@+/, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24)
    .replace(/^_+|_+$/g, '');
  if (!basis) return 'my_atelier';
  return basis.length < 3 ? `${basis}_atelier`.slice(0, 24) : basis;
}

export function hasPlainDesignQueryInSearch(search: string): boolean {
  const sp = new URLSearchParams(search || '');
  const flag = (sp.get('design') || '').trim().toLowerCase();
  if (flag !== '1' && flag !== 'new' && flag !== 'true') return false;
  return Boolean((sp.get('title') || sp.get('t') || sp.get('cat') || sp.get('category') || '').trim());
}
