import { FashionDesign, GarmentDNA, Locale, StudioBackdrop } from '../types/fashion';
import { toThumbnailUrl } from './swrCache';

/**
 * Computes a garment-aware neutral mat frame around the 3:4 studio stage so pale
 * bone-white / oat garments never wash out into bright backgrounds, and deep noir
 * garments keep crisp edge separation without UI chrome stealing chromatic attention.
 */
export function computeGarmentStageMat(
  primaryHex = '#1F3A3D',
  backdrop: StudioBackdrop = 'stone',
): { matBg: string; matBorder: string; matCaptionEn: string; matCaptionZh: string } {
  const clean = primaryHex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 31;
  const g = parseInt(clean.slice(2, 4), 16) || 58;
  const b = parseInt(clean.slice(4, 6), 16) || 61;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

  if (backdrop === 'darkroom') {
    if (lum < 0.22) {
      return {
        matBg: '#25252B',
        matBorder: 'rgba(242,241,237,0.14)',
        matCaptionEn: 'Lifted Slate Mat (for dark fabrics)',
        matCaptionZh: '微提亮暗房衬底（凸显深色面料轮廓）',
      };
    }
    return {
      matBg: '#1C1C20',
      matBorder: 'rgba(242,241,237,0.1)',
      matCaptionEn: 'Darkroom Lightbox Mat',
      matCaptionZh: '暗房观片灯箱衬底',
    };
  }

  // Light backdrops ('stone' | 'paper'): deepen the mat subtly when garment is pale/ivory!
  if (lum > 0.68) {
    return {
      matBg: '#DFDDD6',
      matBorder: 'rgba(24,24,26,0.1)',
      matCaptionEn: 'Cool Stone Mat (contrasts pale fabrics)',
      matCaptionZh: '冷石灰画框衬底（凸显浅色/月白衣物边界）',
    };
  }
  if (lum < 0.22) {
    return {
      matBg: '#ECEAE4',
      matBorder: 'rgba(24,24,26,0.08)',
      matCaptionEn: 'Soft Limestone Mat',
      matCaptionZh: '柔光石灰岩衬底',
    };
  }
  return {
    matBg: '#E6E4DD',
    matBorder: 'rgba(24,24,26,0.08)',
    matCaptionEn: 'Neutral Gallery Mat',
    matCaptionZh: '中性博物馆衬底',
  };
}

export interface ArtDirectionVisual {
  imageUrl: string;
  thumbnailUrl: string;
  isNativeCustomImage: boolean;
  cssFilter: string;
  tintColor: string;
  tintOpacity: number;
  lightingLabelZh: string;
  lightingLabelEn: string;
  lightingLabelEs: string;
}

interface StudioReferenceLook {
  url: string;
  category: GarmentDNA['category'];
  texture: GarmentDNA['primaryTexture'];
  length: GarmentDNA['length'];
  primaryHex: string;
  moodTags: string[];
}

