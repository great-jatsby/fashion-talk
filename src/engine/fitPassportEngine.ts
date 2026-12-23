import { pick } from '../data/i18n';
import { getLocalizedTitle } from '../data/lookLocalization';
import { BodyBuild, FashionDesign, Locale, UserFitProfile } from '../types/fashion';
import { cmToFeetInches, evaluateGarmentFit } from './fitPhysics';

export type PassportAesthetic = 'eastern' | 'tailoring' | 'architectural' | 'linen';

export interface FitPassportSpec {
  heightCm: number;
  build: BodyBuild;
  aesthetic: PassportAesthetic;
  displayName?: string;
}

export interface PassportMatchedLook {
  design: FashionDesign;
  fitScore: number;
  recommendedSize: 'XS' | 'S' | 'M' | 'L' | 'XL';
  hemDeltaCm: number;
}

export interface SilhouettePassport {
  code: string;
  archetypeTitle: string;
  heightCm: number;
  heightFormatted: string;
  build: BodyBuild;
  aesthetic: PassportAesthetic;
  displayName?: string;
  croppedSweetCm: [number, number];
  midiSweetCm: [number, number];
  maxiSafeCeilingCm: number;
  idealGsmRange: [number, number];
  topMatches: PassportMatchedLook[];
  topStudioHandle: string;
  shareUrl: string;
}

export interface FriendTwinDuelResult {
  heightDiffCm: number;
  midiSweetDeltaCm: number;
  maxiCeilingDeltaCm: number;
  sharedBestLook: {
    design: FashionDesign;
    myFitScore: number;
    friendFitScore: number;
    jointScore: number;
  } | null;
  summaryLine: string;
}

const VALID_BUILDS = new Set<BodyBuild>(['petite', 'balanced', 'broad', 'curvy', 'tall']);
const VALID_AESTHETICS = new Set<PassportAesthetic>([
  'eastern',
  'tailoring',
  'architectural',
  'linen',
]);

export function sanitizeFitPassportSpec(raw: Partial<FitPassportSpec>): FitPassportSpec {
  const numericHeight = Number.isFinite(raw.heightCm) ? Math.round(Number(raw.heightCm)) : 165;
  const heightCm = Math.min(205, Math.max(145, numericHeight));
  const build: BodyBuild =
    raw.build && VALID_BUILDS.has(raw.build) ? raw.build : heightCm <= 160 ? 'petite' : 'balanced';
  const aesthetic: PassportAesthetic =
    raw.aesthetic && VALID_AESTHETICS.has(raw.aesthetic) ? raw.aesthetic : 'eastern';
  const cleanName = (raw.displayName || '')
    .trim()
    .replace(/[\r\n<>]+/g, '')
    .slice(0, 20);
  return {
    heightCm,
    build,
    aesthetic,
    displayName: cleanName || undefined,
  };
}

/**
 * Pure Hydration & Duel Resolution Invariant (Bug B22 Fix):
 * - When a visitor opens `/twin?h=158&b=petite&a=eastern` WITHOUT `n=<FriendName>` AND has NOT
 *   explicitly saved their own fit profile yet, adopt the URL spec directly so the modal badge
 *   displays `FT-158P-NE` (zero confusing "You 168cm vs 158cm" phantom self-duel!).
 * - When `n=<FriendName>` IS present (e.g. `n=Sora`) OR the visitor ALREADY has a distinct saved
 *   height profile, activate Friend Proportion Duel (`mode: 'duel'`).
 */
