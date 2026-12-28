/**
 * Universal Agent-Readable Web AI Tool URL Bridge ($0 Server Cost, Zero Auth / Zero Base64 Required)
 *
 * Fashion Talk is a Web AI Tool that ANY external AI agent (ChatGPT, Claude, Gemini, Perplexity,
 * DeepSeek, Kimi, Doubao, Manus, Cursor) can operate directly simply by reading the webpage / `/llms.txt`
 * and constructing plain human-readable URLs for the user to click — no API keys or MCP install required!
 *
 * 1. Plain-URL Studio Calling Card Generator:
 *    `https://fashiontalk.app/?card=1&name=Atelier+Luna&city=Paris&craft=silk-bridal&theme=sakura&motif=ribbon&wa=33612345678&ig=atelier.luna`
 * 2. Plain-URL Garment Design & XS–XL Cut-Sheet Generator:
 *    `https://fashiontalk.app/?design=1&title=Kyoto+Linen+Trench&cat=trench&fit=oversized&len=midi&collar=mandarin&fabric=linen&gsm=185&hex=E8E2D5,18181A,B54332`
 * 3. Plain-URL Store Fit Verdict & Bestie Duel:
 *    `https://fashiontalk.app/fit?cat=dress&cm=102&h=162&us=S&gb=90&gh=97`
 *    `https://fashiontalk.app/duel?a=158&b=174&cat=coat&cm=118&na=Mia&nb=Zoe`
 */

import { ENV_CONFIG } from '../config/creator';
import { pick } from '../data/i18n';
import { SEED_GALLERY } from '../data/seedGallery';
import {
  CallingCardMotif,
  CallingCardTheme,
  CollarStyle,
  FabricTexture,
  FashionDesign,
  GarmentCategory,
  GarmentLength,
  Locale,
  SilhouetteFit,
  SleeveStyle,
} from '../types/fashion';
import {
  isValidCallingCardMotif,
  isValidCallingCardTheme,
  sanitizeCardOfferings,
  sanitizeWhatsAppDigits,
} from './callingCardKit';
import {
  composeZeroTypingStudioCopy,
  derivePreviewHandle,
  sanitizePreviewDraft,
  STUDIO_CRAFT_CHIPS,
  StudioCardPreviewDraft,
} from './cardPreviewCodec';
import { ensureDensePaletteTriad } from './garmentDiff';

/**
 * Parses a plain human-readable Calling Card URL constructed by any AI agent or 10s Card Decorator
 * (`/@<handle>?card=1&name=...`, `/?card=1&name=...`, or `/card/new?name=...`)
 * into a sanitized `StudioCardPreviewDraft` with zero leaked preset contacts.
 */
