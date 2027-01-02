/**
 * Zero-Tape-Measure Global "Usual Size Rosetta" & Cross-Brand Vanity-Size Drift Engine ($0 AI Tokens)
 *
 * Solves the #1 real-world barrier in online garment fit checks: 95% of shoppers do not have a soft
 * measuring tape handy, yet 100% know their height and the street-brand size they usually wear
 * ("Usually S", "US 4", "UK 8", "EU 36", "IT 40", "平时穿S码", "160/84A").
 *
 * - Maps `(usualSize, build)` deterministically to ISO-8559 / ASTM D5585 / GB/T 1335 anthropometric
 *   `(bustCm, waistCm, hipCm)` contours as a zero-friction fallback whenever explicit tape-measured
 *   cm/inch contours are omitted (`explicitCm ?? rosettaCm`).
 * - Detects cross-region / boutique vanity-size drift (`tierDelta = winIdx - usualIdx`), warning buyers
 *   when an indie/Asian/vintage table runs 1–2+ sizes smaller or larger than their usual size.
 */

import { pick } from '../data/i18n';
import { BodyBuild, Locale } from '../types/fashion';
import { normalizeMeasurementTypography } from './fitPhysics';

export type UsualSizeTier = 'XS' | 'S' | 'M' | 'L' | 'XL';

export const USUAL_SIZE_TIERS: readonly UsualSizeTier[] = ['XS', 'S', 'M', 'L', 'XL'] as const;

const TIER_INDEX: Record<UsualSizeTier, number> = {
  XS: 0,
  S: 1,
  M: 2,
  L: 3,
  XL: 4,
};

const BASE_ANTHROPOMETRIC_CONTOURS: Record<
  UsualSizeTier,
  { bustCm: number; waistCm: number; hipCm: number }
> = {
  XS: { bustCm: 80, waistCm: 63, hipCm: 88 },
  S: { bustCm: 85, waistCm: 67, hipCm: 92 },
  M: { bustCm: 90, waistCm: 72, hipCm: 97 },
  L: { bustCm: 96, waistCm: 78, hipCm: 103 },
  XL: { bustCm: 103, waistCm: 85, hipCm: 110 },
};

export function isValidUsualSizeTier(val: unknown): val is UsualSizeTier {
  return val === 'XS' || val === 'S' || val === 'M' || val === 'L' || val === 'XL';
}

/**
 * Deterministic anthropometric contour estimator (`waistCm < bustCm < hipCm` and strictly monotonic
 * across `XS < S < M < L < XL` for every `BodyBuild`).
 */
export function estimateContoursFromUsualSize(
  usualSize: UsualSizeTier,
  build: BodyBuild = 'balanced',
): { bustCm: number; waistCm: number; hipCm: number } {
  const base = BASE_ANTHROPOMETRIC_CONTOURS[usualSize];
  const bustDelta = build === 'broad' ? 2 : build === 'petite' ? -1 : 0;
  const waistDelta = build === 'curvy' || build === 'petite' ? -1 : 0;
  const hipDelta = build === 'curvy' ? 4 : build === 'petite' ? -1 : 0;
  return {
    bustCm: base.bustCm + bustDelta,
    waistCm: base.waistCm + waistDelta,
    hipCm: base.hipCm + hipDelta,
  };
}

/**
 * Normalizes any global alpha, US, UK, EU/FR, IT, or CN/JP national standard size code (`160/84A`)
 * into a canonical 5-tier `UsualSizeTier`.
 */