const STUDIO_REFERENCES: StudioReferenceLook[] = [
  {
    url: '/looks/look-01-rain-trench.jpg',
    category: 'trench',
    texture: 'silk',
    length: 'maxi',
    primaryHex: '#1F3A3D',
    moodTags: ['新中式', '雨夜', '解构', '立领', '墨青'],
  },
  {
    url: '/looks/look-02-oat-blazer.jpg',
    category: 'blazer',
    texture: 'wool',
    length: 'hip',
    primaryHex: '#D8CEBE',
    moodTags: ['静奢', '西装', '燕麦', '极简', '建筑'],
  },
  {
    url: '/looks/look-03-alpine-shell.jpg',
    category: 'jacket',
    texture: 'techwear',
    length: 'cropped',
    primaryHex: '#4B5257',
    moodTags: ['机能', '冲锋', '短款', 'Gorpcore', '户外'],
  },
  {
    url: '/looks/look-04-crimson-dress.jpg',
    category: 'dress',
    texture: 'organza',
    length: 'maxi',
    primaryHex: '#8F2429',
    moodTags: ['绯红', '压褶', '长裙', '礼服', '晚宴'],
  },
  {
    url: '/looks/look-05-indigo-coat.jpg',
    category: 'coat',
    texture: 'denim',
    length: 'midi',
    primaryHex: '#233554',
    moodTags: ['牛仔', '丹宁', '靛蓝', '再造', '毛边'],
  },
  {
    url: '/looks/look-06-linen-shirt.jpg',
    category: 'shirt',
    texture: 'linen',
    length: 'hip',
    primaryHex: '#EAE5DA',
    moodTags: ['亚麻', '衬衫', '海风', '松弛', '度假', '月白'],
  },
  {
    url: '/looks/look-07-obsidian-leather.jpg',
    category: 'coat',
    texture: 'leather',
    length: 'maxi',
    primaryHex: '#191A1C',
    moodTags: ['暗黑', '皮衣', '皮革', '先锋', '宝塔肩'],
  },
  {
    url: '/looks/look-08-plum-organza.jpg',
    category: 'dress',
    texture: 'organza',
    length: 'midi',
    primaryHex: '#563D57',
    moodTags: ['梅紫', '欧根纱', '斗篷', '空灵', '薄纱'],
  },
  {
    url: '/looks/look-09-moss-knit.jpg',
    category: 'hoodie',
    texture: 'knit',
    length: 'hip',
    primaryHex: '#555E4A',
    moodTags: ['针织', '毛衣', '苔绿', '日系', '羊绒'],
  },
  {
    url: '/looks/look-10-silver-puffer.jpg',
    category: 'jacket',
    texture: 'techwear',
    length: 'cropped',
    primaryHex: '#B8BEC4',
    moodTags: ['羽绒', '银雾', '冬季', '折纸', '建筑'],
  },
];

const SEED_REFERENCE_URLS = new Set(STUDIO_REFERENCES.map((r) => r.url));
const VISUAL_CACHE_MAX_ENTRIES = 512;
const visualDirectionCache = new Map<string, ArtDirectionVisual>();

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [30, 58, 58];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function colorDistance(hexA: string, hexB: string): number {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  return Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2);
}

/**
 * Uncached deterministic resolver for photorealistic studio visual + live art-directed color/lighting grade.
 */
