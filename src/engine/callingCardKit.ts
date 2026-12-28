import { pick } from '../data/i18n';
import { getLocalizedDesignerBio } from '../data/lookLocalization';
import {
  CallingCardMotif,
  CallingCardTheme,
  DesignerProfile,
  FashionDesign,
  Locale,
} from '../types/fashion';

export interface CallingCardThemeSpec {
  id: CallingCardTheme;
  labelEn: string;
  labelEs: string;
  labelZh: string;
  shortEn: string;
  shortEs: string;
  shortZh: string;
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  border: string;
  accent: string;
  swatchBg: string;
  outerCanvasBg: string;
  isDark: boolean;
}

export const CALLING_CARD_THEME_ORDER: readonly CallingCardTheme[] = [
  'ivory',
  'linen',
  'sakura',
  'noir',
  'emerald',
] as const;

export const CALLING_CARD_THEMES: Record<CallingCardTheme, CallingCardThemeSpec> = {
  ivory: {
    id: 'ivory',
    labelEn: 'Gallery Ivory',
    labelEs: 'Marfil Galería',
    labelZh: '画廊象牙白',
    shortEn: 'Ivory',
    shortEs: 'Marfil',
    shortZh: '象牙白',
    bg: '#FFFFFF',
    surface: '#F6F4EF',
    ink: '#111111',
    muted: '#6B6860',
    border: 'rgba(17,17,17,0.08)',
    accent: '#B54332',
    swatchBg: '#FCFBFA',
    outerCanvasBg: '#EFECE5',
    isDark: false,
  },
  linen: {
    id: 'linen',
    labelEn: 'Warm Linen',
    labelEs: 'Lino Cálido',
    labelZh: '暖绒亚麻',
    shortEn: 'Linen',
    shortEs: 'Lino',
    shortZh: '暖亚麻',
    bg: '#F4EFE6',
    surface: '#EAE3D6',
    ink: '#1A1815',
    muted: '#615B51',
    border: 'rgba(26,24,21,0.09)',
    accent: '#9E3A2A',
    swatchBg: '#FAF7F1',
    outerCanvasBg: '#EAE3D6',
    isDark: false,
  },
  sakura: {
    id: 'sakura',
    labelEn: 'Sakura Silk',
    labelEs: 'Seda Sakura',
    labelZh: '樱粉真丝',
    shortEn: 'Sakura',
    shortEs: 'Sakura',
    shortZh: '樱粉丝',
    bg: '#FDF5F6',
    surface: '#F6E8EA',
    ink: '#241619',
    muted: '#785B61',
    border: 'rgba(184,59,94,0.14)',
    accent: '#B83B5E',
    swatchBg: '#FFF9FA',
    outerCanvasBg: '#F4E3E6',
    isDark: false,
  },
  noir: {
    id: 'noir',
    labelEn: 'Editorial Noir',
    labelEs: 'Noir Editorial',
    labelZh: '曜石秀场黑',
    shortEn: 'Noir',
    shortEs: 'Noir',
    shortZh: '曜石黑',
    bg: '#141413',
    surface: '#1F1E1C',
    ink: '#FAF9F6',
    muted: '#B5B0A6',
    border: 'rgba(250,249,246,0.12)',
    accent: '#E06D58',
    swatchBg: '#191816',
    outerCanvasBg: '#0C0C0B',
    isDark: true,
  },
  emerald: {
    id: 'emerald',
    labelEn: 'Salon Emerald',
    labelEs: 'Esmeralda Salón',
    labelZh: '松石高定绿',
    shortEn: 'Emerald',
    shortEs: 'Esmeralda',
    shortZh: '松石绿',
    bg: '#13231E',
    surface: '#1B312A',
    ink: '#F5F2EB',
    muted: '#A8BDB5',
    border: 'rgba(245,242,235,0.14)',
    accent: '#DFA75E',
    swatchBg: '#172A24',
    outerCanvasBg: '#0C1714',
    isDark: true,
  },
};

export interface CallingCardMotifSpec {
  id: CallingCardMotif;
  symbol: string;
  labelEn: string;
  labelEs: string;
  labelZh: string;
}

export const CALLING_CARD_MOTIFS: Record<CallingCardMotif, CallingCardMotifSpec> = {
  ribbon: {
    id: 'ribbon',
    symbol: '୨୧',
    labelEn: 'Couture Bow',
    labelEs: 'Lazo Couture',
    labelZh: '高定丝带结',
  },
  shears: {
    id: 'shears',
    symbol: '✂',
    labelEn: 'Tailor Shears',
    labelEs: 'Tijeras Sastre',
    labelZh: '裁缝金剪',
  },
  sparkle: {
    id: 'sparkle',
    symbol: '✦',
    labelEn: 'Atelier Star',
    labelEs: 'Estrella Atelier',
    labelZh: '缪斯星芒',
  },
  monogram: {
    id: 'monogram',
    symbol: '◈',
    labelEn: 'Wax Seal',
    labelEs: 'Sello Atelier',
    labelZh: '火漆印章',
  },
};