export function normalizeAnySizeTokenToTier(rawToken: string): UsualSizeTier | null {
  const clean = (rawToken || '').trim().toUpperCase().replace(/\s+/g, '');
  if (!clean) return null;

  if (clean === 'XXS' || clean === 'XS') return 'XS';
  if (clean === 'S') return 'S';
  if (clean === 'M') return 'M';
  if (clean === 'L') return 'L';
  if (clean === 'XL' || clean === 'XXL') return 'XL';

  // CN / JP ISO standard `160/84A`, `165/88A`, `170/92B` (keyed on standard net bust circumference)
  const cnMatch = clean.match(/^1[5-8]\d\/(\d{2,3})[A-C]?$/);
  if (cnMatch) {
    const bustCode = Number(cnMatch[1]);
    if (bustCode <= 81) return 'XS';
    if (bustCode <= 86) return 'S';
    if (bustCode <= 90) return 'M';
    if (bustCode <= 94) return 'L';
    return 'XL';
  }

  const usMatch = clean.match(/^US(\d{1,2})$/);
  if (usMatch) {
    const n = Number(usMatch[1]);
    if (n <= 2) return 'XS';
    if (n === 4) return 'S';
    if (n === 6 || n === 8) return 'M';
    if (n === 10) return 'L';
    if (n >= 12 && n <= 18) return 'XL';
    return null;
  }

  const ukMatch = clean.match(/^UK(\d{1,2})$/);
  if (ukMatch) {
    const n = Number(ukMatch[1]);
    if (n <= 6) return 'XS';
    if (n === 8) return 'S';
    if (n === 10 || n === 12) return 'M';
    if (n === 14) return 'L';
    if (n >= 16 && n <= 20) return 'XL';
    return null;
  }

  const euMatch = clean.match(/^(?:EU|FR)(\d{2})$/);
  if (euMatch) {
    const n = Number(euMatch[1]);
    if (n <= 34) return 'XS';
    if (n === 36) return 'S';
    if (n === 38) return 'M';
    if (n === 40) return 'L';
    if (n >= 42 && n <= 48) return 'XL';
    return null;
  }

  const itMatch = clean.match(/^IT(\d{2})$/);
  if (itMatch) {
    const n = Number(itMatch[1]);
    if (n <= 38) return 'XS';
    if (n === 40) return 'S';
    if (n === 42 || n === 44) return 'M';
    if (n === 46) return 'L';
    if (n >= 48 && n <= 52) return 'XL';
    return null;
  }

  // Japanese JIS L 4005 (`JP 5` = XS, `JP 7` = S, `JP 9` = M, `JP 11` = L, `JP 13`/`JP 15` = XL)
  const jpMatch = clean.match(/^JP(\d{1,2})$/);
  if (jpMatch) {
    const n = Number(jpMatch[1]);
    if (n <= 5) return 'XS';
    if (n === 7) return 'S';
    if (n === 9) return 'M';
    if (n === 11) return 'L';
    if (n >= 13 && n <= 19) return 'XL';
    return null;
  }

  return null;
}

const ROSETTA_TOKEN_BODY =
  '(?:1[5-8]\\d\\s*\\/\\s*\\d{2,3}[A-C]?|(?:US|UK)\\s*(?:20|18|16|14|12|10|8|6|4|2|0)|(?:EU|FR)\\s*(?:3[2468]|4[02468])|IT\\s*(?:3[68]|4[02468]|5[02])|JP\\s*(?:15|13|11|9|7|5)|XXS|XS|XXL|XL|S|M|L)(?![0-9A-Za-z])';

/**
 * Extracts a buyer's self-reported usual street size from natural queries ("usually S", "I wear US 4",
 * "talla habitual M", "平时穿S码", "日常穿 160/84A") while strictly ignoring store model-wear sentences
 * ("Model is 178cm wearing size S") and garment size-table columns.
 */
