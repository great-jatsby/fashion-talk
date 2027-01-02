import { pick } from '../data/i18n';
import { getLocalizedTitle, getLocalizedVoiceQuote } from '../data/lookLocalization';
import { FashionDesign, Locale } from '../types/fashion';
import { buildProductionCutSheet, GradedSize } from './cutSheetEngine';
import {
  buildStoreFitShareUrl,
  CompactMultiSizeEntry,
  StoreFitCategory,
} from './urlSpecCodecs';

export type FiberCareFamily =
  | 'silk'
  | 'wool'
  | 'leather'
  | 'linen'
  | 'denim'
  | 'technical'
  | 'cotton';

export interface NormalizedFabricPart {
  name: string;
  weightGsm: number;
  percentage: number;
}

export interface GarmentCareLabelSpec {
  family: FiberCareFamily;
  normalizedFabrics: NormalizedFabricPart[];
  primaryWeightGsm: number;
  compositionLine: string;
  careInstructions: string;
  careBadges: string;
}

export interface GarmentCareAndListingKit {
  care: GarmentCareLabelSpec;
  sizeMatrix: CompactMultiSizeEntry[];
  sizeSummaryLine: string;
  lookUrl: string;
  buyerFitCheckUrl: string;
  marketplaceListingCopy: string;
  whatsappListingUrl: string;
  aiCampaignBrief: string;
}

const GRADED_SIZES: readonly GradedSize[] = ['XS', 'S', 'M', 'L', 'XL'];

function mapLookCategoryToStoreFitCategory(cat: FashionDesign['dna']['category']): StoreFitCategory {
  if (cat === 'trench' || cat === 'dress' || cat === 'blazer') return cat;
  if (cat === 'shirt' || cat === 'hoodie' || cat === 'vest') return 'top';
  if (cat === 'jacket') return 'blazer';
  return 'coat';
}

export function classifyFiberCareFamily(look: FashionDesign): FiberCareFamily {
  const probe = [
    look.dna.primaryTexture,
    ...look.dna.fabrics.map((f) => `${f.nameEn || ''} ${f.name || ''}`),
  ]
    .join(' ')
    .toLowerCase();

  if (/(leather|suede|lambskin|calfskin|shearling|皮|羊皮|牛皮|麂皮)/.test(probe)) {
    return 'leather';
  }
  if (/(silk|mulberry|organza|satin|chiffon|habotai|charmeuse|桑蚕丝|真丝|欧根纱|缎|香云纱)/.test(probe)) {
    return 'silk';
  }
  if (/(wool|cashmere|merino|alpaca|mohair|tweed|boucle|羊毛|羊绒|双面呢|粗花呢|驼绒)/.test(probe)) {
    return 'wool';
  }
  if (/(linen|ramie|hemp|flax|亚麻|苎麻|汉麻)/.test(probe)) {
    return 'linen';
  }
  if (/(denim|selvedge|indigo|牛仔|丹宁|赤耳)/.test(probe)) {
    return 'denim';
  }
  if (/(nylon|gore|membrane|ripstop|polyamide|shell|technical|waterproof|防风|压胶|机能|尼龙|锦纶)/.test(probe)) {
    return 'technical';
  }
  return 'cotton';
}

/**
 * Normalizes `look.dna.fabrics` so fiber percentages are non-negative integers that ALWAYS sum to 100%
 * (`Conservation of Fiber Composition`), with clean fallback when `fabrics` is empty or 0%.
 */
export function normalizeFabricComposition(
  look: FashionDesign,
  locale: Locale,
): NormalizedFabricPart[] {
  const rawList = look.dna.fabrics.filter((f) => f && (f.nameEn || f.name));
  if (rawList.length === 0) {
    const tex = look.dna.primaryTexture || 'woven';
    const fallbackName =
      locale === 'zh'
        ? `${tex} 主面料`
        : `${tex.charAt(0).toUpperCase()}${tex.slice(1)} Shell`;
    return [{ name: fallbackName, weightGsm: 220, percentage: 100 }];
  }

  const positiveWeights = rawList.map((f) =>
    Number.isFinite(f.percentage) && f.percentage > 0 ? f.percentage : 0,
  );
  const sum = positiveWeights.reduce((acc, v) => acc + v, 0);

  const scaled =
    sum > 0
      ? positiveWeights.map((w) => Math.max(1, Math.round((w / sum) * 100)))
      : rawList.map((_, idx) =>
          idx === 0
            ? 100 - Math.floor(100 / rawList.length) * (rawList.length - 1)
            : Math.floor(100 / rawList.length),
        );

  // Adjust largest component by residual delta so integer sum === 100% strictly
  const scaledSum = scaled.reduce((acc, v) => acc + v, 0);
  const delta = 100 - scaledSum;
  if (delta !== 0) {
    let maxIdx = 0;
    for (let i = 1; i < scaled.length; i++) {
      if (scaled[i] > scaled[maxIdx]) maxIdx = i;
    }
    scaled[maxIdx] = Math.max(1, scaled[maxIdx] + delta);
  }

  return rawList.map((f, idx) => ({
    name: (locale === 'zh' ? f.name || f.nameEn : f.nameEn || f.name).trim(),
    weightGsm:
      Number.isFinite(f.weightGsm) && f.weightGsm > 0
        ? Math.min(950, Math.max(20, Math.round(f.weightGsm)))
        : 220,
    percentage: scaled[idx],
  }));
}

