import { RESERVED_HANDLES, validateHandle } from '../../convex/authCrypto';
import { ENV_CONFIG } from '../config/creator';
import { pick } from '../data/i18n';
import { SEED_GALLERY } from '../data/seedGallery';
import {
  CallingCardMotif,
  CallingCardTheme,
  DesignerProfile,
  FashionDesign,
  Locale,
} from '../types/fashion';
import {
  isValidCallingCardMotif,
  isValidCallingCardTheme,
  sanitizeCardOfferings,
  sanitizeWhatsAppDigits,
} from './callingCardKit';

/**
 * Stateless Shareable Calling Card & Marketing Preview Codec ($0 DB / Storage Cost):
 * Encodes a complete personalized studio calling card preview into either:
 * - A clean, human- & AI-readable query URL (`/@<handle>?card=1&name=...&city=...&craft=...&theme=...`), OR
 * - Legacy compact Base64url (`/preview/@<handle>?c=<base64url>`).
 */
export interface StudioCardPreviewDraft {
  handle: string;
  displayName: string;
  specialty: string;
  location: string;
  bio: string;
  cardTheme: CallingCardTheme;
  cardMotif?: CallingCardMotif;
  craftId?: string;
  offerings?: string[];
  /** Client-only local uploaded photo data URL for instant preview & 4:5 / 16:9 PNG export */
  customCoverDataUrl?: string;
  avatarHex: string;
  featuredLookSlug: string;
  whatsapp?: string;
  instagram?: string;
  website?: string;
  availableForWork: boolean;
}

interface CompactCardPreviewWire {
  v: 1;
  h: string;
  n: string;
  sp: string;
  loc: string;
  bio: string;
  th: CallingCardTheme;
  mt?: CallingCardMotif;
  cr?: string;
  tg?: string[];
  hex: string;
  lk: string;
  wa?: string;
  ig?: string;
  web?: string;
  av: 0 | 1;
}

export interface ZeroTypingCraftChip {
  id: string;
  labelEn: string;
  labelEs: string;
  labelZh: string;
  specialtyEn: string;
  specialtyEs: string;
  specialtyZh: string;
  bioSentenceEn: string;
  bioSentenceEs: string;
  bioSentenceZh: string;
  defaultLookSlug: string;
  defaultTheme: CallingCardTheme;
  defaultMotif: CallingCardMotif;
  defaultHex: string;
  defaultOfferings: readonly string[];
}