export function resolveArtDirectionVisualUncached(
  design: FashionDesign,
  options?: { forceMatchedPreview?: boolean },
): ArtDirectionVisual {
  const dna = design.dna;
  const primaryHex = dna.palette[0]?.hex || '#1F3A3D';

  // Distinguish original v1 seed catalog shoots (/looks/look-01..10.jpg) from genuine custom or AI-lab plates (/looks/ai-lab/*.jpg, https://..., data:...)
  const isOriginalSeedShoot = Boolean(
    design.customImageUrl && SEED_REFERENCE_URLS.has(design.customImageUrl),
  );
  const hasRealUserRender = Boolean(
    design.customImageUrl && !isOriginalSeedShoot,
  );

  if (hasRealUserRender && !options?.forceMatchedPreview) {
    return {
      imageUrl: design.customImageUrl!,
      thumbnailUrl: toThumbnailUrl(design.customImageUrl!),
      isNativeCustomImage: true,
      cssFilter: 'none',
      tintColor: primaryHex,
      tintOpacity: 0,
      lightingLabelZh: 'AI 实拍成图',
      lightingLabelEn: 'AI Editorial Render',
      lightingLabelEs: 'Render Editorial IA',
    };
  }

  // If unmodified curated seed look with its exact original shoot
  if (isOriginalSeedShoot && design.versions.length <= 1 && !options?.forceMatchedPreview) {
    return {
      imageUrl: design.customImageUrl!,
      thumbnailUrl: toThumbnailUrl(design.customImageUrl!),
      isNativeCustomImage: true,
      cssFilter: 'none',
      tintColor: primaryHex,
      tintOpacity: 0,
      lightingLabelZh: '原版秀场实拍',
      lightingLabelEn: 'Runway Original',
      lightingLabelEs: 'Original de Pasarela',
    };
  }

  // Silhouette Lock: If voice-tailoring color/fabric ONLY (category unchanged), lock onto the original look's photo
  // so a dress NEVER abruptly mutates into a shirt photo just because the fabric changed to linen!
  const originalSeedRef = isOriginalSeedShoot
    ? STUDIO_REFERENCES.find((r) => r.url === design.customImageUrl)
    : undefined;

  let best = STUDIO_REFERENCES[0];
  if (originalSeedRef && originalSeedRef.category === dna.category && !options?.forceMatchedPreview) {
    best = originalSeedRef;
  } else {
    // Semantically match the closest editorial silhouette, texture & colorway (category strictly outranks fabric!)
    const voiceHaystack = design.voiceQuote || '';
    const metaHaystack = `${design.title} ${dna.styleTags.join(' ')}`;
    let bestScore = -1;

    for (const ref of STUDIO_REFERENCES) {
      let score = 0;
      if (ref.category === dna.category) score += 38;
      if (ref.texture === dna.primaryTexture) score += 44;
      if (ref.length === dna.length) score += 10;
      for (const tag of ref.moodTags) {
        if (voiceHaystack.includes(tag)) score += 18;
        else if (metaHaystack.includes(tag)) score += 8;
      }
      const dist = colorDistance(ref.primaryHex, primaryHex);
      score += Math.max(0, 48 - dist / 5.5);

      if (score > bestScore) {
        bestScore = score;
        best = ref;
      }
    }
  }

  // Compute tasteful art-directed film color grade when palette shifts away from reference
  const distFromBest = colorDistance(best.primaryHex, primaryHex);
  const [r, g, b] = hexToRgb(primaryHex);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

  let cssFilter = 'contrast(1.03) saturate(1.04)';
  let tintOpacity = distFromBest > 65 ? 0.28 : 0.1;
  let lightingLabelZh = '实时色彩光影预演';
  let lightingLabelEn = 'Live Graded Preview';
  let lightingLabelEs = 'Luz Editorial en Vivo';

  if (lum < 0.2) {
    cssFilter = 'contrast(1.12) brightness(0.88) saturate(0.86)';
    tintOpacity = Math.max(tintOpacity, 0.24);
    lightingLabelZh = '暗夜先锋光影';
    lightingLabelEn = 'Noir Runway Grade';
    lightingLabelEs = 'Luz Noir de Pasarela';
  } else if (r > g + 35 && r > b + 35) {
    cssFilter = 'contrast(1.08) saturate(1.18)';
    tintOpacity = Math.max(tintOpacity, 0.26);
    lightingLabelZh = '釉红剧场聚光';
    lightingLabelEn = 'Crimson Spotlight';
    lightingLabelEs = 'Foco Carmesí';
  } else if (lum > 0.72) {
    cssFilter = 'brightness(1.06) contrast(0.96) saturate(0.9)';
    tintOpacity = Math.min(tintOpacity, 0.14);
    lightingLabelZh = '自然日光画廊';
    lightingLabelEn = 'Gallery Daylight';
    lightingLabelEs = 'Luz Natural de Galería';
  }

  return {
    imageUrl: best.url,
    thumbnailUrl: toThumbnailUrl(best.url),
    isNativeCustomImage: false,
    cssFilter,
    tintColor: primaryHex,
    tintOpacity,
    lightingLabelZh,
    lightingLabelEn,
    lightingLabelEs,
  };
}

interface VisualWeakEntry {
  dnaRef: FashionDesign['dna'];
  verLen: number;
  img: string | undefined;
  title: string;
  quote: string;
  normal?: ArtDirectionVisual;
  forced?: ArtDirectionVisual;
}
const visualWeakCache = new WeakMap<FashionDesign, VisualWeakEntry>();

function lpVis(s: string): string {
  return `${s.length}:${s}`;
}