export function buildGarmentCareLabel(
  look: FashionDesign,
  locale: Locale = 'en',
): GarmentCareLabelSpec {
  const family = classifyFiberCareFamily(look);
  const normalizedFabrics = normalizeFabricComposition(look, locale);
  const primaryWeightGsm = normalizedFabrics[0]?.weightGsm ?? 220;
  const partsText = normalizedFabrics.map((f) => `${f.percentage}% ${f.name}`).join(' · ');
  const compositionLine = `${partsText} (${primaryWeightGsm} GSM)`;

  const careByFamily: Record<
    FiberCareFamily,
    { badges: { en: string; es: string; zh: string }; care: { en: string; es: string; zh: string } }
  > = {
    silk: {
      badges: {
        en: 'Cold Hand Wash / Eco Dry-Clean · Low Steam <=110°C · Dry Flat in Shade',
        es: 'Lavado a Mano en Frío / Tintorería Eco · Vapor Suave <=110°C · Secar a la Sombra',
        zh: '冷水轻柔手洗或环保干洗 · 反面低温蒸汽 <=110°C · 阴凉平铺晾干',
      },
      care: {
        en: 'Wash gently in cold water with pH-neutral silk wash or eco dry-clean. Never wring or tumble dry; steam inside-out on low.',
        es: 'Lavar a mano en agua fría con jabón neutro para seda o limpieza en seco ecológica. No retorcer ni usar secadora.',
        zh: '请使用中性真丝洗涤剂冷水轻揉或送专业环保干洗；切勿拧干或烘干，微湿状态反面低温蒸汽挂烫。',
      },
    },
    wool: {
      badges: {
        en: 'Professional Dry-Clean Only · Wide Hanger · Soft Garment Brush',
        es: 'Solo Limpieza en Seco · Percha Ancha · Cepillo Suave',
        zh: '仅限专业干洗 · 宽肩衣架悬挂 · 顺毛轻刷保养',
      },
      care: {
        en: 'Professional dry-clean only to preserve sculpted collar and shoulder Canvas. Air for 24h between wears on a wide contoured hanger.',
        es: 'Solo limpieza en seco profesional para conservar la estructura de hombros. Airear en percha ancha tras cada uso.',
        zh: '仅限专业干洗以保护立体领型与双面呢骨位；穿着后请用宽肩衣架通风悬挂 24 小时并顺毛轻刷。',
      },
    },
    leather: {
      badges: {
        en: 'Specialist Leather Clean · No Water Wash · Store Breathable & Cool',
        es: 'Limpieza Especialista en Piel · No Lavar con Agua · Guardar Ventilado',
        zh: '专业皮具护理 · 不可水洗/干洗 · 透气防潮悬挂',
      },
      care: {
        en: 'Specialist leather cleaning only. Blot rain droplets immediately with a dry cotton cloth and store in a breathable cotton garment bag.',
        es: 'Solo especialista en piel. Secar gotas de lluvia con paño suave y guardar en funda de algodón transpirable.',
        zh: '仅限专业皮具护理，不可水洗或常规干洗；遇雨水请用干软棉布轻按吸干，置于透气棉质防尘袋阴凉悬挂。',
      },
    },
    linen: {
      badges: {
        en: '30°C Gentle Wash · Line Dry in Shade · Steam Damp',
        es: 'Lavado Suave 30°C · Secar a la Sombra · Planchar Húmedo',
        zh: '30°C 轻柔水洗 · 阴凉自然垂挂 · 微湿蒸汽熨烫',
      },
      care: {
        en: 'Machine or hand wash cold (30°C) on gentle cycle. Reshape while damp and line dry in shade; linen softens naturally with every wash.',
        es: 'Lavar en frío (30°C) ciclo delicado. Dar forma en húmedo y secar a la sombra; el lino gana suavidad con cada lavado.',
        zh: '30°C 冷水轻柔机洗或手洗，微湿时理顺廓形于阴凉处自然垂挂；天然亚麻随每次穿着与水洗愈发温润柔和。',
      },
    },
    denim: {
      badges: {
        en: 'Cold Wash Inside-Out · No Bleach · Line Dry',
        es: 'Lavar del Revés en Frío · Sin Lejía · Secar Colgado',
        zh: '反面冷水少洗 · 禁用漂白剂 · 自然阴干固色',
      },
      care: {
        en: 'Turn inside-out and wash cold separately to preserve natural indigo grain. Hang dry away from direct harsh sunlight.',
        es: 'Dar la vuelta y lavar en frío por separado para conservar el índigo. Secar colgado sin sol directo.',
        zh: '请翻至反面单独冷水轻洗以保留原浆靛蓝纹理，避免暴晒与含氯漂白，自然垂挂阴干。',
      },
    },
    technical: {
      badges: {
        en: '30°C Tech Wash · No Fabric Softener · Close Zips',
        es: 'Lavado Técnico 30°C · Sin Suavizante · Cerrar Cremalleras',
        zh: '30°C 闭合拉链轻洗 · 禁用柔顺剂 · 保持防泼水膜透气',
      },
      care: {
        en: 'Fasten closures and wash cold (30°C) without fabric softener so technical membrane pores stay breathable and water-repellent.',
        es: 'Cerrar cremalleras y lavar a 30°C sin suavizante para proteger la membrana impermeable y transpirable.',
        zh: '洗涤前拉好全部拉链，30°C 冷水轻柔洗涤；请勿使用衣物柔顺剂，以免堵塞防风防泼水透气微孔。',
      },
    },
    cotton: {
      badges: {
        en: '30°C Gentle Wash · Reshape & Hang Dry · Warm Steam',
        es: 'Lavado Suave 30°C · Secar en Percha · Vapor Medio',
        zh: '30°C 轻柔水洗 · 理平悬挂晾干 · 中温蒸汽熨烫',
      },
      care: {
        en: 'Cold gentle wash (30°C) with like colors. Reshape collar and cuffs while damp, dry in shade, and finish with warm steam.',
        es: 'Lavar en frío (30°C) con colores similares. Dar forma a cuello y puños en húmedo y secar a la sombra.',
        zh: '30°C 冷水同色系轻柔水洗，微湿状态整理领口与门襟线条，阴凉悬挂晾干后中温蒸汽轻熨。',
      },
    },
  };

  const spec = careByFamily[family];
  return {
    family,
    normalizedFabrics,
    primaryWeightGsm,
    compositionLine,
    careBadges: pick(locale, spec.badges),
    careInstructions: pick(locale, spec.care),
  };
}