export function resolveTwinUrlHydration(
  incomingSpec: FitPassportSpec | null | undefined,
  savedProfile: UserFitProfile,
  hasSavedFitProfile: boolean,
): {
  mode: 'self' | 'duel';
  adoptedProfile: UserFitProfile;
  adoptedAesthetic: PassportAesthetic;
  duelFriendSpec: FitPassportSpec | null;
} {
  if (!incomingSpec) {
    return {
      mode: 'self',
      adoptedProfile: savedProfile,
      adoptedAesthetic: 'eastern',
      duelFriendSpec: null,
    };
  }
  const hasExplicitFriendName = Boolean(incomingSpec.displayName?.trim());
  const differsFromSaved =
    hasSavedFitProfile &&
    (savedProfile.heightCm !== incomingSpec.heightCm || savedProfile.build !== incomingSpec.build);

  if (hasExplicitFriendName || differsFromSaved) {
    return {
      mode: 'duel',
      adoptedProfile: savedProfile,
      adoptedAesthetic: incomingSpec.aesthetic,
      duelFriendSpec: incomingSpec,
    };
  }

  return {
    mode: 'self',
    adoptedProfile: {
      ...savedProfile,
      heightCm: incomingSpec.heightCm,
      build: incomingSpec.build,
    },
    adoptedAesthetic: incomingSpec.aesthetic,
    duelFriendSpec: null,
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

function scoreAestheticAffinity(design: FashionDesign, aesthetic: PassportAesthetic): number {
  const dna = design.dna;
  if (aesthetic === 'eastern') {
    return (
      (dna.collar === 'mandarin' || dna.collar === 'asymmetric' ? 14 : 0) +
      (dna.primaryTexture === 'silk' || dna.primaryTexture === 'organza' ? 10 : 0)
    );
  }
  if (aesthetic === 'tailoring') {
    return (
      (dna.category === 'blazer' || dna.category === 'coat' ? 14 : 0) +
      (dna.silhouette === 'tailored' || dna.primaryTexture === 'wool' ? 10 : 0)
    );
  }
  if (aesthetic === 'architectural') {
    return (
      (dna.silhouette === 'architectural' || dna.primaryTexture === 'techwear' || dna.primaryTexture === 'leather'
        ? 16
        : 0) + (dna.collar === 'funnel' ? 8 : 0)
    );
  }
  return (
    (dna.primaryTexture === 'linen' || dna.primaryTexture === 'knit' ? 16 : 0) +
    (dna.silhouette === 'draped' || dna.silhouette === 'oversized' ? 8 : 0)
  );
}

export function computeSilhouettePassport(
  rawSpec: Partial<FitPassportSpec>,
  catalogLooks: FashionDesign[],
  locale: Locale,
  origin = 'https://fashiontalk.app',
): SilhouettePassport {
  const spec = sanitizeFitPassportSpec(rawSpec);
  const shoulderSpan = spec.heightCm * 0.81;

  // Deterministic golden garment-length intervals (guaranteed min < max < maxiSafeCeilingCm)
  const croppedMin = Math.round(shoulderSpan * 0.36);
  const croppedMax = Math.max(croppedMin + 4, Math.round(shoulderSpan * 0.41));

  const midiMin = Math.round(shoulderSpan * 0.695);
  const midiMax = Math.max(midiMin + 5, Math.round(shoulderSpan * 0.745));

  const maxiSafeCeilingCm = Math.max(midiMax + 12, Math.floor(shoulderSpan * 0.92));

  const idealGsmRange: [number, number] =
    spec.build === 'petite'
      ? [120, 280]
      : spec.build === 'broad' || spec.build === 'tall'
        ? [180, 380]
        : [145, 330];

  const buildCodeMap: Record<BodyBuild, string> = {
    petite: 'P',
    balanced: 'B',
    broad: 'R',
    curvy: 'C',
    tall: 'T',
  };
  const aesCodeMap: Record<PassportAesthetic, string> = {
    eastern: 'NE',
    tailoring: 'QT',
    architectural: 'AR',
    linen: 'RL',
  };
  const code = `FT-${spec.heightCm}${buildCodeMap[spec.build]}-${aesCodeMap[spec.aesthetic]}`;

  const archetypeLabels: Record<PassportAesthetic, { en: string; es: string; zh: string }> = {
    eastern: {
      en: 'Neo-Eastern Vertical Column',
      es: 'Columna Vertical Neo-Oriental',
      zh: '新东方纵向流线廓形',
    },
    tailoring: {
      en: 'Quiet Gallery Tailoring',
      es: 'Sastrería Silenciosa de Galería',
      zh: '画廊级静奢精裁廓形',
    },
    architectural: {
      en: 'Sculptural Structure & Edge',
      es: 'Estructura Escultural Vanguardista',
      zh: '先锋建筑折纸廓形',
    },
    linen: {
      en: 'Organic Resort Drape',
      es: 'Caída Natural de Lino y Punto',
      zh: '松弛自然肌理垂坠廓形',
    },
  };

  const profile: UserFitProfile = {
    heightCm: spec.heightCm,
    build: spec.build,
    fitPref: spec.aesthetic === 'tailoring' ? 'tailored' : 'relaxed',
    unit: 'cm',
  };

  const scored = catalogLooks
    .map((design) => {
      const fit = evaluateGarmentFit(design, profile, locale);
      const affinity = scoreAestheticAffinity(design, spec.aesthetic);
      return {
        design,
        fitScore: fit.confidenceScore,
        recommendedSize: fit.recommendedSize,
        hemDeltaCm: fit.hemDeltaCm,
        rankScore: fit.confidenceScore + affinity,
      };
    })
    .sort((a, b) => b.rankScore - a.rankScore || b.fitScore - a.fitScore);

  const topMatches: PassportMatchedLook[] = scored.slice(0, 3).map((s) => ({
    design: s.design,
    fitScore: s.fitScore,
    recommendedSize: s.recommendedSize,
    hemDeltaCm: s.hemDeltaCm,
  }));

  const topStudioHandle = (topMatches[0]?.design.authorHandle || '@lin_atelier').replace(/^@+/, '');

  return {
    code,
    archetypeTitle: pick(locale, archetypeLabels[spec.aesthetic]),
    heightCm: spec.heightCm,
    heightFormatted: `${spec.heightCm} cm (${cmToFeetInches(spec.heightCm)})`,
    build: spec.build,
    aesthetic: spec.aesthetic,
    displayName: spec.displayName,
    croppedSweetCm: [croppedMin, croppedMax],
    midiSweetCm: [midiMin, midiMax],
    maxiSafeCeilingCm,
    idealGsmRange,
    topMatches,
    topStudioHandle,
    shareUrl: buildFitPassportShareUrl(spec, origin),
  };
}

export function computeFriendTwinDuel(
  mySpec: Partial<FitPassportSpec>,
  friendSpec: Partial<FitPassportSpec>,
  catalogLooks: FashionDesign[],
  locale: Locale,
): FriendTwinDuelResult {
  const me = computeSilhouettePassport(mySpec, catalogLooks, locale);
  const friend = computeSilhouettePassport(friendSpec, catalogLooks, locale);

  const heightDiffCm = me.heightCm - friend.heightCm;
  const midiSweetDeltaCm = me.midiSweetCm[0] - friend.midiSweetCm[0];
  const maxiCeilingDeltaCm = me.maxiSafeCeilingCm - friend.maxiSafeCeilingCm;

  const myProfile: UserFitProfile = {
    heightCm: me.heightCm,
    build: me.build,
    fitPref: 'relaxed',
    unit: 'cm',
  };
  const friendProfile: UserFitProfile = {
    heightCm: friend.heightCm,
    build: friend.build,
    fitPref: 'relaxed',
    unit: 'cm',
  };

  let sharedBestLook: FriendTwinDuelResult['sharedBestLook'] = null;
  for (const design of catalogLooks) {
    const f1 = evaluateGarmentFit(design, myProfile, locale).confidenceScore;
    const f2 = evaluateGarmentFit(design, friendProfile, locale).confidenceScore;
    const jointScore = Math.round(Math.min(f1, f2) * 0.65 + ((f1 + f2) / 2) * 0.35);
    if (!sharedBestLook || jointScore > sharedBestLook.jointScore) {
      sharedBestLook = {
        design,
        myFitScore: f1,
        friendFitScore: f2,
        jointScore,
      };
    }
  }

  const friendLabel = friend.displayName || `${friend.heightCm}cm`;
  const absDelta = Math.abs(maxiCeilingDeltaCm);
  const summaryLine =
    absDelta <= 3
      ? pick(locale, {
          en: `Proportion Twins! You and ${friendLabel} share nearly identical coat & dress hem drops (±${absDelta} cm).`,
          es: `¡Gemelos de proporción! Tú y ${friendLabel} comparten caída de prendas (±${absDelta} cm).`,
          zh: `黄金比例同频！你与 ${friendLabel} 的大衣/长裙安全衣长几乎一致（仅差 ±${absDelta} cm），可直接互穿衣橱。`,
        })
      : pick(locale, {
          en: `Your safe maxi hem ceiling differs by ${absDelta} cm vs ${friendLabel} (${me.maxiSafeCeilingCm} cm vs ${friend.maxiSafeCeilingCm} cm).`,
          es: `Tu largo máximo seguro difiere ${absDelta} cm frente a ${friendLabel} (${me.maxiSafeCeilingCm} vs ${friend.maxiSafeCeilingCm} cm).`,
          zh: `你与 ${friendLabel} 的不拖地安全衣长上限相差 ${absDelta} cm（你 ≤${me.maxiSafeCeilingCm} cm vs 对方 ≤${friend.maxiSafeCeilingCm} cm）。`,
        });

  return {
    heightDiffCm,
    midiSweetDeltaCm,
    maxiCeilingDeltaCm,
    sharedBestLook,
    summaryLine,
  };
}

export async function renderFitPassportPng(
  passport: SilhouettePassport,
  locale: Locale,
): Promise<string> {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Warm museum stone card
  ctx.fillStyle = '#F2F1ED';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#FAF9F7';
  ctx.beginPath();
  ctx.roundRect(48, 48, W - 96, H - 96, 36);
  ctx.fill();
  ctx.strokeStyle = 'rgba(24,24,26,0.1)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Top header stamp
  ctx.fillStyle = '#A64636';
  ctx.font = '600 22px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`FASHION TALK · SILHOUETTE PASSPORT · ${passport.code}`, 104, 132);

  // Archetype headline
  ctx.fillStyle = '#18181A';
  ctx.font = '600 62px Georgia, "Noto Serif SC", serif';
  const headline = passport.displayName
    ? `${passport.displayName} · ${passport.heightCm} cm`
    : passport.heightFormatted;
  ctx.fillText(headline, 104, 224);

  ctx.fillStyle = '#55534E';
  ctx.font = '500 34px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillText(passport.archetypeTitle, 104, 282);

  // 3 Golden Number Cards
  const boxes = [
    {
      label: pick(locale, { en: 'CROPPED JACKET', es: 'CHAQUETA CORTA', zh: '短夹克黄金衣长' }),
      val: `${passport.croppedSweetCm[0]}–${passport.croppedSweetCm[1]} cm`,
      accent: '#18181A',
    },
    {
      label: pick(locale, { en: 'GOLDEN MIDI COAT', es: 'ABRIGO MIDI IDEAL', zh: '中长风衣显高甜区' }),
      val: `${passport.midiSweetCm[0]}–${passport.midiSweetCm[1]} cm`,
      accent: '#2D5944',
    },
    {
      label: pick(locale, { en: 'NO-DRAG MAXI CEILING', es: 'LÍMITE MAXI SEGURO', zh: '不拖地极限安全上限' }),
      val: `≤ ${passport.maxiSafeCeilingCm} cm`,
      accent: '#A64636',
    },
  ];

  boxes.forEach((b, idx) => {
    const y = 348 + idx * 176;
    ctx.fillStyle = '#EFECE5';
    ctx.beginPath();
    ctx.roundRect(104, y, W - 208, 148, 24);
    ctx.fill();

    ctx.fillStyle = '#6E6960';
    ctx.font = '600 21px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(b.label, 144, y + 54);

    ctx.fillStyle = b.accent;
    ctx.font = '700 48px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(b.val, 144, y + 114);
  });

  // Top matched pieces
  ctx.fillStyle = '#6E6960';
  ctx.font = '600 21px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(
    pick(locale, {
      en: `IDEAL FABRIC WEIGHT: ${passport.idealGsmRange[0]}–${passport.idealGsmRange[1]} GSM · TOP MATCHES`,
      es: `GRAMAJE IDEAL: ${passport.idealGsmRange[0]}–${passport.idealGsmRange[1]} GSM · TOP MATCHES`,
      zh: `推荐不压身克重：${passport.idealGsmRange[0]}–${passport.idealGsmRange[1]} GSM · 高匹配版型`,
    }),
    104,
    936,
  );

  passport.topMatches.slice(0, 2).forEach((m, idx) => {
    const y = 972 + idx * 82;
    const title = getLocalizedTitle(m.design, locale).slice(0, 32);
    ctx.fillStyle = '#18181A';
    ctx.font = '500 30px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText(`• ${title}  (${m.recommendedSize} · ${m.fitScore}% Fit)`, 104, y + 36);
  });

  // Footer CTA pill
  ctx.fillStyle = '#18181A';
  ctx.beginPath();
  ctx.roundRect(104, 1172, W - 208, 86, 43);
  ctx.fill();

  ctx.fillStyle = '#FAF9F7';
  ctx.font = '600 25px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('Test & compare your height → fashiontalk.app/twin', 148, 1224);

  return canvas.toDataURL('image/png');
}
