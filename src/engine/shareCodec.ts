import { CREATOR_CONFIG } from '../config/creator';
import { base64UrlToUtf8, utf8ToBase64Url } from './base64Url';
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
        typeof f.weightGsm === 'number' && Number.isFinite(f.weightGsm)
          ? Math.min(800, Math.max(40, Math.round(f.weightGsm)))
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
  const trimmed = (input || '').trim();
  if (!trimmed) return null;
  const pathPart = trimmed.split(/[?#]/)[0];
  if (/\.(jpg|jpeg|png|webp|svg|ico|js|css|mp4)$/i.test(pathPart)) {
    return null;
  }
  const urlMatch = pathPart.match(
    /\/(?:look|looks|piece|garment)\/([a-zA-Z0-9_-]{2,96})(?:\/dna\.json)?\/?$/i,
  );
  if (urlMatch) return urlMatch[1].toLowerCase();
  const designMatch = pathPart.match(
    /\/design\/(?!new(?:$|[/?#]))([a-zA-Z0-9_-]{2,96})\/?$/i,
  );
  if (designMatch) return designMatch[1].toLowerCase();
  return null;
}

const PLAIN_CATEGORY_DEFAULTS: Record<
  GarmentCategory,
  { silhouette: SilhouetteFit; length: GarmentLength; collar: CollarStyle; sleeves: SleeveStyle; texture: FabricTexture; gsm: number }
> = {
  trench: { silhouette: 'oversized', length: 'midi', collar: 'mandarin', sleeves: 'wide', texture: 'linen', gsm: 185 },
  coat: { silhouette: 'architectural', length: 'midi', collar: 'lapel', sleeves: 'structured', texture: 'wool', gsm: 360 },
  blazer: { silhouette: 'tailored', length: 'hip', collar: 'lapel', sleeves: 'structured', texture: 'wool', gsm: 280 },
  dress: { silhouette: 'draped', length: 'midi', collar: 'v-neck', sleeves: 'sleeveless', texture: 'silk', gsm: 140 },
  shirt: { silhouette: 'oversized', length: 'hip', collar: 'mandarin', sleeves: 'wide', texture: 'linen', gsm: 165 },
  jacket: { silhouette: 'cropped', length: 'cropped', collar: 'funnel', sleeves: 'raglan', texture: 'techwear', gsm: 175 },
  hoodie: { silhouette: 'oversized', length: 'hip', collar: 'hooded', sleeves: 'wide', texture: 'knit', gsm: 260 },
  vest: { silhouette: 'tailored', length: 'cropped', collar: 'v-neck', sleeves: 'sleeveless', texture: 'wool', gsm: 240 },
};

const PLAIN_TEXTURE_LABELS: Record<FabricTexture, { zh: string; en: string; gsm: number }> = {
  linen: { zh: '水洗比利时亚麻', en: 'Washed Belgian Linen', gsm: 185 },
  silk: { zh: '重磅桑蚕真丝', en: 'Heavy Mulberry Silk', gsm: 140 },
  wool: { zh: '双面美利奴羊毛呢', en: 'Double-Faced Merino Wool', gsm: 360 },
  organza: { zh: '透光真丝欧根纱', en: 'Translucent Silk Organza', gsm: 75 },
  leather: { zh: '植物鞣软牛皮', en: 'Supple Botanical Calfskin', gsm: 420 },
  techwear: { zh: '三层透气科技面料', en: '3-Layer Breathable Membrane Shell', gsm: 165 },
  denim: { zh: '日本赤耳原色丹宁', en: 'Japanese Selvedge Indigo Denim', gsm: 340 },
  knit: { zh: '高支植物染坑条针织', en: 'Fine-Gauge Botanical Ribbed Knit', gsm: 260 },
};

function decodePlainAiDesignUrlInput(trimmed: string): FashionDesign | null {
  const isDesignNewPath = /(?:^|https?:\/\/[^\s/]+)\/design\/new(?:$|\?)/i.test(trimmed);
  const qIndex = trimmed.indexOf('?');
  if (!isDesignNewPath && qIndex < 0) return null;
  const search = qIndex >= 0 ? trimmed.slice(qIndex) : '';
  const sp = new URLSearchParams(search);
  const flag = (sp.get('design') || '').trim().toLowerCase();
  if (!isDesignNewPath && flag !== '1' && flag !== 'new' && flag !== 'true') {
    return null;
  }
  const rawTitle = (sp.get('title') || sp.get('t') || '').trim();
  if (!rawTitle && !sp.get('cat') && !sp.get('category')) return null;

  const rawCat = (sp.get('cat') || sp.get('category') || 'trench').trim().toLowerCase() as GarmentCategory;
  const category: GarmentCategory = VALID_CATEGORIES.has(rawCat) ? rawCat : 'trench';
  const defaults = PLAIN_CATEGORY_DEFAULTS[category];

  const rawFit = (sp.get('fit') || sp.get('silhouette') || '').trim().toLowerCase() as SilhouetteFit;
  const silhouette: SilhouetteFit = VALID_SILHOUETTES.has(rawFit) ? rawFit : defaults.silhouette;

  const rawLen = (sp.get('len') || sp.get('length') || '').trim().toLowerCase();
  const mappedLen = (rawLen === 'regular' ? 'hip' : rawLen) as GarmentLength;
  const length: GarmentLength = VALID_LENGTHS.has(mappedLen) ? mappedLen : defaults.length;

  const rawCollar = (sp.get('collar') || '').trim().toLowerCase() as CollarStyle;
  const collar: CollarStyle = VALID_COLLARS.has(rawCollar) ? rawCollar : defaults.collar;

  const rawSleeves = (sp.get('sleeve') || sp.get('sleeves') || '').trim().toLowerCase();
  const mappedSleeves = (rawSleeves === 'dolman' ? 'wide' : rawSleeves) as SleeveStyle;
  const sleeves: SleeveStyle = VALID_SLEEVES.has(mappedSleeves) ? mappedSleeves : defaults.sleeves;

  const rawTex = (sp.get('fabric') || sp.get('texture') || '').trim().toLowerCase();
  const mappedTex = (rawTex === 'tech-shell' ? 'techwear' : rawTex) as FabricTexture;
  const primaryTexture: FabricTexture = VALID_TEXTURES.has(mappedTex) ? mappedTex : defaults.texture;
  const texMeta = PLAIN_TEXTURE_LABELS[primaryTexture];

  const parsedGsm = Number(sp.get('gsm') || '');
  const weightGsm =
    Number.isFinite(parsedGsm) && parsedGsm >= 40 && parsedGsm <= 800
      ? Math.round(parsedGsm)
      : texMeta.gsm;

  const hexTokens = (sp.get('hex') || '')
    .split(/[,|;\s]+/)
    .map((h) => h.trim().replace(/^#/, '').toUpperCase())
    .filter((h) => /^[0-9A-F]{6}$/.test(h));
  const fallbackHexes = ['#EAE5DC', '#1C1C1E', '#B54332'];
  const mergedHexes = Array.from(new Set([...hexTokens, ...fallbackHexes])).slice(0, 3);
  const roles: Array<'primary' | 'secondary' | 'accent'> = ['primary', 'secondary', 'accent'];

  const titleEn = (rawTitle || `${texMeta.en} ${category.charAt(0).toUpperCase() + category.slice(1)}`).slice(0, 72);
  const quote =
    (sp.get('quote') || sp.get('brief') || '').trim().slice(0, 220) ||
    `${silhouette} ${primaryTexture} ${category} with ${collar} collar (${weightGsm} gsm)`;
  const rawAuthor = (sp.get('author') || sp.get('studio') || '@ai_atelier').trim();
  const authorHandle = (rawAuthor.startsWith('@') ? rawAuthor : `@${rawAuthor}`).slice(0, 28);
  const now = new Date().toISOString().slice(0, 10);

  const dna: GarmentDNA = {
    category,
    silhouette,
    collar,
    sleeves,
    length,
    primaryTexture,
    palette: mergedHexes.map((h, i) => ({
      name: `#${h}`,
      nameEn: `#${h}`,
      hex: `#${h}`,
      role: roles[i] ?? 'accent',
    })),
    fabrics: [
      {
        name: texMeta.zh,
        nameEn: texMeta.en,
        percentage: 100,
        texture: primaryTexture,
        weightGsm,
      },
    ],
    details: ['belt'],
    styleTags: ['AI Tool Spec', texMeta.en],
    season: weightGsm >= 300 ? 'Autumn / Winter' : weightGsm <= 170 ? 'Spring / Summer' : 'Trans-Seasonal',
    occasion: 'Editorial & Everyday Wear',
    constructionNotes: [`${texMeta.en} (${weightGsm} gsm) with clean ${collar} collar construction`],
    stylingNotes: quote,
    imagePrompt: `Editorial 3:4 full-length fashion studio photograph of ${titleEn}, ${quote}, color palette ${mergedHexes.map((h) => `#${h}`).join(', ')}`,
  };

  return {
    id: `imported-url-${Date.now()}`,
    issueCode: 'FT-AI',
    title: titleEn,
    titleEn,
    voiceQuote: quote,
    authorHandle,
    backdropMood: 'paper',
    dna,
    turns: [{ id: `imp-url-${Date.now()}`, role: 'user', text: quote, timestamp: now }],
    versions: [{ version: 1, label: 'AI URL Spec', promptQuote: quote, dna, createdAt: now }],
    likes: 0,
    remixes: 0,
    createdAt: now,
    published: false,
  };
}

function decodeAgentSpecJsonInput(trimmed: string): FashionDesign | null {
  if (!trimmed.startsWith('{')) return null;
  try {
    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || !parsed.dna) return null;
    const sanitizedDna = sanitizeDecodedDna(parsed.dna);
    if (!sanitizedDna) return null;
    const now = new Date().toISOString().slice(0, 10);
    const titleEn =
      (typeof parsed.titleEn === 'string' && parsed.titleEn.trim()) ||
      (typeof parsed.title === 'string' && parsed.title.trim()) ||
      'Imported Garment DNA';
    const title =
      (typeof parsed.title === 'string' && parsed.title.trim()) || titleEn;
    const quote =
      typeof parsed.voiceQuote === 'string' && parsed.voiceQuote.trim()
        ? parsed.voiceQuote.trim()
        : titleEn;
    const cleanMood =
      typeof parsed.backdropMood === 'string' &&
      VALID_MOODS.has(parsed.backdropMood as NonNullable<FashionDesign['backdropMood']>)
        ? (parsed.backdropMood as NonNullable<FashionDesign['backdropMood']>)
        : 'paper';
    return {
      id: `imported-dna-${Date.now()}`,
      issueCode:
        typeof parsed.issueCode === 'string' && parsed.issueCode.trim()
          ? parsed.issueCode.trim().slice(0, 24)
          : 'FT-DNA',
      title,
      titleEn,
      voiceQuote: quote,
      authorHandle:
        typeof parsed.authorHandle === 'string' && parsed.authorHandle.trim()
          ? parsed.authorHandle.trim().slice(0, 32)
          : '@guest_designer',
      backdropMood: cleanMood,
      dna: sanitizedDna,
      turns: [{ id: `imp-dna-${Date.now()}`, role: 'user', text: quote, timestamp: now }],
      versions: [{ version: 1, label: 'Imported DNA v2', promptQuote: quote, dna: sanitizedDna, createdAt: now }],
      likes: 0,
      remixes: 0,
      createdAt: now,
      published: false,
    };
  } catch {
    return null;
  }
}

export function decodeDesignFromInput(input: string): FashionDesign | null {
  const trimmed = (input || '').trim();
  if (!trimmed) return null;

  const fromPlainUrl = decodePlainAiDesignUrlInput(trimmed);
  if (fromPlainUrl) return fromPlainUrl;

  const fromJson = decodeAgentSpecJsonInput(trimmed);
  if (fromJson) return fromJson;

  try {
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

export function isRecognizedDesignShareInput(input: string): boolean {
  const trimmed = (input || '').trim();
  if (!trimmed) return false;
  return Boolean(extractLookSlugFromInput(trimmed) || decodeDesignFromInput(trimmed));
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
  if (locale === 'es') {
    return `Acabo de diseñar una prenda y su ficha técnica XS–XL en segundos ✨

${design.titleEn} (${design.issueCode})
🎙️ Idea: «${design.voiceQuote}»
🧵 Tejido: ${fabric?.nameEn ?? 'Couture blend'} (${fabric?.percentage ?? 100}% · ${fabric?.weightGsm ?? 220}gsm)
🎨 Paleta: ${design.dna.palette.map((c) => c.nameEn).join(' × ')}

Pruébala en tu estatura o rediséñala gratis 👉 ${shareUrl}

#FashionTalk #ModaIndependiente #Patronaje`;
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
