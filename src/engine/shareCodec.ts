import { CREATOR_CONFIG } from '../config/creator';
import {
  CollarStyle,
  CraftDetail,
  FabricTexture,
  FashionDesign,
  GarmentCategory,
  GarmentDNA,
  GarmentLength,
  Locale,
  SilhouetteFit,
  SleeveStyle,
} from '../types/fashion';

const VALID_CATEGORIES = new Set<GarmentCategory>([
  'trench',
  'coat',
  'jacket',
  'dress',
  'shirt',
  'blazer',
  'vest',
  'hoodie',
]);
const VALID_SILHOUETTES = new Set<SilhouetteFit>([
  'oversized',
  'tailored',
  'architectural',
  'draped',
  'cropped',
]);
const VALID_LENGTHS = new Set<GarmentLength>(['cropped', 'hip', 'midi', 'maxi']);
const VALID_COLLARS = new Set<CollarStyle>([
  'mandarin',
  'lapel',
  'hooded',
  'crew',
  'asymmetric',
  'v-neck',
  'funnel',
]);
const VALID_SLEEVES = new Set<SleeveStyle>([
  'wide',
  'structured',
  'raglan',
  'bell',
  'fitted',
  'sleeveless',
]);
const VALID_TEXTURES = new Set<FabricTexture>([
  'silk',
  'denim',
  'techwear',
  'wool',
  'organza',
  'leather',
  'linen',
  'knit',
]);
const VALID_DETAILS = new Set<CraftDetail>([
  'frog-buttons',
  'zipper',
  'belt',
  'pleats',
  'cargo-pockets',
  'asymmetric-hem',
  'layered-panel',
  'embroidery',
  'cutout',
  'raw-edge',
]);
const VALID_MOODS = new Set<NonNullable<FashionDesign['backdropMood']>>([
  'paper',
  'concrete',
  'midnight',
]);