export const STUDIO_CRAFT_CHIPS: readonly ZeroTypingCraftChip[] = [
  {
    id: 'tailoring',
    labelEn: 'Tailoring & Coats',
    labelEs: 'Sastrería y Abrigos',
    labelZh: '高定西装与大衣',
    specialtyEn: 'Sculpted Wool Tailoring & Outerwear',
    specialtyEs: 'Sastrería en Lana y Abrigos de Autor',
    specialtyZh: '双面呢雕塑剪裁与建筑感外套',
    bioSentenceEn: 'Sharp shoulder tailoring and fluid coats calibrated for 150–190cm frames with custom sleeve & hem alterations.',
    bioSentenceEs: 'Sastrería precisa y abrigos fluidos calibrados para estaturas de 150–190cm con ajustes a medida.',
    bioSentenceZh: '专注利落肩线与双面呢大衣剪裁，支持 150–190cm 不同身高衣长与袖长精准微调。',
    defaultLookSlug: 'ft-002-sculpted-oat-blazer',
    defaultTheme: 'ivory',
    defaultMotif: 'shears',
    defaultHex: '#4B5257',
    defaultOfferings: ['custom-orders', 'petite-tall', 'whatsapp-fitting'],
  },
  {
    id: 'silk-bridal',
    labelEn: 'Silk & Evening',
    labelEs: 'Seda y Fiesta',
    labelZh: '真丝与礼服裙',
    specialtyEn: 'Mulberry Silk, Bridal & Bias Eveningwear',
    specialtyEs: 'Seda Natural y Vestidos al Bies',
    specialtyZh: '桑蚕丝斜裁礼服与新中式裙装',
    bioSentenceEn: 'Hand-draped mulberry silk and translucent organza dresses made in small batches with bespoke length fitting.',
    bioSentenceEs: 'Vestidos en seda natural y organza hechos en lotes pequeños con ajuste de largo personalizado.',
    bioSentenceZh: '手工立体垂坠桑蚕丝与欧根纱礼服，小批量精细出品，提供专属身高裙长定制。',
    defaultLookSlug: 'ft-004-refracted-crimson-dress',
    defaultTheme: 'sakura',
    defaultMotif: 'ribbon',
    defaultHex: '#B83B5E',
    defaultOfferings: ['bridal-evening', 'custom-orders', 'whatsapp-fitting'],
  },
  {
    id: 'linen-slow',
    labelEn: 'Slow Linen & Natural',
    labelEs: 'Lino y Fibras Naturales',
    labelZh: '天然亚麻慢时尚',
    specialtyEn: 'Washed Belgian Linen & Botanical Dye',
    specialtyEs: 'Lino Belga Lavado y Tintes Naturales',
    specialtyZh: '水洗比利时亚麻与植物染日常服',
    bioSentenceEn: 'Breathable washed linen and natural-fiber essentials crafted in zero-deadstock 15-piece studio drops.',
    bioSentenceEs: 'Prendas de lino lavado y fibras naturales creadas en ediciones artesanales sin sobreproducción.',
    bioSentenceZh: '甄选透气水洗亚麻与天然织物，坚持 15 件微批次零库存慢时尚手作。',
    defaultLookSlug: 'ft-006-moonlight-linen-shirt',
    defaultTheme: 'linen',
    defaultMotif: 'sparkle',
    defaultHex: '#555E4A',
    defaultOfferings: ['small-batch', 'petite-tall', 'worldwide-ship'],
  },
  {
    id: 'eastern-atelier',
    labelEn: 'Neo-Eastern Couture',
    labelEs: 'Couture Oriental',
    labelZh: '新东方立领高定',
    specialtyEn: 'Song-Collar Outerwear & Artisan Knots',
    specialtyEs: 'Cuello Mao y Sastrería Oriental Contemporánea',
    specialtyZh: '宋代立领廓形与手工盘扣时装',
    bioSentenceEn: 'Contemporary Song-collar trenches and artisanal closures proportion-graded so petite & tall wearers never drag hems.',
    bioSentenceEs: 'Gabardinas contemporáneas de cuello oriental graduadas para siluetas petite y altas.',
    bioSentenceZh: '将宋制立领与现代风衣廓形相融，全尺码针对小个子与高挑身形独立校准衣长落点。',
    defaultLookSlug: 'ft-001-rain-night-trench',
    defaultTheme: 'emerald',
    defaultMotif: 'monogram',
    defaultHex: '#1F3A3D',
    defaultOfferings: ['custom-orders', 'petite-tall', 'small-batch'],
  },
  {
    id: 'vintage-curated',
    labelEn: 'Vintage & Boutique',
    labelEs: 'Vintage y Boutique',
    labelZh: '中古买手与改衣',
    specialtyEn: 'Curated Archive Vintage & Custom Alterations',
    specialtyEs: 'Archivo Vintage Seleccionado y Ajustes',
    specialtyZh: '档案级中古买手甄选与合身改衣',
    bioSentenceEn: 'One-of-one archive pieces measured to the exact centimeter — message us on WhatsApp or IG for instant height-fit checks.',
    bioSentenceEs: 'Piezas únicas medidas al centímetro — escríbenos por WhatsApp o IG para verificar tu talla.',
    bioSentenceZh: '每件孤品均实测精确厘米衣长与围度，支持 WhatsApp / 私信一键核对上身落点。',
    defaultLookSlug: 'ft-007-obsidian-leather-coat',
    defaultTheme: 'noir',
    defaultMotif: 'shears',
    defaultHex: '#141312',
    defaultOfferings: ['whatsapp-fitting', 'worldwide-ship', 'custom-orders'],
  },
] as const;