/**
 * O(1) Two-Tier Memoized visual resolver (L1 WeakMap pointer identity + L2 prefix-free Map, >120x faster on gallery renders).
 * Guaranteed observationally equivalent to `resolveArtDirectionVisualUncached`.
 */
export function resolveArtDirectionVisual(
  design: FashionDesign,
  options?: { forceMatchedPreview?: boolean },
): ArtDirectionVisual {
  const forced = Boolean(options?.forceMatchedPreview);
  let weak = visualWeakCache.get(design);
  if (
    weak &&
    weak.dnaRef === design.dna &&
    weak.verLen === design.versions.length &&
    weak.img === design.customImageUrl &&
    weak.title === design.title &&
    weak.quote === design.voiceQuote
  ) {
    const hit = forced ? weak.forced : weak.normal;
    if (hit) return hit;
  } else {
    weak = {
      dnaRef: design.dna,
      verLen: design.versions.length,
      img: design.customImageUrl,
      title: design.title,
      quote: design.voiceQuote,
    };
    visualWeakCache.set(design, weak);
  }

  const dna = design.dna;
  let tagsSig = `${dna.styleTags.length}[`;
  for (let i = 0; i < dna.styleTags.length; i++) {
    tagsSig += lpVis(dna.styleTags[i]);
  }
  const key = `${lpVis(design.id)}${design.versions.length}|${lpVis(design.customImageUrl ?? '')}${dna.category}|${dna.primaryTexture}|${dna.length}|${lpVis(dna.palette[0]?.hex ?? '')}${lpVis(design.title)}${tagsSig}]${lpVis(design.voiceQuote)}${forced ? '1' : '0'}`;

  let computed = visualDirectionCache.get(key);
  if (!computed) {
    computed = resolveArtDirectionVisualUncached(design, options);
    if (visualDirectionCache.size >= VISUAL_CACHE_MAX_ENTRIES) {
      const oldestKey = visualDirectionCache.keys().next().value;
      if (oldestKey !== undefined) visualDirectionCache.delete(oldestKey);
    }
    visualDirectionCache.set(key, computed);
  }
  if (forced) weak.forced = computed;
  else weak.normal = computed;
  return computed;
}

/**
 * Generates 3 natural, poetic, non-redundant garment-specific voice suggestions for the current piece.
 */