function sanitizeDecodedDna(raw: unknown): GarmentDNA | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Partial<GarmentDNA>;

  const category: GarmentCategory =
    d.category && VALID_CATEGORIES.has(d.category) ? d.category : 'coat';
  const silhouette: SilhouetteFit =
    d.silhouette && VALID_SILHOUETTES.has(d.silhouette) ? d.silhouette : 'tailored';
  const length: GarmentLength = d.length && VALID_LENGTHS.has(d.length) ? d.length : 'midi';
  const collar: CollarStyle = d.collar && VALID_COLLARS.has(d.collar) ? d.collar : 'lapel';
  const sleeves: SleeveStyle = d.sleeves && VALID_SLEEVES.has(d.sleeves) ? d.sleeves : 'structured';
  const primaryTexture: FabricTexture =
    d.primaryTexture && VALID_TEXTURES.has(d.primaryTexture) ? d.primaryTexture : 'wool';

  const rawPalette = Array.isArray(d.palette) ? d.palette : [];
  const palette = rawPalette
    .filter(
      (sw) =>
        sw &&
        typeof sw === 'object' &&
        typeof sw.hex === 'string' &&
        /^#[0-9A-Fa-f]{6}$/.test(sw.hex),
    )
    .slice(0, 8)
    .map((sw, idx) => ({
      name: typeof sw.name === 'string' ? sw.name.slice(0, 64) : '暖石色',
      nameEn: typeof sw.nameEn === 'string' ? sw.nameEn.slice(0, 64) : 'Atelier Stone',
      hex: sw.hex,
      role:
        sw.role === 'primary' || sw.role === 'secondary' || sw.role === 'accent'
          ? sw.role
          : idx === 0
            ? ('primary' as const)
            : idx === 1
              ? ('secondary' as const)
              : ('accent' as const),
    }));

  if (palette.length === 0) {
    palette.push({
      name: '燕麦石色',
      nameEn: 'Atelier Stone',
      hex: '#D8CEBE',
      role: 'primary',
    });
  }

  const rawFabrics = Array.isArray(d.fabrics) ? d.fabrics : [];
  const validFabrics = rawFabrics
    .filter((f) => f && typeof f === 'object')
    .slice(0, 6)
    .map((f) => ({
      name: typeof f.name === 'string' ? f.name.slice(0, 64) : '精纺羊毛',
      nameEn: typeof f.nameEn === 'string' ? f.nameEn.slice(0, 64) : 'Tailored Wool',
      percentage:
        typeof f.percentage === 'number' && Number.isFinite(f.percentage) && f.percentage > 0
          ? Math.min(100, Math.max(1, Math.round(f.percentage)))
          : 100,
      weightGsm:
        typeof f.weightGsm === 'number' && Number.isFinite(f.weightGsm) && f.weightGsm >= 30
          ? Math.min(900, Math.round(f.weightGsm))
          : 240,
      texture: f.texture && VALID_TEXTURES.has(f.texture) ? f.texture : primaryTexture,
    }));

  if (validFabrics.length === 0) {
    validFabrics.push({
      name: '精纺羊毛',
      nameEn: 'Tailored Wool',
      percentage: 100,
      weightGsm: 240,
      texture: primaryTexture,
    });
  } else {
    const sum = validFabrics.reduce((acc, f) => acc + f.percentage, 0);
    if (sum !== 100 && sum > 0) {
      const scaled = validFabrics.map((f) => Math.max(1, Math.round((f.percentage / sum) * 100)));
      const scaledSum = scaled.reduce((a, b) => a + b, 0);
      let maxIdx = 0;
      for (let i = 1; i < scaled.length; i++) {
        if (scaled[i] > scaled[maxIdx]) maxIdx = i;
      }
      scaled[maxIdx] = Math.max(1, scaled[maxIdx] + (100 - scaledSum));
      validFabrics.forEach((f, idx) => {
        f.percentage = scaled[idx];
      });
    }
  }

  const details = Array.isArray(d.details)
    ? d.details
        .filter((item): item is CraftDetail => VALID_DETAILS.has(item as CraftDetail))
        .slice(0, 12)
    : [];

  const styleTags = Array.isArray(d.styleTags)
    ? d.styleTags
        .filter((t): t is string => typeof t === 'string')
        .slice(0, 16)
        .map((t) => t.slice(0, 80))
    : ['Quiet Tailoring'];

  const constructionNotes = Array.isArray(d.constructionNotes)
    ? d.constructionNotes
        .filter((n): n is string => typeof n === 'string')
        .slice(0, 16)
        .map((n) => n.slice(0, 240))
    : ['Clean architectural seam construction'];

  return {
    category,
    silhouette,
    length,
    collar,
    sleeves,
    primaryTexture,
    details,
    palette,
    fabrics: validFabrics,
    season: typeof d.season === 'string' ? d.season.slice(0, 80) : 'All-Season',
    occasion: typeof d.occasion === 'string' ? d.occasion.slice(0, 120) : 'Studio & Gallery',
    styleTags,
    constructionNotes,
    stylingNotes: typeof d.stylingNotes === 'string' ? d.stylingNotes.slice(0, 400) : '',
    imagePrompt:
      typeof d.imagePrompt === 'string'
        ? d.imagePrompt.slice(0, 800)
        : `Editorial 3:4 full-length lookbook photograph of a ${primaryTexture} ${category}`,
  };
}

/**
 * Dual-mode Share Codec:
 * 1. Published Convex looks -> clean permalink: https://fashiontalk.app/look/<slug>
 * 2. Local draft looks -> zero-backend URL Hash: #look=<base64url>
 */
interface CompactSharePayload {
  v: 1;
  t: string;
  te: string;
  q: string;
  a: string;
  ic: string;
  bm?: FashionDesign['backdropMood'];
  rf?: { id: string; slug?: string; title: string; authorHandle: string };
  dna: FashionDesign['dna'];
}