export const STUDIO_CITY_CHIPS: readonly string[] = [
  'Paris',
  'Tokyo',
  'Shanghai',
  'Milan',
  'London',
  'New York',
  'Mexico City',
  'Hong Kong',
  'Seoul',
] as const;

export const WHATSAPP_COUNTRY_PREFIXES: ReadonlyArray<{ code: string; flag: string }> = [
  { code: '+1', flag: 'US/CA' },
  { code: '+44', flag: 'UK' },
  { code: '+33', flag: 'FR' },
  { code: '+34', flag: 'ES' },
  { code: '+39', flag: 'IT' },
  { code: '+81', flag: 'JP' },
  { code: '+86', flag: 'CN' },
  { code: '+852', flag: 'HK' },
  { code: '+52', flag: 'MX' },
  { code: '+65', flag: 'SG' },
] as const;

export function composeZeroTypingStudioCopy(
  chipId: string,
  studioName: string,
  city: string,
  locale: Locale,
): {
  craftId: string;
  specialty: string;
  bio: string;
  defaultLookSlug: string;
  defaultTheme: CallingCardTheme;
  defaultMotif: CallingCardMotif;
  defaultHex: string;
  defaultOfferings: string[];
} {
  const chip = STUDIO_CRAFT_CHIPS.find((c) => c.id === chipId) ?? STUDIO_CRAFT_CHIPS[0];
  const cleanName = studioName.trim() || pick(locale, { en: 'Your Studio', es: 'Tu Estudio', zh: '我的独立工作室' });
  const cleanCity = city.trim() || 'Paris';
  const specialty = pick(locale, {
    en: chip.specialtyEn,
    es: chip.specialtyEs,
    zh: chip.specialtyZh,
  });
  const bio = pick(locale, {
    en: `${cleanName} (${cleanCity}) — ${chip.bioSentenceEn}`,
    es: `${cleanName} (${cleanCity}) — ${chip.bioSentenceEs}`,
    zh: `${cleanName}（${cleanCity}）——${chip.bioSentenceZh}`,
  });
  return {
    craftId: chip.id,
    specialty,
    bio,
    defaultLookSlug: chip.defaultLookSlug,
    defaultTheme: chip.defaultTheme,
    defaultMotif: chip.defaultMotif,
    defaultHex: chip.defaultHex,
    defaultOfferings: [...chip.defaultOfferings],
  };
}

/**
 * Creates a 100% clean zero-typing Studio Calling Card draft with ZERO leaked contacts
 * (`whatsapp`, `instagram`, and `website` are strictly `undefined` until the creator enters their own!).
 */
export function createCleanZeroTypingStudioDraft(opts?: {
  displayName?: string;
  craftId?: string;
  city?: string;
  locale?: Locale;
  featuredLookSlug?: string;
}): StudioCardPreviewDraft {
  const locale = opts?.locale ?? 'en';
  const rawName = (opts?.displayName ?? '').trim();
  const city = (opts?.city ?? 'Paris').trim() || 'Paris';
  const craftId = opts?.craftId ?? 'silk-bridal';
  const composed = composeZeroTypingStudioCopy(craftId, rawName, city, locale);
  const displayName =
    rawName || pick(locale, { en: 'Your Studio', es: 'Tu Estudio', zh: '我的独立工作室' });
  return {
    handle: derivePreviewHandle(rawName, 'my_atelier'),
    displayName,
    specialty: composed.specialty,
    location: city,
    bio: composed.bio,
    cardTheme: composed.defaultTheme,
    cardMotif: composed.defaultMotif,
    craftId: composed.craftId,
    offerings: composed.defaultOfferings,
    avatarHex: composed.defaultHex,
    featuredLookSlug: opts?.featuredLookSlug || composed.defaultLookSlug,
    availableForWork: true,
  };
}

export interface StudioArchetypePreset {
  id: string;
  badgeEn: string;
  badgeEs: string;
  badgeZh: string;
  draft: StudioCardPreviewDraft;
}