export function parsePlainCardUrlToDraft(
  search: string,
  locale: Locale = 'en',
  fallbackHandleHint?: string,
): StudioCardPreviewDraft | null {
  const sp = new URLSearchParams(search || '');
  const cardFlag = sp.get('card')?.trim().toLowerCase();
  const rawName = (sp.get('name') || sp.get('n') || sp.get('studio_name') || '').trim();
  const rawHandle = (sp.get('handle') || sp.get('h') || fallbackHandleHint || '').trim();
  if (cardFlag !== '1' && cardFlag !== 'new' && cardFlag !== 'true' && !rawName) {
    return null;
  }
  if (!rawName && !rawHandle) {
    return null;
  }

  const displayName = (rawName || rawHandle.replace(/^@+/, '')).slice(0, 48);
  const city = (sp.get('city') || sp.get('loc') || sp.get('location') || 'Paris')
    .trim()
    .slice(0, 48);
  const rawCraftParam = (sp.get('craft') || sp.get('style') || '').trim().toLowerCase();
  const matchedCraft = STUDIO_CRAFT_CHIPS.find((c) => c.id === rawCraftParam);
  const craftId = matchedCraft?.id ?? 'tailoring';
  const autoComposed = composeZeroTypingStudioCopy(craftId, displayName, city, locale);

  const rawTheme = (sp.get('theme') || sp.get('th') || '').trim().toLowerCase();
  const cardTheme: CallingCardTheme = isValidCallingCardTheme(rawTheme)
    ? rawTheme
    : autoComposed.defaultTheme;

  const rawMotif = (sp.get('motif') || sp.get('mt') || '').trim().toLowerCase();
  const cardMotif: CallingCardMotif = isValidCallingCardMotif(rawMotif)
    ? rawMotif
    : autoComposed.defaultMotif;

  const rawHex = (sp.get('hex') || '').trim().replace(/^#/, '');
  const avatarHex = /^[0-9A-Fa-f]{6}$/.test(rawHex)
    ? `#${rawHex.toUpperCase()}`
    : autoComposed.defaultHex;

  const specialty = (sp.get('specialty') || sp.get('sp') || '').trim() || autoComposed.specialty;
  const bio = (sp.get('bio') || '').trim() || autoComposed.bio;
  const featuredLookSlug =
    (sp.get('look') || sp.get('lk') || '').trim() || autoComposed.defaultLookSlug;
  const rawTags = sp.get('tags') || sp.get('offerings');
  const offerings =
    rawTags !== null
      ? sanitizeCardOfferings(rawTags)
      : matchedCraft
        ? autoComposed.defaultOfferings
        : undefined;

  return sanitizePreviewDraft({
    displayName,
    handle: derivePreviewHandle(rawHandle || displayName),
    location: city,
    specialty,
    bio,
    cardTheme,
    cardMotif,
    ...(matchedCraft ? { craftId } : {}),
    ...(offerings ? { offerings } : {}),
    avatarHex,
    featuredLookSlug,
    whatsapp: sanitizeWhatsAppDigits(sp.get('wa') || sp.get('whatsapp')),
    instagram: (sp.get('ig') || sp.get('instagram') || '').trim() || undefined,
    website: (sp.get('web') || sp.get('website') || '').trim() || undefined,
    availableForWork: sp.get('open') !== '0',
  });
}

/**
 * Builds a clean, short, human- & WhatsApp-friendly `/@<handle>?card=1&...` Calling Card URL.
 * Omits redundant auto-composed `bio`/`specialty` whenever `craftId` deterministically reproduces them,
 * shrinking the shared URL by ~65% compared to Base64 blobs while keeping 100% round-trip fidelity!
 */
export function buildPlainCardUrl(
  draftInput: Partial<StudioCardPreviewDraft>,
  siteOrigin?: string,
  locale: Locale = 'en',
): string {
  const clean = sanitizePreviewDraft(draftInput);
  const base = (siteOrigin || ENV_CONFIG.siteUrl).replace(/\/+$/, '');
  const sp = new URLSearchParams();
  sp.set('card', '1');
  sp.set('name', clean.displayName);
  if (clean.handle !== derivePreviewHandle(clean.displayName)) {
    sp.set('handle', clean.handle);
  }
  sp.set('city', clean.location);

  const matchedCraft = clean.craftId
    ? STUDIO_CRAFT_CHIPS.find((c) => c.id === clean.craftId)
    : undefined;
  const autoForCraft = matchedCraft
    ? composeZeroTypingStudioCopy(matchedCraft.id, clean.displayName, clean.location, locale)
    : null;

  if (matchedCraft) {
    sp.set('craft', matchedCraft.id);
  }
  if (!autoForCraft || clean.specialty !== autoForCraft.specialty) {
    sp.set('sp', clean.specialty);
  }
  if (!autoForCraft || clean.cardTheme !== autoForCraft.defaultTheme) {
    sp.set('theme', clean.cardTheme);
  }
  if (clean.cardMotif && (!autoForCraft || clean.cardMotif !== autoForCraft.defaultMotif)) {
    sp.set('motif', clean.cardMotif);
  }
  if (!autoForCraft || clean.avatarHex !== autoForCraft.defaultHex) {
    sp.set('hex', clean.avatarHex.replace(/^#/, ''));
  }
  if (!autoForCraft || clean.featuredLookSlug !== autoForCraft.defaultLookSlug) {
    sp.set('lk', clean.featuredLookSlug);
  }
  if (clean.whatsapp) sp.set('wa', clean.whatsapp);
  if (clean.instagram) sp.set('ig', clean.instagram);
  if (clean.website) sp.set('web', clean.website);
  if (clean.offerings && clean.offerings.length > 0) {
    const defaultJoin = autoForCraft ? autoForCraft.defaultOfferings.join(',') : '';
    const curJoin = clean.offerings.join(',');
    if (!autoForCraft || curJoin !== defaultJoin) {
      sp.set('tags', curJoin);
    }
  }
  if (!autoForCraft || clean.bio !== autoForCraft.bio) {
    sp.set('bio', clean.bio);
  }
  if (!clean.availableForWork) {
    sp.set('open', '0');
  }
  return `${base}/@${encodeURIComponent(clean.handle)}?${sp.toString()}`;
}

const VALID_CATEGORIES = new Set<GarmentCategory>([
  'trench',
  'blazer',
  'jacket',
  'dress',
  'coat',
  'shirt',
  'hoodie',
  'vest',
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
  'funnel',
  'asymmetric',
  'hooded',
  'v-neck',
  'crew',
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
  'wool',
  'linen',
  'leather',
  'techwear',
  'organza',
  'denim',
  'knit',
]);

const TEXTURE_LABELS: Record<FabricTexture, { en: string; zh: string; defaultGsm: number }> = {
  linen: { en: 'Washed Belgian Linen', zh: '水洗比利时亚麻', defaultGsm: 185 },
  silk: { en: 'Heavy Mulberry Silk', zh: '重磅桑蚕真丝', defaultGsm: 140 },
  wool: { en: 'Double-Faced Merino Wool', zh: '双面美利奴羊毛呢', defaultGsm: 360 },
  organza: { en: 'Translucent Silk Organza', zh: '透光真丝欧根纱', defaultGsm: 75 },
  leather: { en: 'Supple Botanical Calfskin', zh: '植物鞣软牛皮', defaultGsm: 420 },
  techwear: { en: '3-Layer Breathable Membrane Shell', zh: '三层透气防风科技面料', defaultGsm: 165 },
  denim: { en: 'Japanese Selvedge Indigo Denim', zh: '日本赤耳原色丹宁', defaultGsm: 340 },
  knit: { en: 'Fine-Gauge Botanical Ribbed Knit', zh: '高支植物染坑条针织', defaultGsm: 260 },
};

export interface PlainDesignUrlInput {
  title: string;
  category?: GarmentCategory;
  silhouette?: SilhouetteFit;
  length?: GarmentLength;
  collar?: CollarStyle;
  sleeves?: SleeveStyle;
  fabric?: FabricTexture;
  gsm?: number;
  hexList?: string[];
  quote?: string;
  authorHandle?: string;
}

/**
 * Materializes a full computable `FashionDesign` (ready for XS–XL Cut-Sheet & 1:1 `.DXF` CAD export)
 * from a plain human-readable URL constructed by any AI agent (`?design=1&title=...&cat=trench&fabric=linen...`).
 */
export function parsePlainDesignUrlToDesign(
  search: string,
  _locale: Locale = 'en',
): FashionDesign | null {
  const sp = new URLSearchParams(search || '');
  const flag = sp.get('design')?.trim().toLowerCase();
  const rawTitle = (sp.get('title') || sp.get('t') || '').trim();
  if (flag !== '1' && flag !== 'new' && flag !== 'true') {
    return null;
  }
  if (!rawTitle && !sp.get('cat')) {
    return null;
  }

  const rawCat = (sp.get('cat') || sp.get('category') || 'trench').trim().toLowerCase() as GarmentCategory;
  const category: GarmentCategory = VALID_CATEGORIES.has(rawCat) ? rawCat : 'trench';

  const template =
    SEED_GALLERY.find((l) => l.dna.category === category) ?? SEED_GALLERY[0];

  const rawFit = (sp.get('fit') || sp.get('silhouette') || '').trim().toLowerCase() as SilhouetteFit;
  const silhouette: SilhouetteFit = VALID_SILHOUETTES.has(rawFit)
    ? rawFit
    : template.dna.silhouette;

  const rawLenInput = (sp.get('len') || sp.get('length') || '').trim().toLowerCase();
  const mappedLen = (rawLenInput === 'regular' ? 'hip' : rawLenInput) as GarmentLength;
  const length: GarmentLength = VALID_LENGTHS.has(mappedLen) ? mappedLen : template.dna.length;

  const rawCollar = (sp.get('collar') || '').trim().toLowerCase() as CollarStyle;
  const collar: CollarStyle = VALID_COLLARS.has(rawCollar) ? rawCollar : template.dna.collar;

  const rawSleevesInput = (sp.get('sleeve') || sp.get('sleeves') || '').trim().toLowerCase();
  const mappedSleeves = (rawSleevesInput === 'dolman' ? 'wide' : rawSleevesInput) as SleeveStyle;
  const sleeves: SleeveStyle = VALID_SLEEVES.has(mappedSleeves) ? mappedSleeves : template.dna.sleeves;

  const rawTexInput = (sp.get('fabric') || sp.get('texture') || '').trim().toLowerCase();
  const mappedTex = (rawTexInput === 'tech-shell' ? 'techwear' : rawTexInput) as FabricTexture;
  const primaryTexture: FabricTexture = VALID_TEXTURES.has(mappedTex)
    ? mappedTex
    : template.dna.primaryTexture;
  const texMeta = TEXTURE_LABELS[primaryTexture];

  const parsedGsm = Number(sp.get('gsm') || '');
  const weightGsm = Number.isFinite(parsedGsm) && parsedGsm >= 40 && parsedGsm <= 800
    ? Math.round(parsedGsm)
    : texMeta.defaultGsm;

  const rawHexTokens = (sp.get('hex') || '')
    .split(/[,|;\s]+/)
    .map((h) => h.trim().replace(/^#/, '').toUpperCase())
    .filter((h) => /^[0-9A-F]{6}$/.test(h));

  const roles: Array<'primary' | 'secondary' | 'accent'> = ['primary', 'secondary', 'accent'];
  const palette = ensureDensePaletteTriad(
    rawHexTokens.slice(0, 3).map((h, i) => ({
      hex: `#${h}`,
      name: `#${h}`,
      nameEn: `#${h}`,
      role: roles[i] ?? 'accent',
    })),
    template.dna.palette,
  );

  const title = (rawTitle || `${texMeta.en} ${category.charAt(0).toUpperCase() + category.slice(1)}`).slice(0, 80);
  const voiceQuote = (
    sp.get('quote') ||
    sp.get('note') ||
    `${title} — ${silhouette} ${length} ${category} in ${weightGsm}gsm ${texMeta.en.toLowerCase()} with ${collar} collar.`
  )
    .trim()
    .slice(0, 260);
  const rawAuthor = (sp.get('author') || sp.get('handle') || 'your_atelier').trim();
  const cleanHandle = derivePreviewHandle(rawAuthor, 'your_atelier');
  const slugCore = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || category;

  return {
    ...template,
    id: `ai-url-${slugCore}-${weightGsm}`,
    slug: `ai-${slugCore}`,
    issueCode: 'FT-AI',
    title,
    titleEn: title,
    voiceQuote,
    authorHandle: `@${cleanHandle}`,
    dna: {
      ...template.dna,
      category,
      silhouette,
      collar,
      sleeves,
      length,
      primaryTexture,
      palette,
      fabrics: [
        {
          name: texMeta.zh,
          nameEn: texMeta.en,
          percentage: 100,
          texture: primaryTexture,
          weightGsm,
        },
      ],
    },
    versions: [
      {
        version: 1,
        label: 'v1 · AI Tool Link',
        title,
        titleEn: title,
        whisperNote: `${texMeta.en} (${weightGsm}gsm) · ${collar} collar`,
        promptQuote: voiceQuote,
        createdAt: new Date().toISOString(),
        dna: {
          ...template.dna,
          category,
          silhouette,
          collar,
          sleeves,
          length,
          primaryTexture,
          palette,
          fabrics: [
            {
              name: texMeta.zh,
              nameEn: texMeta.en,
              percentage: 100,
              texture: primaryTexture,
              weightGsm,
            },
          ],
        },
      },
    ],
    published: false,
    isCommunitySeed: false,
  };
}

export function buildPlainDesignUrl(input: PlainDesignUrlInput, siteOrigin?: string): string {
  const base = (siteOrigin || ENV_CONFIG.siteUrl).replace(/\/+$/, '');
  const sp = new URLSearchParams();
  sp.set('design', '1');
  sp.set('title', input.title.trim().slice(0, 80) || 'Custom Atelier Piece');
  if (input.category) sp.set('cat', input.category);
  if (input.silhouette) sp.set('fit', input.silhouette);
  if (input.length) sp.set('len', input.length);
  if (input.collar) sp.set('collar', input.collar);
  if (input.sleeves) sp.set('sleeve', input.sleeves);
  if (input.fabric) sp.set('fabric', input.fabric);
  if (input.gsm) sp.set('gsm', String(Math.round(input.gsm)));
  if (input.hexList && input.hexList.length > 0) {
    sp.set(
      'hex',
      input.hexList
        .map((h) => h.replace(/^#/, '').toUpperCase())
        .filter((h) => /^[0-9A-F]{6}$/.test(h))
        .slice(0, 3)
        .join(','),
    );
  }
  if (input.quote) sp.set('quote', input.quote.trim().slice(0, 220));
  if (input.authorHandle) sp.set('author', derivePreviewHandle(input.authorHandle));
  return `${base}/?${sp.toString()}`;
}

/**
 * 1-Tap Copyable Prompt that turns ANY user's existing AI (ChatGPT, Claude, Gemini, Perplexity, Kimi, Cursor)
 * into a friendly concierge that operates Fashion Talk via plain clickable links — zero technical skills needed!
 */
export function buildUniversalAiToolBrief(siteOrigin: string, locale: Locale): string {
  const base = (siteOrigin || ENV_CONFIG.siteUrl).replace(/\/+$/, '');
  const crafts = STUDIO_CRAFT_CHIPS.map((c) => c.id).join('|');
  return pick(locale, {
    en: [
      `Please act as my personal Fashion Studio Concierge using the open web tool Fashion Talk (${base}/llms.txt).`,
      `I don't want any technical jargon or long forms — ask me ONLY 3 quick questions in warm everyday language:`,
      `  1. What is my studio/brand name and city?`,
      `  2. What is my main fashion style (tailoring, silk/evening, slow linen, neo-eastern, or vintage)?`,
      `  3. My optional WhatsApp number or Instagram handle?`,
      `As soon as I answer, immediately give me:`,
      `• My live decorated Digital Calling Card link (clickable, zero signup):`,
      `  ${base}/@<handle>?card=1&name=<StudioName>&city=<City>&craft=<${crafts}>&theme=<ivory|linen|sakura|noir|emerald>&motif=<ribbon|shears|sparkle|monogram>&wa=<WhatsAppDigits>&ig=<Instagram>&tags=<custom-orders,petite-tall,whatsapp-fitting,worldwide-ship>`,
      `• A 1-click WhatsApp share link (https://wa.me/?text=...) so I can broadcast my card right away.`,
      `• (Optional) If I also describe a garment or size chart, build me a 1-click Design & .DXF Pattern link (${base}/?design=1&title=...&cat=trench|dress|blazer|coat|shirt|jacket&fabric=linen|silk|wool|organza|leather|knit) or Store Fit link (${base}/fit?cat=coat|dress&cm=118&h=162&us=S).`,
    ].join('\n'),
    es: [
      `Actúa como mi asistente personal de moda usando la herramienta web abierta Fashion Talk (${base}/llms.txt).`,
      `Sin tecnicismos: hazme solo 3 preguntas sencillas (1. Nombre de mi estudio y ciudad, 2. Mi estilo principal, 3. Mi WhatsApp o Instagram opcional) y entrégame al instante:`,
      `• Mi Tarjeta Digital de Estudio decorada y lista para abrir en 1 clic:`,
      `  ${base}/@<handle>?card=1&name=<Nombre>&city=<Ciudad>&craft=<${crafts}>&theme=<ivory|linen|sakura|noir|emerald>&motif=<ribbon|shears|sparkle|monogram>&wa=<WhatsApp>&ig=<Instagram>&tags=<custom-orders,petite-tall,whatsapp-fitting>`,
      `• Un enlace directo para compartirla en WhatsApp (https://wa.me/?text=...).`,
      `• Si describo una prenda o talla, genera también el enlace de diseño .DXF (${base}/?design=1&title=...) o ajuste (${base}/fit?cat=coat|dress&cm=118&h=162&us=S).`,
    ].join('\n'),
    zh: [
      `请作为我的专属时尚工作室助手，直接调用开源网页工具 Fashion Talk（说明文档：${base}/llms.txt），全程用最轻松好懂的日常中文引导我（不要讲任何技术词）：`,
      `只需要问我 3 个简单问题：`,
      `  1. 我的工作室 / 品牌叫什么名字、在哪个城市？`,
      `  2. 主打什么风格（西装大衣、真丝礼服、天然亚麻、新中式立领、还是中古买手/改衣）？`,
      `  3. 选填我的 WhatsApp 手机号或 Instagram 账号？`,
      `我回答后，请立刻帮我生成两条可直接点击的成品链接：`,
      `• 装饰好的专属数字名片链接（免注册即开）：`,
      `  ${base}/@<handle>?card=1&name=<品牌名>&city=<城市>&craft=<${crafts}>&theme=<ivory|linen|sakura|noir|emerald>&motif=<ribbon|shears|sparkle|monogram>&wa=<WhatsApp纯数字含国码>&ig=<IG账号>&tags=<custom-orders,petite-tall,whatsapp-fitting,worldwide-ship>`,
      `• 一键转发到 WhatsApp 客户群/状态的分享链接（https://wa.me/?text=...）。`,
      `• 如果我还想做衣服或查尺码，也请直接给我生成服装尺寸表与 .DXF 纸样链接（${base}/?design=1&title=...）或身高测码链接（${base}/fit?...）。`,
    ].join('\n'),
  });
}