export function isValidCallingCardTheme(val: unknown): val is CallingCardTheme {
  return (
    val === 'ivory' ||
    val === 'linen' ||
    val === 'noir' ||
    val === 'sakura' ||
    val === 'emerald'
  );
}

export function isValidCallingCardMotif(val: unknown): val is CallingCardMotif {
  return val === 'ribbon' || val === 'shears' || val === 'sparkle' || val === 'monogram';
}

export interface StudioHighlightBadgeSpec {
  id: string;
  labelEn: string;
  labelEs: string;
  labelZh: string;
}

export const STUDIO_HIGHLIGHT_BADGES: readonly StudioHighlightBadgeSpec[] = [
  {
    id: 'custom-orders',
    labelEn: 'Custom Orders Open',
    labelEs: 'Encargos a Medida',
    labelZh: '接受定制改款',
  },
  {
    id: 'petite-tall',
    labelEn: 'Petite & Tall Hem Fit',
    labelEs: 'Ajuste Petite y Alto',
    labelZh: '小个子/高挑衣长适配',
  },
  {
    id: 'whatsapp-fitting',
    labelEn: '1-on-1 WhatsApp Fitting',
    labelEs: 'Fitting por WhatsApp',
    labelZh: 'WhatsApp 一对一量体',
  },
  {
    id: 'worldwide-ship',
    labelEn: 'Worldwide Shipping',
    labelEs: 'Envío Internacional',
    labelZh: '全球直邮寄送',
  },
  {
    id: 'small-batch',
    labelEn: 'Small-Batch Handmade',
    labelEs: 'Lote Pequeño Artesanal',
    labelZh: '小批量慢时尚手作',
  },
  {
    id: 'bridal-evening',
    labelEn: 'Bridal & Eveningwear',
    labelEs: 'Novia y Fiesta',
    labelZh: '婚纱与晚礼服定制',
  },
] as const;

const HIGHLIGHT_BADGE_MAP = new Map<string, StudioHighlightBadgeSpec>(
  STUDIO_HIGHLIGHT_BADGES.map((b) => [b.id, b]),
);

/**
 * Sanitizes studio card highlight badges/tags (`offerings`), whether supplied as preset IDs
 * (`"custom-orders"`) or freeform strings from an AI agent (`?tags=Custom+Bridal,Worldwide+Shipping`).
 * Strips HTML/control chars, deduplicates case-insensitively, and bounds to `<= 4` concise pills (`<= 36` chars).
 */
export function sanitizeCardOfferings(
  raw?: readonly string[] | string | null,
): string[] | undefined {
  if (!raw) return undefined;
  const rawSegments = (Array.isArray(raw) ? raw : [String(raw)]).flatMap((entry) =>
    typeof entry === 'string' ? entry.split(/[,|;]+/) : [],
  );
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const item of rawSegments) {
    if (typeof item !== 'string') continue;
    const stripped = item
      .replace(/<[^>]*>/g, ' ')
      .replace(/[<>]/g, ' ')
      .replace(/[\x00-\x1F\x7F]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 36)
      .trim();
    if (!stripped) continue;
    const lower = stripped.toLowerCase();
    const canonical = HIGHLIGHT_BADGE_MAP.has(lower) ? lower : stripped;
    const dedupeKey = canonical.toLowerCase();
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    clean.push(canonical);
    if (clean.length >= 4) break;
  }
  return clean.length > 0 ? clean : undefined;
}

export function resolveOfferingLabel(tagOrId: string, locale: Locale): string {
  const known = HIGHLIGHT_BADGE_MAP.get(tagOrId.trim().toLowerCase());
  if (known) {
    return pick(locale, {
      en: known.labelEn,
      es: known.labelEs,
      zh: known.labelZh,
    });
  }
  return tagOrId;
}

/**
 * Builds a 1-tap X (Twitter) broadcast intent URL for instant multi-platform studio promotion.
 */
export function buildXShareCardUrl(
  profile: Pick<DesignerProfile, 'displayName' | 'specialty' | 'location'>,
  cardUrl: string,
  locale: Locale = 'en',
): string {
  const text = pick(locale, {
    en: `${profile.displayName} — ${profile.specialty} (${profile.location}) ✨ Digital Studio Card:`,
    es: `${profile.displayName} — ${profile.specialty} (${profile.location}) ✨ Tarjeta Digital:`,
    zh: `${profile.displayName} — ${profile.specialty}（${profile.location}）✨ 工作室数字名片：`,
  });
  return `https://x.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(cardUrl)}`;
}