export const STUDIO_PREVIEW_PRESETS: StudioArchetypePreset[] = [
  {
    id: 'neo-eastern-silk',
    badgeEn: 'Neo-Eastern Silk',
    badgeEs: 'Seda Oriental',
    badgeZh: '新东方真丝风衣',
    draft: {
      handle: 'atelier_sora',
      displayName: 'Atelier Sora',
      specialty: 'Hand-Dyed Mulberry Silk & Petite Outerwear',
      location: 'Kyoto · Shanghai',
      bio: 'Architectural Song-collar outerwear and sheer organza layers proportion-graded for 155–178cm frames.',
      cardTheme: 'linen',
      avatarHex: '#1F3A3D',
      featuredLookSlug: 'ft-001-rain-night-trench',
      instagram: 'atelier_sora',
      website: 'https://fashiontalk.app',
      availableForWork: true,
    },
  },
  {
    id: 'minimal-tailoring',
    badgeEn: 'Minimal Tailoring',
    badgeEs: 'Sastrería Minimal',
    badgeZh: '极简建筑西装',
    draft: {
      handle: 'maison_kawa',
      displayName: 'Maison Kawa',
      specialty: 'Sculpted Double-Faced Wool & Sharp Tailoring',
      location: 'Milan · Seoul',
      bio: 'Zero-shoulder-droop tailored blazers and fluid trousers with transparent GSM specs and custom sleeve alterations.',
      cardTheme: 'ivory',
      avatarHex: '#4B5257',
      featuredLookSlug: 'ft-002-sculpted-oat-blazer',
      instagram: 'maison_kawa',
      availableForWork: true,
    },
  },
  {
    id: 'draped-organza',
    badgeEn: 'Couture Pleats',
    badgeEs: 'Plisado Couture',
    badgeZh: '高定折纸压褶',
    draft: {
      handle: 'studio_vermilion',
      displayName: 'Studio Vermilion',
      specialty: 'Origami Micro-Pleats & Evening Silhouettes',
      location: 'Paris · Madrid',
      bio: 'Sculptural bias-cut evening dresses engineered for effortless movement and bespoke hem calibration.',
      cardTheme: 'noir',
      avatarHex: '#8F2429',
      featuredLookSlug: 'ft-004-refracted-crimson-dress',
      instagram: 'studio_vermilion',
      availableForWork: true,
    },
  },
  {
    id: 'slow-linen-knit',
    badgeEn: 'Slow Linen & Knit',
    badgeEs: 'Lino y Punto',
    badgeZh: '慢时尚亚麻针织',
    draft: {
      handle: 'nordic_loom',
      displayName: 'Nordic Loom Studio',
      specialty: 'Washed Belgian Linen & Botanical Ribbed Knits',
      location: 'Copenhagen · Tokyo',
      bio: 'Small-batch 15-piece seasonal capsules crafted in breathable natural fibers with zero deadstock waste.',
      cardTheme: 'linen',
      avatarHex: '#555E4A',
      featuredLookSlug: 'ft-006-moonlight-linen-shirt',
      instagram: 'nordic_loom',
      availableForWork: true,
    },
  },
];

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

/**
 * Derives a clean, valid, non-reserved 3–24 char studio handle from any brand name or `@handle` input.
 */
export function derivePreviewHandle(rawInput: string, fallback = 'my_atelier'): string {
  const ascii = rawInput
    .trim()
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/^@+/, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24)
    .replace(/^_+|_+$/g, '');

  if (!ascii) return fallback;

  let candidate = ascii;
  if (candidate.length < 3) {
    candidate = `${candidate}_atelier`.slice(0, 24);
  }
  if (RESERVED_HANDLES.has(candidate)) {
    candidate = candidate === 'atelier' ? 'my_atelier' : `${candidate.slice(0, 16)}_atelier`;
  }
  if (validateHandle(candidate).valid) {
    return candidate;
  }
  return validateHandle(fallback).valid ? fallback : 'my_atelier';
}