/**
 * Builds a complete, zero-typing Marketplace Listing, Care Label & Graded `XS–XL` `/fit` Kit
 * for any garment in Fashion Talk (<0.3ms, $0 AI tokens).
 */
export function buildGarmentCareAndListingKit(
  look: FashionDesign,
  opts?: {
    siteOrigin?: string;
    locale?: Locale;
    studioName?: string;
    studioWhatsapp?: string;
  },
): GarmentCareAndListingKit {
  const locale = opts?.locale ?? 'en';
  const cleanOrigin = (opts?.siteOrigin || 'https://fashiontalk.app').replace(/\/+$/, '');
  const slug = look.slug || look.id;
  const lookUrl = `${cleanOrigin}/look/${encodeURIComponent(slug)}`;
  const cleanHandle = (look.authorHandle || 'atelier').replace(/^@+/, '').toLowerCase() || 'atelier';
  const title = getLocalizedTitle(look, locale);
  const quote = getLocalizedVoiceQuote(look, locale);
  const care = buildGarmentCareLabel(look, locale);

  const sheet = buildProductionCutSheet(look, locale);
  const halfChestRow = sheet.measurements.find((m) => m.code === 'A');
  const shoulderRow = sheet.measurements.find((m) => m.code === 'B');
  const backLenRow = sheet.measurements.find((m) => m.code === 'C');

  const sizeMatrix: CompactMultiSizeEntry[] = GRADED_SIZES.map((sz) => {
    const len = Math.min(155, Math.max(36, Math.round(backLenRow?.valuesCm[sz] ?? 112)));
    const fullBust = halfChestRow
      ? Math.min(160, Math.max(70, Math.round(halfChestRow.valuesCm[sz] * 2)))
      : undefined;
    const shoulder = shoulderRow
      ? Math.min(68, Math.max(30, Math.round(shoulderRow.valuesCm[sz])))
      : undefined;
    return {
      sizeLabel: sz,
      garmentLengthCm: len,
      ...(fullBust !== undefined ? { garmentBustCm: fullBust } : {}),
      ...(shoulder !== undefined ? { shoulderCm: shoulder } : {}),
    };
  });

  const mediumRow = sizeMatrix[2] ?? sizeMatrix[0];
  const fitCat = mapLookCategoryToStoreFitCategory(look.dna.category);
  const hasStretch = /(knit|jersey|elastane|spandex|rib|弹力|针织)/.test(
    `${look.dna.primaryTexture} ${look.dna.fabrics.map((f) => f.nameEn || f.name).join(' ')}`.toLowerCase(),
  );

  const buyerFitCheckUrl = buildStoreFitShareUrl(
    {
      category: fitCat,
      garmentLengthCm: mediumRow.garmentLengthCm,
      garmentBustCm: mediumRow.garmentBustCm,
      shoulderCm: mediumRow.shoulderCm,
      hasStretch,
      label: title.slice(0, 28),
      studioHandle: cleanHandle,
      studioName: opts?.studioName,
      studioWhatsapp: opts?.studioWhatsapp,
      sizeMatrix,
    },
    cleanOrigin,
  );

  const sizeSummaryLine = sizeMatrix
    .map(
      (r) =>
        `${r.sizeLabel}: ${r.garmentLengthCm}cm${r.garmentBustCm ? ` (Bust ${r.garmentBustCm}cm)` : ''}`,
    )
    .join(' · ');

  const marketplaceListingCopy = pick(locale, {
    en: [
      `${title} · @${cleanHandle} (${look.issueCode})`,
      `“${quote}”`,
      ``,
      `• Cut & Details: ${look.dna.silhouette} ${look.dna.category} · ${look.dna.collar} collar · ${look.dna.sleeves} sleeves`,
      `• Composition: ${care.compositionLine}`,
      `• Care Label: ${care.careBadges}`,
      `• Graded Measurements (XS–XL): ${sizeSummaryLine}`,
      `• 3-Second Buyer Height-Fit Check (150–190cm): ${buyerFitCheckUrl}`,
      `• Full Lookbook & Studio Card: ${lookUrl}`,
    ].join('\n'),
    es: [
      `${title} · @${cleanHandle} (${look.issueCode})`,
      `«${quote}»`,
      ``,
      `• Corte y Detalles: ${look.dna.category} ${look.dna.silhouette} · cuello ${look.dna.collar} · manga ${look.dna.sleeves}`,
      `• Composición: ${care.compositionLine}`,
      `• Etiqueta de Cuidado: ${care.careBadges}`,
      `• Medidas Graduadas (XS–XL): ${sizeSummaryLine}`,
      `• Test de Altura en 3s para Compradores (150–190cm): ${buyerFitCheckUrl}`,
      `• Lookbook y Tarjeta de Estudio: ${lookUrl}`,
    ].join('\n'),
    zh: [
      `【${title}】@${cleanHandle}（${look.issueCode}）`,
      `“${quote}”`,
      ``,
      `• 廓形与工艺：${look.dna.silhouette} ${look.dna.category} · ${look.dna.collar}领型 · ${look.dna.sleeves}袖型`,
      `• 面料成分：${care.compositionLine}`,
      `• 洗护标签：${care.careBadges}`,
      `• XS–XL 实测尺码矩阵：${sizeSummaryLine}`,
      `• 买家 3 秒身高上身测码（150–190cm 防退货）：${buyerFitCheckUrl}`,
      `• 高清作品页与工作室名片：${lookUrl}`,
    ].join('\n'),
  });

  const aiCampaignBrief = pick(locale, {
    en: [
      `Read my garment dossier (${lookUrl}?format=md) and interactive XS–XL height-fit link (${buyerFitCheckUrl}).`,
      `Piece: ${title} by @${cleanHandle} — ${care.compositionLine}. Care: ${care.careBadges}.`,
      `Sizes: ${sizeSummaryLine}.`,
      `Write: (1) a Shopify / boutique product description, (2) an Instagram / RedNote caption, and (3) a WhatsApp VIP drop message — keeping BOTH ${buyerFitCheckUrl} and ${lookUrl} intact so buyers can check their height fit before ordering.`,
    ].join('\n'),
    es: [
      `Lee la ficha de mi prenda (${lookUrl}?format=md) y el enlace interactivo de tallas XS–XL (${buyerFitCheckUrl}).`,
      `Prenda: ${title} por @${cleanHandle} — ${care.compositionLine}. Cuidado: ${care.careBadges}.`,
      `Tallas: ${sizeSummaryLine}.`,
      `Redacta: (1) ficha de tienda online, (2) copy para Instagram/TikTok y (3) mensaje VIP de WhatsApp — manteniendo ${buyerFitCheckUrl} y ${lookUrl} intactos.`,
    ].join('\n'),
    zh: [
      `请读取我的服装单品档案（${lookUrl}?format=md）与 XS–XL 身高自动选码链接（${buyerFitCheckUrl}）。`,
      `款式：${title}（@${cleanHandle}）—— ${care.compositionLine}；洗护：${care.careBadges}。`,
      `尺码表：${sizeSummaryLine}。`,
      `请帮我写出：(1) 独立站/微店商品详情文案，(2) 小红书/IG 上新种草文案，(3) WhatsApp/私域老客上新私信——每段文案请保留 ${buyerFitCheckUrl} 与 ${lookUrl}，方便客人先测身高落点再下单。`,
    ].join('\n'),
  });

  const whatsappListingUrl = `https://wa.me/?text=${encodeURIComponent(marketplaceListingCopy)}`;

  return {
    care,
    sizeMatrix,
    sizeSummaryLine,
    lookUrl,
    buyerFitCheckUrl,
    marketplaceListingCopy,
    whatsappListingUrl,
    aiCampaignBrief,
  };
}