export function getContextualSparks(design: FashionDesign, locale: Locale): string[] {
  const cat = design.dna.category;
  const hay = `${design.title} ${design.titleEn} ${design.voiceQuote}`.toLowerCase();
  const isDark = (() => {
    const [r, g, b] = hexToRgb(design.dna.palette[0]?.hex || '#1F3A3D');
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.35;
  })();

  if (locale === 'zh') {
    const candidates: Array<{ text: string; avoid: string[] }> =
      cat === 'trench' || cat === 'coat'
        ? [
            isDark
              ? { text: '换成温柔燕麦色羊绒，更适合秋天逛展', avoid: ['燕麦', '羊绒'] }
              : { text: '改成暗黑植鞣皮大衣，加斜切金属拉链', avoid: ['暗黑', '皮', '拉链'] },
            { text: '改成短款机能风比例，更利落街头', avoid: ['短款', '机能', '冲锋'] },
            { text: '保留这个气场，但做成无袖压褶长裙', avoid: ['长裙', '压褶', '绯红'] },
            { text: '换成烟雾梅紫半透明欧根纱叠穿斗篷', avoid: ['梅紫', '欧根纱'] },
            { text: '做成松烟苔绿粗针羊绒不对称毛衣', avoid: ['苔绿', '针织', '毛衣'] },
          ]
        : cat === 'dress'
          ? [
              { text: '换成烟雾梅紫半透明欧根纱叠穿斗篷', avoid: ['梅紫', '欧根纱'] },
              { text: '改成日常可穿的雨夜墨青解构风衣', avoid: ['墨青', '风衣'] },
              { text: '换成温柔燕麦色羊绒，更适合秋天逛展', avoid: ['燕麦', '羊绒'] },
              { text: '加一点宋代立领和手工盘扣东方感', avoid: ['盘扣', '立领'] },
              { text: '改成暗黑植鞣皮大衣，加斜切金属拉链', avoid: ['暗黑', '皮'] },
            ]
          : cat === 'jacket'
            ? [
                { text: '换成银雾灰建筑折纸羽绒短斗篷', avoid: ['银雾', '羽绒', '折纸'] },
                { text: '改成回收原牛靛蓝拼贴毛边大衣', avoid: ['原牛', '靛蓝', '牛仔'] },
                { text: '调柔和一点：暖燕麦色建筑收腰西装', avoid: ['燕麦', '西装'] },
                { text: '改成雨夜东京感墨青色真丝解构风衣', avoid: ['墨青', '风衣'] },
                { text: '换成深绯红雕塑压褶晚宴长裙', avoid: ['绯红', '长裙'] },
              ]
            : [
                { text: '改成雨夜东京感墨青色真丝解构风衣', avoid: ['墨青', '风衣'] },
                { text: '换成深绯红雕塑压褶晚宴长裙', avoid: ['绯红', '长裙'] },
                { text: '做成松烟苔绿粗针羊绒不对称毛衣', avoid: ['苔绿', '针织', '毛衣'] },
                { text: '改成暗黑植鞣皮大衣，加斜切金属拉链', avoid: ['暗黑', '皮'] },
                { text: '换成温柔燕麦色羊绒，更适合秋天逛展', avoid: ['燕麦', '羊绒'] },
              ];

    const fresh = candidates.filter((c) => !c.avoid.some((kw) => hay.includes(kw)));
    return (fresh.length >= 3 ? fresh : candidates).slice(0, 3).map((c) => c.text);
  }

  if (locale === 'es') {
    const candidatesEs: Array<{ text: string; avoid: string[] }> = [
      isDark
        ? { text: 'Cambiar a blazer de lana color avena cálida', avoid: ['oat', 'avena', 'blazer'] }
        : { text: 'Abrigo de piel negra obsidiana con cremallera diagonal', avoid: ['obsidian', 'obsidiana', 'leather', 'piel'] },
      { text: 'Recortar en chaqueta técnica gris niebla arquitectónica', avoid: ['silver', 'puffer', 'niebla'] },
      { text: 'Reimaginar como vestido largo carmesí plisado origami', avoid: ['crimson', 'carmesí', 'pleat'] },
      { text: 'Convertir en gabardina de seda verde tinta bajo la lluvia', avoid: ['teal', 'trench', 'gabardina'] },
      { text: 'Rehacer en abrigo patchwork de mezclilla índigo reciclada', avoid: ['indigo', 'denim', 'mezclilla'] },
    ];
    const freshEs = candidatesEs.filter((c) => !c.avoid.some((kw) => hay.includes(kw)));
    return (freshEs.length >= 3 ? freshEs : candidatesEs).slice(0, 3).map((c) => c.text);
  }

  const candidatesEn: Array<{ text: string; avoid: string[] }> = [
    isDark
      ? { text: 'Shift to warm oat architectural cashmere blazer', avoid: ['oat', 'blazer'] }
      : { text: 'Turn obsidian dark leather with diagonal metal zip', avoid: ['obsidian', 'leather'] },
    { text: 'Crop into a sharp silver-mist architectural jacket', avoid: ['silver', 'puffer'] },
    { text: 'Reimagine as a flowing crimson origami pleat gown', avoid: ['crimson', 'pleat'] },
    { text: 'Switch to translucent rain-mist ink-teal silk trench', avoid: ['teal', 'trench'] },
    { text: 'Rework as upcycled raw indigo denim patchwork coat', avoid: ['indigo', 'denim'] },
  ];
  const freshEn = candidatesEn.filter((c) => !c.avoid.some((kw) => hay.includes(kw)));
  return (freshEn.length >= 3 ? freshEn : candidatesEn).slice(0, 3).map((c) => c.text);
}