export function sanitizePreviewDraft(input: Partial<StudioCardPreviewDraft>): StudioCardPreviewDraft {
  const preset = STUDIO_PREVIEW_PRESETS[0].draft;
  const displayName = (input.displayName || '').trim().slice(0, 48) || preset.displayName;
  const handle = derivePreviewHandle(input.handle || displayName, preset.handle);
  const rawCraft = input.craftId?.trim().toLowerCase();
  const matchedCraft = rawCraft
    ? STUDIO_CRAFT_CHIPS.find((c) => c.id === rawCraft)
    : undefined;
  const specialty = (input.specialty || '').trim().slice(0, 72) || preset.specialty;
  const location = (input.location || '').trim().slice(0, 48) || preset.location;
  const bio = (input.bio || '')
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 600) || preset.bio;
  const cardTheme: CallingCardTheme = isValidCallingCardTheme(input.cardTheme)
    ? input.cardTheme
    : 'linen';
  const cardMotif: CallingCardMotif | undefined = isValidCallingCardMotif(input.cardMotif)
    ? input.cardMotif
    : undefined;
  const offerings = sanitizeCardOfferings(input.offerings);
  const customCoverDataUrl =
    input.customCoverDataUrl &&
    (input.customCoverDataUrl.startsWith('data:image/') ||
      /^https?:\/\//i.test(input.customCoverDataUrl))
      ? input.customCoverDataUrl
      : undefined;
  const avatarHex =
    input.avatarHex && /^#[0-9A-Fa-f]{6}$/.test(input.avatarHex.trim())
      ? input.avatarHex.trim().toUpperCase()
      : preset.avatarHex;
  const knownLook = SEED_GALLERY.find((l) => l.slug === input.featuredLookSlug);
  const featuredLookSlug = knownLook?.slug || preset.featuredLookSlug;
  const whatsapp = sanitizeWhatsAppDigits(input.whatsapp);
  const instagram = input.instagram?.trim().replace(/^@+/, '').slice(0, 36) || undefined;
  const website =
    input.website && /^https?:\/\//i.test(input.website.trim())
      ? input.website.trim().slice(0, 120)
      : undefined;

  return {
    handle,
    displayName,
    specialty,
    location,
    bio,
    cardTheme,
    ...(cardMotif ? { cardMotif } : {}),
    ...(matchedCraft ? { craftId: matchedCraft.id } : {}),
    ...(offerings ? { offerings } : {}),
    ...(customCoverDataUrl ? { customCoverDataUrl } : {}),
    avatarHex,
    featuredLookSlug,
    ...(whatsapp ? { whatsapp } : {}),
    ...(instagram ? { instagram } : {}),
    ...(website ? { website } : {}),
    availableForWork: input.availableForWork ?? true,
  };
}

export function encodeCardPreviewToken(input: Partial<StudioCardPreviewDraft>): string {
  const clean = sanitizePreviewDraft(input);
  const wire: CompactCardPreviewWire = {
    v: 1,
    h: clean.handle,
    n: clean.displayName,
    sp: clean.specialty,
    loc: clean.location,
    bio: clean.bio,
    th: clean.cardTheme,
    hex: clean.avatarHex,
    lk: clean.featuredLookSlug,
    av: clean.availableForWork ? 1 : 0,
  };
  if (clean.cardMotif) wire.mt = clean.cardMotif;
  if (clean.craftId) wire.cr = clean.craftId;
  if (clean.offerings && clean.offerings.length > 0) wire.tg = clean.offerings;
  if (clean.whatsapp) wire.wa = clean.whatsapp;
  if (clean.instagram) wire.ig = clean.instagram;
  if (clean.website) wire.web = clean.website;
  return utf8ToBase64Url(JSON.stringify(wire));
}

export function decodeCardPreviewToken(token?: string | null): StudioCardPreviewDraft | null {
  if (!token) return null;
  const trimmed = token.trim();
  if (!trimmed || trimmed.length > 2400) return null;
  try {
    const raw = base64UrlToUtf8(trimmed);
    const parsed = JSON.parse(raw) as Partial<CompactCardPreviewWire>;
    if (!parsed || parsed.v !== 1 || typeof parsed.n !== 'string') return null;
    return sanitizePreviewDraft({
      handle: parsed.h,
      displayName: parsed.n,
      specialty: parsed.sp,
      location: parsed.loc,
      bio: parsed.bio,
      cardTheme: parsed.th,
      cardMotif: parsed.mt,
      craftId: parsed.cr,
      offerings: parsed.tg,
      avatarHex: parsed.hex,
      featuredLookSlug: parsed.lk,
      whatsapp: parsed.wa,
      instagram: parsed.ig,
      website: parsed.web,
      availableForWork: parsed.av !== 0,
    });
  } catch {
    return null;
  }
}