export function extractBuyerUsualSizeFromText(rawText: string): UsualSizeTier | undefined {
  const norm = normalizeMeasurementTypography(rawText || '');
  if (!norm) return undefined;

  // Scrub third-person store model-wear clauses first (without crossing ASCII or CJK sentence stops `.` / `。`)
  const scrubbed = norm.replace(
    /(?:model|modelo|模特)[^.。;；\n/|]{0,56}?(?:wears?|wearing|in\s+size|is\s+in|lleva|usa|试穿|身穿|穿)\s*(?:a\s+|la\s+)?(?:size|talla|尺码|码)?\s*(?:1[5-8]\d\s*\/\s*\d{2,3}[a-z]?|(?:xxs|xs|s|m|l|xl|xxl)|(?:(?:eu|fr|it|us|uk|jp)\s*\d{1,2}))\s*码?(?:\s*[.。;；])?/gi,
    ' ',
  );

  const patterns = [
    new RegExp(
      `(?:i\\s+(?:usually\\s+|normally\\s+)?wear|usually(?:\\s+wear|\\s+a|\\s+in)?(?:\\s+size)?|normally(?:\\s+wear)?(?:\\s+size)?|my\\s+usual\\s+size(?:\\s+is)?)\\s*[:：=]?\\s*(${ROSETTA_TOKEN_BODY})(?=[\\s|,;/.)]|$)`,
      'i',
    ),
    new RegExp(
      `(?:normalmente\\s+(?:uso|llevo)|suelo\\s+(?:usar|llevar)|mi\\s+talla\\s+habitual(?:\\s+es)?|talla\\s+habitual)\\s*[:：=]?\\s*(${ROSETTA_TOKEN_BODY})(?=[\\s|,;/.)]|$)`,
      'i',
    ),
    new RegExp(
      `(?:我?(?:平时|日常|一般|通常)(?:都?穿)?(?:尺?码)?|本人(?:平时)?穿|我的?常穿尺?码)\\s*[:：=]?\\s*(${ROSETTA_TOKEN_BODY})\\s*码?`,
      'i',
    ),
  ];

  for (const re of patterns) {
    const m = scrubbed.match(re);
    if (m?.[1]) {
      const tier = normalizeAnySizeTokenToTier(m[1]);
      if (tier) return tier;
    }
  }
  return undefined;
}

export interface SizeDriftNotice {
  usualSize: UsualSizeTier;
  winningSizeLabel: string;
  winningTier: UsualSizeTier;
  tierDelta: number; // >0 means store runs small (size up); <0 means store runs large/oversized (size down)
  tableMaxedOut?: boolean;
  badge: string;
}

export function computeSizeDriftNotice(
  usualSize: UsualSizeTier | undefined,
  winningSizeLabel: string,
  locale: Locale = 'en',
  winningStillBinds = false,
): SizeDriftNotice | null {
  if (!usualSize) return null;
  const winningTier = normalizeAnySizeTokenToTier(winningSizeLabel);
  if (!winningTier) return null;

  // Counterexample C47 / Invariant I-53: If even the least-tight size in the pasted table STILL binds
  // on the buyer's contours, NEVER claim the table "Runs Generous" (even if winningTier <= usualSize
  // because larger sizes aren't stocked in the table) — warn that the entire listed range runs too small!
  if (winningStillBinds) {
    return {
      usualSize,
      winningSizeLabel,
      winningTier,
      tierDelta: Math.max(1, TIER_INDEX[usualSize] - TIER_INDEX[winningTier] + 1),
      tableMaxedOut: true,
      badge: pick(locale, {
        en: `All Listed Sizes Run Small for Usual ${usualSize} · Even ${winningSizeLabel} Binds`,
        es: `Toda la Tabla Talla Pequeña para ${usualSize} · Incluso ${winningSizeLabel} Oprime`,
        zh: `整张尺码表偏小预警 · 平时穿 ${usualSize} 连 ${winningSizeLabel} 码仍偏紧`,
      }),
    };
  }

  const tierDelta = TIER_INDEX[winningTier] - TIER_INDEX[usualSize];
  if (tierDelta === 0) return null;

  const steps = Math.abs(tierDelta);
  const badge =
    tierDelta > 0
      ? pick(locale, {
          en: `Runs ${steps} ${steps === 1 ? 'Size' : 'Sizes'} Small · Usually ${usualSize} → Take ${winningSizeLabel}`,
          es: `Talla ${steps} ${steps === 1 ? 'Punto' : 'Puntos'} Pequeña · Usas ${usualSize} → Elige ${winningSizeLabel}`,
          zh: `尺码偏小 ${steps} 码预警 · 平时穿 ${usualSize} → 这件选 ${winningSizeLabel}`,
        })
      : pick(locale, {
          en: `Runs ${steps} ${steps === 1 ? 'Size' : 'Sizes'} Generous · Usually ${usualSize} → Take ${winningSizeLabel}`,
          es: `Corte Amplio (${steps}) · Usas ${usualSize} → Elige ${winningSizeLabel}`,
          zh: `版型偏大 ${steps} 码 · 平时穿 ${usualSize} → 这件选 ${winningSizeLabel} 即可`,
        });

  return {
    usualSize,
    winningSizeLabel,
    winningTier,
    tierDelta,
    badge,
  };
}