/**
 * Sanitizes any user-entered WhatsApp phone string (`"+33 6 12-34-56-78"`, `"https://wa.me/85291234567"`, etc.)
 * into clean international E.164 digits (`7..15` ASCII digits, no leading `+` or `00`), or `undefined` if invalid.
 * Strictly immune to `javascript:`, HTML attributes, or vCard newline injection.
 */
export function sanitizeWhatsAppDigits(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw
    .trim()
    .replace(/^https?:\/\/(?:api\.whatsapp\.com\/send\?phone=|wa\.me\/)/i, '')
    .split(/[?&/#]/)[0];
  const digitsOnly = trimmed.replace(/\D+/g, '').replace(/^00+/, '');
  if (digitsOnly.length < 7 || digitsOnly.length > 15) return undefined;
  return digitsOnly;
}

export function formatWhatsAppDisplay(raw?: string | null): string | null {
  const digits = sanitizeWhatsAppDigits(raw);
  return digits ? `+${digits}` : null;
}

/**
 * Builds a 1-tap client-to-studio WhatsApp inquiry link (`https://wa.me/<digits>?text=...`)
 * rendered directly on a studio's Digital Calling Card.
 */
export function buildWhatsAppDirectChatUrl(
  whatsappRaw: string | undefined,
  studioName: string,
  cardUrl: string,
  locale: Locale = 'en',
): string | null {
  const digits = sanitizeWhatsAppDigits(whatsappRaw);
  if (!digits) return null;
  const msg = pick(locale, {
    en: `Hi ${studioName}, I viewed your digital studio card (${cardUrl}) and would love to inquire about sizing / custom pieces.`,
    es: `Hola ${studioName}, vi tu tarjeta digital (${cardUrl}) y me gustaría consultar sobre tallas / piezas a medida.`,
    zh: `你好 ${studioName}，我看到了你的数字工作室名片（${cardUrl}），想咨询尺码与定制细节。`,
  });
  return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
}

/**
 * Builds a 1-tap WhatsApp broadcast link (`https://wa.me/?text=...`) so a designer or boutique owner
 * can immediately share their decorated Digital Calling Card link to any WhatsApp chat, group, or Status.
 */
export function buildWhatsAppShareCardUrl(
  profile: Pick<DesignerProfile, 'displayName' | 'specialty' | 'location'>,
  cardUrl: string,
  locale: Locale = 'en',
): string {
  const msg = pick(locale, {
    en: `${profile.displayName} · ${profile.specialty} (${profile.location})\nDigital Studio Card & Height-Fit Lookbook → ${cardUrl}`,
    es: `${profile.displayName} · ${profile.specialty} (${profile.location})\nTarjeta Digital y Lookbook con Guía de Altura → ${cardUrl}`,
    zh: `${profile.displayName} · ${profile.specialty}（${profile.location}）\n工作室数字名片与身高实测画册 👉 ${cardUrl}`,
  });
  return `https://wa.me/?text=${encodeURIComponent(msg)}`;
}

export interface StudioPaletteDot {
  hex: string;
  name: string;
}

/**
 * Extracts up to 5 distinct signature color swatches across a studio's portfolio
 * so every designer calling card carries its own woven color DNA strip ($0 cost).
 */
export function extractStudioSignaturePalette(
  profile: DesignerProfile,
  looks: FashionDesign[],
): StudioPaletteDot[] {
  const seen = new Set<string>();
  const result: StudioPaletteDot[] = [];

  const pushColor = (hex?: string, name?: string) => {
    if (!hex) return;
    const norm = hex.trim().toUpperCase();
    if (!/^#[0-9A-F]{6}$/.test(norm) || seen.has(norm)) return;
    seen.add(norm);
    result.push({ hex: norm, name: name || norm });
  };

  for (const look of looks) {
    for (const sw of look.dna.palette) {
      pushColor(sw.hex, sw.nameEn || sw.name);
      if (result.length >= 5) return result;
    }
  }

  pushColor(profile.avatarHex, profile.displayName);
  const curatedFallbacks: Array<[string, string]> = [
    ['#141413', 'Obsidian'],
    ['#D8CEBE', 'Warm Oat'],
    ['#555E4A', 'Moss Olive'],
    ['#B54332', 'Atelier Clay'],
  ];
  for (const [hex, name] of curatedFallbacks) {
    if (result.length >= 4) break;
    pushColor(hex, name);
  }

  return result;
}

function escapeVCardText(raw: string): string {
  return raw
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

/**
 * Builds a standards-compliant vCard 3.0 (.vcf) contact file so clients, buyers,
 * and stylists can tap once to save a designer's studio card into iOS/macOS/Android Contacts.
 */
export function buildStudioVCard(
  profile: DesignerProfile,
  siteUrl = 'https://fashiontalk.app',
  locale: Locale = 'en',
): string {
  const cleanSite = siteUrl.replace(/\/+$/, '');
  const cardUrl = `${cleanSite}/@${profile.handle}`;
  const bio = getLocalizedDesignerBio(profile, locale);
  const waDigits = sanitizeWhatsAppDigits(profile.whatsapp);
  const noteParts = [
    `${profile.specialty} · ${profile.location}`,
    bio,
    waDigits ? `WhatsApp: +${waDigits}` : '',
    profile.instagram ? `Instagram: ${profile.instagram}` : '',
    profile.tiktok ? `TikTok: ${profile.tiktok}` : '',
    profile.xHandle ? `X: ${profile.xHandle}` : '',
    `Fashion Talk Studio Card: ${cardUrl}`,
  ].filter(Boolean);

  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${escapeVCardText(profile.displayName)}`,
    `N:${escapeVCardText(profile.displayName)};;;;`,
    `ORG:${escapeVCardText(profile.displayName)}`,
    `TITLE:${escapeVCardText(profile.specialty)}`,
    `ADR;TYPE=WORK:;;${escapeVCardText(profile.location)};;;;`,
    `URL;TYPE=WORK:${cardUrl}`,
  ];

  if (waDigits) {
    lines.push(`TEL;TYPE=CELL:+${waDigits}`);
  }
  if (profile.website && /^https?:\/\//i.test(profile.website.trim())) {
    lines.push(`URL:${profile.website.trim()}`);
  }
  lines.push(`NOTE:${escapeVCardText(noteParts.join(' | '))}`);
  lines.push('END:VCARD');

  return `${lines.join('\r\n')}\r\n`;
}

/**
 * Generates clean, ready-to-paste Instagram / TikTok / X / WhatsApp bio text pointing to the studio card.
 */
export function buildStudioBioCopy(
  profile: DesignerProfile,
  siteUrl = 'https://fashiontalk.app',
  locale: Locale = 'en',
): string {
  const cleanSite = siteUrl.replace(/\/+$/, '');
  const link = `${cleanSite}/@${profile.handle}`;
  const availability = profile.availableForWork
    ? pick(locale, {
        en: 'Open for custom alterations & commissions',
        es: 'Disponible para ajustes y encargos a medida',
        zh: '开放定制改款与品牌合作',
      })
    : pick(locale, {
        en: 'Independent Fashion Studio & Lookbook',
        es: 'Estudio de Moda Independiente',
        zh: '独立时装工作室与数字画册',
      });

  return [
    `${profile.displayName} — ${profile.specialty} (${profile.location})`,
    availability,
    `Lookbook & Fit Studio → ${link}`,
  ].join('\n');
}

function escapeHtmlAttr(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Generates a 1-line responsive iframe embed snippet so an independent studio
 * can embed Fashion Talk's zero-cost height-proportion Fit Checker directly into Shopify/Webflow/Squarespace.
 */
export function buildStudioStoreEmbedCode(
  profile: DesignerProfile,
  featuredLook?: FashionDesign | null,
  siteUrl = 'https://fashiontalk.app',
): string {
  const cleanSite = escapeHtmlAttr(siteUrl.replace(/\/+$/, ''));
  const slug = featuredLook?.slug || featuredLook?.id || 'ft-001-rain-night-trench';
  const wlParam = profile.plan === 'pro' ? '?wl=1' : '';
  const safeTitle = escapeHtmlAttr(`${profile.displayName} · Fit Checker`);
  return `<iframe src="${cleanSite}/embed/look/${encodeURIComponent(slug)}${wlParam}" width="100%" height="560" style="border:0;border-radius:16px" loading="lazy" title="${safeTitle}"></iframe>`;
}

/**
 * V2.5 Zero-Code 1-Line Shopify / Webflow / Squarespace <script> SDK Snippet:
 * Mounts a floating or inline "Check Height Fit" drawer on any product page ($0 token cost).
 */
export function buildStudioShopifyScriptTag(
  profile: DesignerProfile,
  featuredLook?: FashionDesign | null,
  siteUrl = 'https://fashiontalk.app',
): string {
  const cleanSite = escapeHtmlAttr(siteUrl.replace(/\/+$/, ''));
  const slug = escapeHtmlAttr(featuredLook?.slug || featuredLook?.id || 'ft-001-rain-night-trench');
  const safeHandle = escapeHtmlAttr(profile.handle);
  const wlAttr = profile.plan === 'pro' ? ' data-white-label="true"' : '';
  return `<script async src="${cleanSite}/embed/fit-widget.js" data-look="${slug}" data-studio="${safeHandle}" data-label="Check Height Fit"${wlAttr}></script>`;
}