export function buildCardPreviewShareUrl(
  draftInput: Partial<StudioCardPreviewDraft>,
  siteOrigin?: string,
): string {
  const clean = sanitizePreviewDraft(draftInput);
  const token = encodeCardPreviewToken(clean);
  const origin = (
    siteOrigin ||
    (typeof window !== 'undefined' && window.location.origin.startsWith('http')
      ? window.location.origin
      : ENV_CONFIG.siteUrl)
  ).replace(/\/+$/, '');
  return `${origin}/preview/@${encodeURIComponent(clean.handle)}?c=${encodeURIComponent(token)}`;
}

/**
 * Clean, short, human- & WhatsApp-friendly `/@<handle>?card=1&...` Calling Card URL.
 * Keeps `@handle` right in the path and omits redundant auto-composed `bio`/`specialty` whenever `craftId` matches!
 */
export function buildCompactCardShareUrl(
  draftInput: Partial<StudioCardPreviewDraft>,
  siteOrigin?: string,
  locale: Locale = 'en',
): string {
  const clean = sanitizePreviewDraft(draftInput);
  const origin = (
    siteOrigin ||
    (typeof window !== 'undefined' && window.location.origin.startsWith('http')
      ? window.location.origin
      : ENV_CONFIG.siteUrl)
  ).replace(/\/+$/, '');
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
  return `${origin}/@${encodeURIComponent(clean.handle)}?${sp.toString()}`;
}

export function draftToDesignerProfile(draft: StudioCardPreviewDraft): DesignerProfile {
  const matchedLook =
    SEED_GALLERY.find((l) => l.slug === draft.featuredLookSlug) ?? SEED_GALLERY[0];
  return {
    id: `preview-${draft.handle}`,
    handle: draft.handle,
    displayName: draft.displayName,
    bio: draft.bio,
    bioEs: draft.bio,
    bioZh: draft.bio,
    location: draft.location,
    specialty: draft.specialty,
    offerings: draft.offerings,
    whatsapp: draft.whatsapp,
    website: draft.website,
    instagram: draft.instagram,
    avatarHex: draft.avatarHex,
    avatarImageUrl: draft.customCoverDataUrl || matchedLook?.customImageUrl,
    cardTheme: draft.cardTheme,
    cardMotif: draft.cardMotif,
    availableForWork: draft.availableForWork,
    mcpConnected: true,
    plan: 'free',
  };
}

export const CARD_DRAFT_STORAGE_KEY = 'fashion-talk:studio-card-draft:v1';
export const MAX_PERSISTED_COVER_DATA_URL_CHARS = 140_000;

interface PersistedCardDraftEnvelope {
  v: 1;
  rawNameInput: string;
  draft: StudioCardPreviewDraft;
}

/**
 * Crash-proof local draft serializer: preserves all studio card decorations across accidental
 * mobile reloads while bounding inline cover data URLs (`<= 140 KB`) so `QuotaExceededError` cannot occur.
 */
export function serializeCardDraftForStorage(
  draftInput: Partial<StudioCardPreviewDraft>,
  rawNameInput = '',
): string {
  const clean = sanitizePreviewDraft(draftInput);
  if (
    clean.customCoverDataUrl &&
    clean.customCoverDataUrl.length > MAX_PERSISTED_COVER_DATA_URL_CHARS
  ) {
    delete clean.customCoverDataUrl;
  }
  const envelope: PersistedCardDraftEnvelope = {
    v: 1,
    rawNameInput: rawNameInput.slice(0, 48),
    draft: clean,
  };
  return JSON.stringify(envelope);
}

