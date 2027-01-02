import { pick } from '../data/i18n';
import { BodyBuild, Locale } from '../types/fashion';
import { cmToFeetInches } from './fitPhysics';
import {
  estimateContoursFromUsualSize,
  normalizeAnySizeTokenToTier,
  USUAL_SIZE_TIERS,
  UsualSizeTier,
} from './usualSizeRosetta';

export interface GlobalSizeRegionRow {
  tier: UsualSizeTier;
  us: string;
  uk: string;
  euFr: string;
  it: string;
  cn: string;
  jp: string;
}

export const GLOBAL_SIZE_ROSETTA_TABLE: Record<UsualSizeTier, GlobalSizeRegionRow> = {
  XS: {
    tier: 'XS',
    us: 'US 0–2',
    uk: 'UK 6',
    euFr: 'EU/FR 34',
    it: 'IT 38',
    cn: 'CN 155/80A',
    jp: 'JP 5',
  },
  S: {
    tier: 'S',
    us: 'US 4',
    uk: 'UK 8',
    euFr: 'EU/FR 36',
    it: 'IT 40',
    cn: 'CN 160/84A',
    jp: 'JP 7',
  },
  M: {
    tier: 'M',
    us: 'US 6–8',
    uk: 'UK 10',
    euFr: 'EU/FR 38',
    it: 'IT 42',
    cn: 'CN 165/88A',
    jp: 'JP 9',
  },
  L: {
    tier: 'L',
    us: 'US 10',
    uk: 'UK 14',
    euFr: 'EU/FR 40',
    it: 'IT 44–46',
    cn: 'CN 170/92A',
    jp: 'JP 11',
  },
  XL: {
    tier: 'XL',
    us: 'US 12–14',
    uk: 'UK 16–18',
    euFr: 'EU/FR 42–44',
    it: 'IT 48–50',
    cn: 'CN 175/96A',
    jp: 'JP 13–15',
  },
};

export interface GlobalSizeAndLengthPassport {
  tier: UsualSizeTier;
  heightCm: number;
  heightImperial: string;
  build: BodyBuild;
  regions: GlobalSizeRegionRow;
  regionsInlineLine: string;
  contoursCm: { bustCm: number; waistCm: number; hipCm: number };
  contoursInch: { bustIn: string; waistIn: string; hipIn: string };
  topSweetCm: [number, number];
  blazerSweetCm: [number, number];
  midiSweetCm: [number, number];
  noDragMaxiCeilingCm: number;
  shareableCheatSheet: string;
}

function toInchStr(cm: number): string {
  return (cm / 2.54).toFixed(1);
}

/**
 * Computes a deterministic, zero-typing 7-Region Size & Golden Garment Length Cheat-Sheet
 * (`$0` AI tokens, `<0.05ms`) for any shopper's `(usualSize, heightCm, build)`.
 */