function utf8ToBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToUtf8(b64: string): string {
  const normalized = b64.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  const binary = atob(normalized + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeDesignToShareHash(design: FashionDesign): string {
  const payload: CompactSharePayload = {
    v: 1,
    t: design.title,
    te: design.titleEn,
    q: design.voiceQuote,
    a: design.authorHandle,
    ic: design.issueCode,
    bm: design.backdropMood,
    rf: design.remixedFrom,
    dna: design.dna,
  };
  return `#look=${utf8ToBase64Url(JSON.stringify(payload))}`;
}

export function buildShareUrl(design: FashionDesign): string {
  const origin =
    typeof window !== 'undefined' && window.location.origin.startsWith('http')
      ? window.location.origin
      : CREATOR_CONFIG.canonicalOrigin;

  if (design.slug && design.isCloudSynced) {
    return `${origin}/look/${encodeURIComponent(design.slug)}`;
  }

  const basePath = typeof window !== 'undefined' ? window.location.pathname : '/';
  return `${origin}${basePath}${encodeDesignToShareHash(design)}`;
}

export function extractLookSlugFromInput(input: string): string | null {
  const trimmed = input.trim();
  const urlMatch = trimmed.match(/\/look\/([a-zA-Z0-9_-]+)/);
  if (urlMatch) return urlMatch[1];
  return null;
}

export function decodeDesignFromInput(input: string): FashionDesign | null {
  try {
    const trimmed = input.trim();
    const match = trimmed.match(/#?look=([A-Za-z0-9_-]+)/);
    const token = match ? match[1] : trimmed;
    const raw = base64UrlToUtf8(token);
    const parsed = JSON.parse(raw) as CompactSharePayload;
    if (!parsed || parsed.v !== 1 || !parsed.dna || typeof parsed.t !== 'string') return null;
    const sanitizedDna = sanitizeDecodedDna(parsed.dna);
    if (!sanitizedDna) return null;

    const now = new Date().toISOString().slice(0, 10);
    const resolvedTitle = parsed.t || parsed.te || 'Untitled Piece';
    const cleanMood =
      parsed.bm && VALID_MOODS.has(parsed.bm) ? parsed.bm : 'paper';
    return {
      id: `imported-${Date.now()}`,
      issueCode: typeof parsed.ic === 'string' && parsed.ic.trim() ? parsed.ic.trim().slice(0, 24) : 'FT-SHARED',
      title: parsed.t,
      titleEn: typeof parsed.te === 'string' && parsed.te ? parsed.te : resolvedTitle,
      voiceQuote: typeof parsed.q === 'string' ? parsed.q : '',
      authorHandle: typeof parsed.a === 'string' && parsed.a.trim() ? parsed.a.trim().slice(0, 32) : '@guest_designer',
      backdropMood: cleanMood,
      remixedFrom:
        parsed.rf && typeof parsed.rf === 'object' && typeof parsed.rf.id === 'string'
          ? {
              id: parsed.rf.id,
              slug: typeof parsed.rf.slug === 'string' ? parsed.rf.slug : undefined,
              title: typeof parsed.rf.title === 'string' ? parsed.rf.title : resolvedTitle,
              authorHandle:
                typeof parsed.rf.authorHandle === 'string' ? parsed.rf.authorHandle : '@atelier',
            }
          : undefined,
      dna: sanitizedDna,
      turns: [
        {
          id: `imp-u-${Date.now()}`,
          role: 'user',
          text: (typeof parsed.q === 'string' && parsed.q) || parsed.t,
          timestamp: now,
        },
      ],
      versions: [
        {
          version: 1,
          label: 'Imported Look',
          promptQuote: (typeof parsed.q === 'string' && parsed.q) || parsed.t,
          dna: sanitizedDna,
          createdAt: now,
        },
      ],
      likes: 1,
      remixes: 0,
      createdAt: now,
      published: false,
    };
  } catch {
    return null;
  }
}

export function buildSocialCaption(design: FashionDesign, locale: Locale): string {
  const shareUrl = buildShareUrl(design);
  const fabric = design.dna.fabrics[0];
  if (locale === 'zh') {
    return `刚才用嘴随口讲了一件衣服，居然真的生成了高定版型和工艺单 ✨

【${design.title}】(${design.issueCode})
🎙️ 我的原声灵感：“${design.voiceQuote}”
🧵 核心面料：${fabric?.name ?? '定制面料'}（${fabric?.percentage ?? 100}% · ${fabric?.weightGsm ?? 220}gsm）
🎨 配色方案：${design.dna.palette.map((c) => c.name).join(' × ')}

这个公益小网站不用花钱也不用画画，张嘴就能创作还能接力改款 👉 ${shareUrl}

#FashionTalk #声织工坊 #用嘴设计衣服 #AI时尚设计 #独立开发`;
  }
  return `Just spoke a garment idea out loud and turned it into a couture silhouette + tech pack ✨

${design.titleEn} (${design.issueCode})
🎙️ Spoken brief: “${design.voiceQuote}”
🧵 Primary material: ${fabric?.nameEn ?? 'Couture blend'} (${fabric?.percentage ?? 100}%)
🎨 Palette: ${design.dna.palette.map((c) => c.nameEn).join(' × ')}

Free public-good voice fashion atelier — remix my piece by voice 👉 ${shareUrl}

#FashionTalk #VoiceDesign #FashionAtelier #WebCoding`;
}

export function buildTechPackMarkdown(design: FashionDesign): string {
  const { dna } = design;
  const colors = dna.palette
    .map((c) => `- **${c.name} / ${c.nameEn}**: \`${c.hex}\` (${c.role})`)
    .join('\n');
  const fabrics = dna.fabrics
    .map((f) => `- **${f.name} / ${f.nameEn}**: ${f.percentage}% (${f.weightGsm} gsm, ${f.texture})`)
    .join('\n');
  const notes = dna.constructionNotes.map((n, i) => `${i + 1}. ${n}`).join('\n');

  return `# ${design.title} (${design.titleEn})
> **Issue**: ${design.issueCode} · **Designer**: ${design.authorHandle}  
> **Spoken Brief**: “${design.voiceQuote}”

## 1. Core Silhouette DNA
- **Category**: ${dna.category}
- **Silhouette Fit**: ${dna.silhouette}
- **Length**: ${dna.length}
- **Collar**: ${dna.collar}
- **Sleeves**: ${dna.sleeves}
- **Season / Occasion**: ${dna.season} · ${dna.occasion}
- **Style Tags**: ${dna.styleTags.join(', ')}

## 2. Colorway Palette
${colors}

## 3. Bill of Materials (Fabrics)
${fabrics}

## 4. Construction & Craftsmanship Notes
${notes}

## 5. Styling Direction
${dna.stylingNotes}

## 6. AI Editorial Render Prompt (Midjourney / Flux / Gemini / 即梦)
\`\`\`text
${dna.imagePrompt}
\`\`\`

---
*Crafted with Fashion Talk (声织) · ${CREATOR_CONFIG.canonicalOrigin}*
`;
}

export function buildAgentSpecJson(design: FashionDesign): string {
  return JSON.stringify(
    {
      schema: 'fashion-talk/garment-dna/v2',
      protocol: 'fashion-talk/v1',
      license: 'CC-BY-4.0',
      slug: design.slug ?? null,
      issueCode: design.issueCode,
      title: design.title,
      titleEn: design.titleEn,
      authorHandle: design.authorHandle,
      voiceQuote: design.voiceQuote,
      backdropMood: design.backdropMood ?? 'paper',
      remixedFrom: design.remixedFrom ?? null,
      dna: design.dna,
    },
    null,
    2,
  );
}