export function saveCardDraftSafe(
  draftInput: Partial<StudioCardPreviewDraft>,
  rawNameInput = '',
  storage?: Pick<Storage, 'setItem'> | null,
): boolean {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? (() => {
            try {
              return window.localStorage;
            } catch {
              return null;
            }
          })()
        : null;
  if (!target) return false;
  try {
    target.setItem(
      CARD_DRAFT_STORAGE_KEY,
      serializeCardDraftForStorage(draftInput, rawNameInput),
    );
    return true;
  } catch {
    try {
      // Retry without customCoverDataUrl if browser storage is near capacity
      target.setItem(
        CARD_DRAFT_STORAGE_KEY,
        serializeCardDraftForStorage(
          { ...draftInput, customCoverDataUrl: undefined },
          rawNameInput,
        ),
      );
      return true;
    } catch {
      return false;
    }
  }
}

export function loadCardDraftSafe(
  storage?: Pick<Storage, 'getItem'> | null,
): { draft: StudioCardPreviewDraft; rawNameInput: string } | null {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? (() => {
            try {
              return window.localStorage;
            } catch {
              return null;
            }
          })()
        : null;
  if (!target) return null;
  try {
    const raw = target.getItem(CARD_DRAFT_STORAGE_KEY);
    if (!raw || raw.length > 220_000) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedCardDraftEnvelope>;
    if (!parsed || parsed.v !== 1 || !parsed.draft || typeof parsed.draft !== 'object') {
      return null;
    }
    return {
      rawNameInput:
        typeof parsed.rawNameInput === 'string' ? parsed.rawNameInput.slice(0, 48) : '',
      draft: sanitizePreviewDraft(parsed.draft),
    };
  } catch {
    return null;
  }
}

export function clearCardDraftSafe(storage?: Pick<Storage, 'removeItem'> | null): void {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? (() => {
            try {
              return window.localStorage;
            } catch {
              return null;
            }
          })()
        : null;
  if (!target) return;
  try {
    target.removeItem(CARD_DRAFT_STORAGE_KEY);
  } catch {
    // ignore locked storage
  }
}

export function resolvePreviewSampleLooks(
  draft: StudioCardPreviewDraft,
  catalogLooks: FashionDesign[] = SEED_GALLERY,
): FashionDesign[] {
  const pool = catalogLooks.length > 0 ? catalogLooks : SEED_GALLERY;
  const primary = pool.find((l) => l.slug === draft.featuredLookSlug) ?? pool[0];
  const companions = pool.filter((l) => l.id !== primary?.id).slice(0, 2);
  return [primary, ...companions].filter(Boolean).map((look) => ({
    ...look,
    authorHandle: `@${draft.handle}`,
    likes: 0,
  }));
}

/**
 * 1-Click Cursor MCP Deep-Link Builder (`cursor://anysphere.cursor-deeplink/mcp/install`)
 * Follows Cursor's official inner-server-object Base64 specification.
 */
export function buildCursorOneClickMcpDeepLink(
  mcpEndpoint: string,
  bearerToken?: string | null,
): string {
  const innerConfig: Record<string, unknown> = {
    url: mcpEndpoint,
  };
  if (bearerToken && bearerToken.trim() && !bearerToken.includes('<')) {
    innerConfig.headers = {
      Authorization: `Bearer ${bearerToken.trim()}`,
    };
  }
  const encodedConfig = btoa(JSON.stringify(innerConfig));
  return `cursor://anysphere.cursor-deeplink/mcp/install?name=fashion-talk&config=${encodeURIComponent(encodedConfig)}`;
}

function escapeLiquidAttr(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\{%/g, '')
    .replace(/%\}/g, '');
}

/**
 * 1-Click Shopify Custom Liquid Section Block (20-second zero-code paste into Shopify Theme Editor).
 */