export function buildGlobalSizeAndLengthPassport(
  rawTierOrToken: string | UsualSizeTier,
  rawHeightCm: number,
  build: BodyBuild = 'balanced',
  locale: Locale = 'en',
  siteOrigin = 'https://fashiontalk.app',
): GlobalSizeAndLengthPassport {
  const tier: UsualSizeTier =
    (USUAL_SIZE_TIERS as readonly string[]).includes(rawTierOrToken)
      ? (rawTierOrToken as UsualSizeTier)
      : normalizeAnySizeTokenToTier(rawTierOrToken) ?? 'S';

  const heightCm = Number.isFinite(rawHeightCm)
    ? Math.min(205, Math.max(145, Math.round(rawHeightCm)))
    : 165;
  const heightImperial = cmToFeetInches(heightCm);
  const regions = GLOBAL_SIZE_ROSETTA_TABLE[tier];
  const regionsInlineLine = `${regions.us} · ${regions.uk} · ${regions.euFr} · ${regions.it} · ${regions.cn} · ${regions.jp}`;

  const contoursCm = estimateContoursFromUsualSize(tier, build);
  const contoursInch = {
    bustIn: toInchStr(contoursCm.bustCm),
    waistIn: toInchStr(contoursCm.waistCm),
    hipIn: toInchStr(contoursCm.hipCm),
  };

  // Monotonic height-scaled golden garment length windows (`span = heightCm * 0.815`)
  const span = heightCm * 0.815;
  const topMin = Math.round(span * 0.39);
  const topMax = Math.max(topMin + 4, Math.round(span * 0.44));
  const blazerMin = Math.round(span * 0.49);
  const blazerMax = Math.max(blazerMin + 5, Math.round(span * 0.54));
  const midiMin = Math.round(span * 0.7);
  const midiMax = Math.max(midiMin + 6, Math.round(span * 0.76));
  const noDragMaxiCeilingCm = Math.max(midiMax + 10, Math.floor(span * 0.92));

  const cleanOrigin = (siteOrigin || 'https://fashiontalk.app').replace(/\/+$/, '');
  const fitToolUrl = `${cleanOrigin}/fit?cat=coat&cm=${midiMax}&h=${heightCm}&us=${tier}`;

  const shareableCheatSheet = pick(locale, {
    en: [
      `My Fashion Talk Size & Golden Length Card (${heightCm}cm / ${heightImperial} · Size ${tier})`,
      `• 7-Region Sizes: ${regionsInlineLine}`,
      `• Ref Contours: Bust ${contoursCm.bustCm}cm (${contoursInch.bustIn}") · Waist ${contoursCm.waistCm}cm (${contoursInch.waistIn}") · Hip ${contoursCm.hipCm}cm (${contoursInch.hipIn}")`,
      `• Golden Lengths: Top ${topMin}–${topMax}cm · Blazer ${blazerMin}–${blazerMax}cm · Midi Coat/Dress ${midiMin}–${midiMax}cm · No-Drag Maxi <= ${noDragMaxiCeilingCm}cm`,
      `• 3s Store Size Checker: ${fitToolUrl}`,
    ].join('\n'),
    es: [
      `Mi Tarjeta de Tallas y Largos Ideales (${heightCm}cm · Talla ${tier})`,
      `• Equivalencia Global: ${regionsInlineLine}`,
      `• Contornos Ref: Pecho ${contoursCm.bustCm}cm · Cintura ${contoursCm.waistCm}cm · Cadera ${contoursCm.hipCm}cm`,
      `• Largos Ideales: Top ${topMin}–${topMax}cm · Blazer ${blazerMin}–${blazerMax}cm · Midi ${midiMin}–${midiMax}cm · Maxi sin arrastrar <= ${noDragMaxiCeilingCm}cm`,
      `• Verificador de Tiendas: ${fitToolUrl}`,
    ].join('\n'),
    zh: [
      `我的专属跨国尺码 & 黄金衣长速查卡（身高 ${heightCm}cm · 常穿 ${tier} 码）`,
      `• 全球尺码对照：${regionsInlineLine}`,
      `• 参考净围度：胸围 ${contoursCm.bustCm}cm · 腰围 ${contoursCm.waistCm}cm · 臀围 ${contoursCm.hipCm}cm`,
      `• 不踩雷黄金衣长：短上衣 ${topMin}–${topMax}cm · 西装 ${blazerMin}–${blazerMax}cm · 风衣/中长裙 ${midiMin}–${midiMax}cm · 平底不拖地极限 <= ${noDragMaxiCeilingCm}cm`,
      `• 3 秒网购尺码实测工具：${fitToolUrl}`,
    ].join('\n'),
  });

  return {
    tier,
    heightCm,
    heightImperial,
    build,
    regions,
    regionsInlineLine,
    contoursCm,
    contoursInch,
    topSweetCm: [topMin, topMax],
    blazerSweetCm: [blazerMin, blazerMax],
    midiSweetCm: [midiMin, midiMax],
    noDragMaxiCeilingCm,
    shareableCheatSheet,
  };
}