export interface CapsuleLookbookShareBrief {
  briefText: string;
  whatsappUrl: string;
}

/**
 * Formats a curated `1..6` piece Capsule Collection (`ArchiveView`) into a clickable, ready-to-share
 * WhatsApp / WeChat / IG / AI Stylist Lookbook Menu preserving every garment's live permalink ($0 tokens).
 */
export function buildCapsuleLookbookShareBrief(opts: {
  title: string;
  looks: readonly FashionDesign[];
  cohesionScore: number;
  seasonVerdict: string;
  locale: Locale;
  siteOrigin?: string;
}): CapsuleLookbookShareBrief {
  const cleanOrigin = (opts.siteOrigin || 'https://fashiontalk.app').replace(/\/+$/, '');
  const cleanTitle = (opts.title || '').trim() || 'Fashion Talk Capsule';
  const boundedLooks = opts.looks.slice(0, 6);
  const pieceLines = boundedLooks.map((look, idx) => {
    const localized = getLocalizedTitle(look, opts.locale);
    const gsm = look.dna.fabrics[0]?.weightGsm ?? 220;
    const slug = look.slug || look.id;
    const link = look.slug ? `${cleanOrigin}/look/${encodeURIComponent(slug)}` : `${cleanOrigin}/`;
    return `${idx + 1}. ${localized} (${look.authorHandle} · ${gsm}gsm) → ${link}`;
  });

  const briefText = pick(opts.locale, {
    en: [
      `✦ ${cleanTitle}`,
      `${opts.cohesionScore}% Palette & Weight Cohesion · ${opts.seasonVerdict}`,
      ...pieceLines,
      `Check your 150–190cm height fit on any piece → ${cleanOrigin}/fit`,
    ].join('\n'),
    es: [
      `✦ ${cleanTitle}`,
      `${opts.cohesionScore}% Cohesión de Colección · ${opts.seasonVerdict}`,
      ...pieceLines,
      `Verifica el largo en tu estatura (150–190cm) → ${cleanOrigin}/fit`,
    ].join('\n'),
    zh: [
      `✦ ${cleanTitle}`,
      `${opts.cohesionScore}% 系列色彩与克重和谐度 · ${opts.seasonVerdict}`,
      ...pieceLines,
      `点开任意单品即可按 150–190cm 身高实测衣长 👉 ${cleanOrigin}/fit`,
    ].join('\n'),
  });

  return {
    briefText,
    whatsappUrl: `https://wa.me/?text=${encodeURIComponent(briefText)}`,
  };
}