export function buildShopifyCustomLiquidSnippet(
  profile: Pick<DesignerProfile, 'handle' | 'displayName' | 'plan'>,
  lookSlug = 'ft-001-rain-night-trench',
  siteOrigin = 'https://fashiontalk.app',
  position: 'floating' | 'inline' = 'floating',
): string {
  const cleanSite = escapeLiquidAttr(siteOrigin.replace(/\/+$/, ''));
  const safeName = escapeLiquidAttr(profile.displayName);
  const safeSlug = escapeLiquidAttr(lookSlug);
  const safeHandle = escapeLiquidAttr(profile.handle);
  const wlAttr = profile.plan === 'pro' ? ' data-white-label="true"' : '';
  return [
    `{% comment %} ${safeName} · 1-Click Height Fit & Return-Prevention Widget (Paste into Shopify Custom Liquid) {% endcomment %}`,
    `<script async src="${cleanSite}/embed/fit-widget.js" data-look="${safeSlug}" data-studio="${safeHandle}" data-position="${position}" data-label="Check Your Height Fit (150–190cm)"${wlAttr}></script>`,
  ].join('\n');
}

/**
 * Zero-Website Buyer DM & Link-in-Bio Fit-Check Kit (for studios selling via Instagram DM, WhatsApp, WeChat, or TikTok).
 */
export function buildDirectBuyerDmFitKit(
  profile: Pick<DesignerProfile, 'handle' | 'displayName'>,
  lookSlug = 'ft-001-rain-night-trench',
  siteOrigin = 'https://fashiontalk.app',
  locale: Locale = 'en',
): { fitUrl: string; dmMessage: string } {
  const cleanSite = siteOrigin.replace(/\/+$/, '');
  const fitUrl = `${cleanSite}/embed/look/${encodeURIComponent(lookSlug)}`;
  const dmMessage = pick(locale, {
    en: `Before ordering from ${profile.displayName}, tap here to preview exact hem drop & proportion fit on your height (150–190cm) in 3 seconds → ${fitUrl}`,
    es: `Antes de pedir en ${profile.displayName}, verifica en 3 segundos cómo queda el largo en tu estatura (150–190cm) → ${fitUrl}`,
    zh: `下单 ${profile.displayName} 前，点此输入你的身高（150–190cm），3 秒实测衣长落点与上身比例（支持定制改短）👉 ${fitUrl}`,
  });
  return { fitUrl, dmMessage };
}

/**
 * Ready-to-post social launch announcement for X / Instagram / TikTok / Xiaohongshu.
 */
export function buildStudioMarketingLaunchPost(
  profile: Pick<DesignerProfile, 'handle' | 'displayName' | 'specialty' | 'location'>,
  shareUrl: string,
  locale: Locale = 'en',
): string {
  return pick(locale, {
    en: [
      `Our interactive digital calling card & height-fit lookbook for ${profile.displayName} is live ✨`,
      ``,
      `• Specialty: ${profile.specialty} (${profile.location})`,
      `• Test how our silhouettes fit your exact height (150–190cm) before ordering`,
      `• Discoverable by personal AI stylists (Claude, ChatGPT & Cursor) via Open Garment DNA`,
      ``,
      `Explore our studio card → ${shareUrl}`,
      `#IndependentFashion #SlowFashion #FashionTalk`,
    ].join('\n'),
    es: [
      `Nuestra tarjeta digital interactiva y guía de altura para ${profile.displayName} ya está activa ✨`,
      ``,
      `• Especialidad: ${profile.specialty} (${profile.location})`,
      `• Comprueba cómo encaja cada prenda en tu altura real (150–190cm)`,
      `• Conectado a asistentes IA personales vía Open Garment DNA`,
      ``,
      `Explora nuestro estudio → ${shareUrl}`,
      `#ModaIndependiente #FashionTalk`,
    ].join('\n'),
    zh: [
      `${profile.displayName} 的交互式数字名片与身高实测画册上线了 ✨`,
      ``,
      `• 核心方向：${profile.specialty}（${profile.location}）`,
      `• 输入身高（150–190cm）即可 3 秒实测衣长落点，支持定制改长短`,
      `• 已接入 Open Garment DNA 协议，支持 Claude / ChatGPT / 个人 AI 自动检索推荐`,
      ``,
      `点击体验我们的数字名片 👉 ${shareUrl}`,
      `#独立设计师 #买手店 #数字名片 #FashionTalk`,
    ].join('\n'),
  });
}
