import { pick } from '../data/i18n';
import { getLocalizedDesignerBio } from '../data/lookLocalization';
import {
  CallingCardMotif,
  CallingCardTheme,
  DesignerProfile,
  FashionDesign,
  Locale,
} from '../types/fashion';
import {
  CompactMultiSizeEntry,
  encodeCompactSizeMatrix,
  sanitizeSizeMatrix,
} from './urlSpecCodecs';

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
 * Formats a persisted or URL-hydrated WhatsApp value for `<input type="tel">` display,
 * ensuring valid bare E.164 digits (`"819012345678"`) retain their leading `'+'` across reloads.
 */
export function formatWhatsAppInputValue(raw?: string | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('+')) return trimmed;
  const digits = sanitizeWhatsAppDigits(trimmed);
  return digits ? `+${digits}` : trimmed;
}

// Longest-first ITU calling codes so +1 never greedily eats area code (+1415...) and bare E.164 reloads strip cleanly
const KNOWN_ITU_CALLING_CODES: readonly string[] = [
  '852',
  '853',
  '886',
  '971',
  '966',
  '351',
  '353',
  '86',
  '81',
  '82',
  '65',
  '66',
  '64',
  '63',
  '62',
  '61',
  '60',
  '55',
  '54',
  '52',
  '49',
  '48',
  '47',
  '46',
  '45',
  '44',
  '43',
  '41',
  '39',
  '34',
  '33',
  '32',
  '31',
  '27',
  '91',
  '90',
  '7',
  '1',
] as const;

/**
 * Deterministic, idempotent WhatsApp country-code switcher (`Bug B68` / `C55` fix):
 * - Satisfies the right-zero monoid law `replace(replace(x, p1), p2) === replace(x, p2)` across all prefixes.
 * - Never greedily swallows US/Canada 3-digit area codes on `+14155552671` (`^\+\d{1,3}` bug).
 * - Cleanly strips bare E.164 country codes on reloaded digits (`819012345678` -> `+33 9012345678`, never `+33 819012345678`).
 */
export function replaceWhatsAppCountryPrefix(
  rawInput: string | undefined | null,
  nextPrefixRaw: string,
): string {
  const prefixDigits = nextPrefixRaw.replace(/\D+/g, '').slice(0, 3) || '1';
  const nextPrefix = `+${prefixDigits}`;
  let cur = (rawInput || '').trim();
  if (!cur) return nextPrefix;

  const hasExplicitIntlLeader = /^(?:\+|00)/.test(cur);
  if (hasExplicitIntlLeader) {
    let guard = 0;
    while (guard < 4 && /^(?:\+|00)/.test(cur)) {
      guard++;
      const afterPlus = cur.replace(/^(?:\+|00)\s*/, '');
      const matchedCode = KNOWN_ITU_CALLING_CODES.find((code) => afterPlus.startsWith(code));
      if (matchedCode) {
        cur = afterPlus.slice(matchedCode.length).replace(/^[\s-]+/, '');
      } else if (/^\d{1,3}(?:[\s-]|$)/.test(afterPlus)) {
        cur = afterPlus.replace(/^\d{1,3}[\s-]*/, '');
      } else {
        cur = afterPlus;
        break;
      }
    }
    cur = cur.replace(/^[+\s-]+/, '').trim();
    return cur ? `${nextPrefix} ${cur}` : nextPrefix;
  }

  // Bare string without leading '+' / '00': check if it is an already-normalized E.164 international string
  const compactDigits = cur.replace(/\D+/g, '');
  if (compactDigits.length >= 10 && compactDigits.length <= 15 && !compactDigits.startsWith('0')) {
    const matchedCode = KNOWN_ITU_CALLING_CODES.find((code) => {
      if (!compactDigits.startsWith(code)) return false;
      const subLen = compactDigits.length - code.length;
      if (code.length === 1) return subLen === 10; // NANP (+1) & +7 have exact 10-digit national numbers
      if (code.length === 3) return subLen >= 8 && subLen <= 10; // +852 / +886 / +971
      if (code === '65') return subLen === 8; // Singapore (+65) 8-digit subscriber
      return subLen >= 9 && subLen <= 11; // +81 / +86 / +33 / +34 / +39 / +44 / +49 / +52
    });
    if (matchedCode) {
      // Strip the matched country code digits from the front of `cur` (allowing spaces/hyphens)
      let consumed = 0;
      let idx = 0;
      while (idx < cur.length && consumed < matchedCode.length) {
        if (/\d/.test(cur[idx])) consumed++;
        idx++;
      }
      const rest = cur.slice(idx).replace(/^[+\s-]+/, '').trim();
      return rest ? `${nextPrefix} ${rest}` : nextPrefix;
    }
  }

  const cleanLocal = cur.replace(/^[+\s-]+/, '').trim();
  return cleanLocal ? `${nextPrefix} ${cleanLocal}` : nextPrefix;
}

export type BuyerUsualSize = 'XS' | 'S' | 'M' | 'L' | 'XL';

export const CARD_VISITOR_HEIGHT_CHIPS = [155, 160, 165, 170, 175, 180] as const;
export const CARD_VISITOR_SIZE_CHIPS: readonly BuyerUsualSize[] = [
  'XS',
  'S',
  'M',
  'L',
  'XL',
] as const;

export interface BuyerFitInquiryContext {
  buyerHeightCm?: number | null;
  buyerUsualSize?: BuyerUsualSize | null;
}

export interface CardVisitorFitHint {
  hemBlockLabel: string;
  adviceText: string;
  compactWhatsappTag: string;
}

/**
 * Deterministic 2-tap height & usual-size proportion hint for studio calling card visitors ($0 AI tokens).
 * Pre-qualifies petite/standard/tall hem blocks before the buyer taps WhatsApp or requests a custom order.
 */
export function computeCardVisitorFitHint(
  heightCm?: number | null,
  usualSize?: BuyerUsualSize | null,
  locale: Locale = 'en',
): CardVisitorFitHint | null {
  const validH =
    typeof heightCm === 'number' && Number.isFinite(heightCm)
      ? Math.min(205, Math.max(145, Math.round(heightCm)))
      : null;
  const validSz =
    usualSize && (CARD_VISITOR_SIZE_CHIPS as readonly string[]).includes(usualSize)
      ? usualSize
      : null;

  if (validH === null && validSz === null) return null;

  const hemKind =
    validH === null ? 'standard' : validH <= 161 ? 'petite' : validH >= 174 ? 'tall' : 'standard';

  const hemBlockLabel =
    hemKind === 'petite'
      ? pick(locale, {
          en: 'Petite Hem Block (-5 to -6cm)',
          es: 'Bloque Petite (-5 a -6cm)',
          zh: '小个子短版衣长（建议改短 5–6cm）',
        })
      : hemKind === 'tall'
        ? pick(locale, {
            en: 'Tall Length Block (+5cm)',
            es: 'Bloque Alto (+5cm)',
            zh: '高挑加长版（建议衣长/袖长 +5cm）',
          })
        : pick(locale, {
            en: 'Standard Balanced Block (0cm)',
            es: 'Largo Estándar Equilibrado',
            zh: '标准黄金比例衣长（无需改短）',
          });

  const profileParts = [
    validH !== null ? `${validH}cm` : '',
    validSz !== null
      ? pick(locale, { en: `Size ${validSz}`, es: `Talla ${validSz}`, zh: `常穿 ${validSz} 码` })
      : '',
  ].filter(Boolean);

  const compactWhatsappTag = `${profileParts.join(' · ')} (${hemBlockLabel})`;

  const adviceText =
    hemKind === 'petite'
      ? pick(locale, {
          en: `${profileParts.join(' · ')} → ${hemBlockLabel} keeps coats & dresses crisp at mid-calf with zero floor drag.`,
          es: `${profileParts.join(' · ')} → ${hemBlockLabel} evita arrastrar el bajo y estiliza la silueta.`,
          zh: `${profileParts.join(' · ')} → 推荐${hemBlockLabel}，上身利落显高不压个子。`,
        })
      : hemKind === 'tall'
        ? pick(locale, {
            en: `${profileParts.join(' · ')} → ${hemBlockLabel} preserves full wrist & calf drape on taller frames.`,
            es: `${profileParts.join(' · ')} → ${hemBlockLabel} mantiene caída completa en mangas y bajo.`,
            zh: `${profileParts.join(' · ')} → 推荐${hemBlockLabel}，袖口与下摆垂坠更舒展。`,
          })
        : pick(locale, {
            en: `${profileParts.join(' · ')} → ${hemBlockLabel} lands cleanly in our studio sample sweet-spot.`,
            es: `${profileParts.join(' · ')} → ${hemBlockLabel} encaja directo en el patrón base del estudio.`,
            zh: `${profileParts.join(' · ')} → 契合工作室基础样衣黄金落点。`,
          });

  return {
    hemBlockLabel,
    adviceText,
    compactWhatsappTag,
  };
}

/**
 * Builds a 1-tap client-to-studio WhatsApp inquiry link (`https://wa.me/<digits>?text=...`)
 * rendered directly on a studio's Digital Calling Card, optionally pre-filled with the buyer's
 * 2-tap height & usual-size selection so tailors save 80% of DM back-and-forth.
 */
export function buildWhatsAppDirectChatUrl(
  whatsappRaw: string | undefined,
  studioName: string,
  cardUrl: string,
  locale: Locale = 'en',
  buyerFit?: BuyerFitInquiryContext,
): string | null {
  const digits = sanitizeWhatsAppDigits(whatsappRaw);
  if (!digits) return null;
  const fitHint = buyerFit
    ? computeCardVisitorFitHint(buyerFit.buyerHeightCm, buyerFit.buyerUsualSize, locale)
    : null;
  const msg = fitHint
    ? pick(locale, {
        en: `Hi ${studioName}, I viewed your digital studio card (${cardUrl}). My fit profile is ${fitHint.compactWhatsappTag} — could you advise on availability & custom sizing?`,
        es: `Hola ${studioName}, vi tu tarjeta digital (${cardUrl}). Mi perfil es ${fitHint.compactWhatsappTag} — ¿me confirmas disponibilidad y talla?`,
        zh: `你好 ${studioName}，我看了你的工作室数字名片（${cardUrl}）。我的身形是 ${fitHint.compactWhatsappTag}，想咨询现货尺码或定制细节。`,
      })
    : pick(locale, {
        en: `Hi ${studioName}, I viewed your digital studio card (${cardUrl}) and would love to inquire about sizing / custom pieces.`,
        es: `Hola ${studioName}, vi tu tarjeta digital (${cardUrl}) y me gustaría consultar sobre tallas / piezas a medida.`,
        zh: `你好 ${studioName}，我看到了你的数字工作室名片（${cardUrl}），想咨询尺码与定制细节。`,
      });
  return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
}

/**
 * Appends `format=md` cleanly to any Studio Calling Card or Garment Look URL so external AI agents
 * (or curious creators) can open the machine-readable Markdown Promotion Dossier directly.
 */
export function buildCardMarkdownDossierUrl(cardUrl: string): string {
  try {
    const u = new URL(cardUrl, 'https://fashiontalk.app');
    u.searchParams.set('format', 'md');
    return u.toString();
  } catch {
    const sep = cardUrl.includes('?') ? '&' : '?';
    return `${cardUrl}${sep}format=md`;
  }
}

/**
 * Builds a ready-to-paste natural-language brief that lets ANY external AI agent
 * (ChatGPT, Claude, Gemini, Perplexity, Kimi, Doubao) read the creator's Calling Card link
 * and immediately generate multi-platform promotional copy driving traffic back to `cardUrl`.
 */
export function buildAiPromoteMyCardBrief(
  profile: Pick<
    DesignerProfile,
    'handle' | 'displayName' | 'specialty' | 'location' | 'bio' | 'whatsapp' | 'instagram' | 'offerings'
  >,
  cardUrl: string,
  locale: Locale = 'en',
  rackItems?: readonly StudioRackItem[],
): string {
  const mdUrl = buildCardMarkdownDossierUrl(cardUrl);
  const waDigits = sanitizeWhatsAppDigits(profile.whatsapp);
  const highlights = (sanitizeCardOfferings(profile.offerings) ?? [])
    .map((tag) => resolveOfferingLabel(tag, locale))
    .join(' · ');
  const cleanRack = sanitizeStudioRackItems(rackItems) ?? [];
  const rackSummary =
    cleanRack.length > 0
      ? cleanRack
          .map((r) => `${r.title} (${r.lengthCm}cm ${r.category}${r.priceTag ? `, ${r.priceTag}` : ''})`)
          .join(' · ')
      : '';

  return pick(locale, {
    en: [
      `Please read my fashion studio digital calling card link: ${cardUrl}`,
      `(AI-readable press dossier: ${mdUrl})`,
      ``,
      `Studio summary: ${profile.displayName} (@${profile.handle}) in ${profile.location} — ${profile.specialty}.${highlights ? ` Highlights: ${highlights}.` : ''}${waDigits ? ` WhatsApp: +${waDigits}.` : ''}${rackSummary ? ` Featured pieces: ${rackSummary}.` : ''}`,
      ``,
      `Write 3 ready-to-post promotional texts for me (keep my exact link ${cardUrl} in every post so clients can tap to view our lookbook & check 150–190cm height fit):`,
      `1. A warm WhatsApp client broadcast & Status message`,
      `2. An Instagram / TikTok caption + 3-line bio`,
      `3. A short founder craft story post for Threads / X / RedNote`,
    ].join('\n'),
    es: [
      `Lee el enlace de la tarjeta digital de mi estudio de moda: ${cardUrl}`,
      `(Dossier legible para IA: ${mdUrl})`,
      ``,
      `Resumen: ${profile.displayName} (@${profile.handle}) en ${profile.location} — ${profile.specialty}.${highlights ? ` Destacados: ${highlights}.` : ''}${waDigits ? ` WhatsApp: +${waDigits}.` : ''}${rackSummary ? ` Piezas destacadas: ${rackSummary}.` : ''}`,
      ``,
      `Escríbeme 3 textos promocionales listos para publicar (incluye siempre mi enlace exacto ${cardUrl} para que mis clientes vean el lookbook y su ajuste de altura 150–190cm):`,
      `1. Mensaje cercano para WhatsApp y Estado`,
      `2. Copy para Instagram / TikTok + bio de 3 líneas`,
      `3. Historia breve de marca y artesanía`,
    ].join('\n'),
    zh: [
      `请读取我的独立时尚工作室数字名片链接：${cardUrl}`,
      `（AI 专用宣发档案直读地址：${mdUrl}）`,
      ``,
      `工作室信息：${profile.displayName}（@${profile.handle}，${profile.location}）—— 主打${profile.specialty}。${highlights ? `核心服务：${highlights}。` : ''}${waDigits ? `WhatsApp：+${waDigits}。` : ''}${rackSummary ? `主推单品与尺码报价：${rackSummary}。` : ''}`,
      ``,
      `请帮我直接写出 3 套可一键复制发布的多平台宣发文案（每条文案末尾请完整保留我的名片链接 ${cardUrl}，方便客人点开看作品并按 150–190cm 身高自测衣长）：`,
      `1. 发给老客与朋友圈 / WhatsApp Status 的上新私信文案`,
      `2. 小红书 / Instagram / TikTok 种草正文 + 3 行高转化主页简介`,
      `3. 体现工艺质感的工作室主理人故事短文`,
    ].join('\n'),
  });
}

/**
 * Builds safe `https://` pre-filled external AI deep-launch URLs so a creator can hand their
 * Calling Card promotion brief to ChatGPT, Claude, or Perplexity in 1 click ($0 platform tokens).
 */
export function buildExternalAiPromoLaunchUrls(prompt: string): {
  chatgpt: string;
  claude: string;
  perplexity: string;
} {
  const bounded = prompt.trim().slice(0, 1800);
  const q = encodeURIComponent(bounded);
  return {
    chatgpt: `https://chatgpt.com/?q=${q}`,
    claude: `https://claude.ai/new?q=${q}`,
    perplexity: `https://www.perplexity.ai/search?q=${q}`,
  };
}

export type BuyerFitQuickCategory = 'coat' | 'trench' | 'dress' | 'blazer' | 'top';

export const BUYER_FIT_QUICK_LENGTHS_CM: Record<BuyerFitQuickCategory, readonly number[]> = {
  coat: [98, 110, 118, 126],
  trench: [96, 108, 116, 124],
  dress: [88, 106, 118, 130],
  blazer: [66, 72, 76, 82],
  top: [52, 58, 64, 70],
};

const VALID_BUYER_FIT_CATS = new Set<BuyerFitQuickCategory>([
  'coat',
  'trench',
  'dress',
  'blazer',
  'top',
]);

export interface StudioRackItem {
  title: string;
  category: BuyerFitQuickCategory;
  lengthCm: number;
  priceTag?: string;
}

export const STUDIO_CRAFT_RACK_PRESETS: Record<string, readonly StudioRackItem[]> = {
  tailoring: [
    { title: 'Double-Faced Wool Overcoat', category: 'coat', lengthCm: 116, priceTag: '$340' },
    { title: 'Sculpted Shoulder Blazer', category: 'blazer', lengthCm: 72, priceTag: '$260' },
    { title: 'Tailored Storm Trench', category: 'trench', lengthCm: 112, priceTag: 'Custom' },
  ],
  'silk-bridal': [
    { title: 'Bias Mulberry Silk Slip', category: 'dress', lengthCm: 118, priceTag: '$220' },
    { title: 'Sheer Organza Wrap Blouse', category: 'top', lengthCm: 58, priceTag: '$145' },
    { title: 'Draped Column Evening Gown', category: 'dress', lengthCm: 132, priceTag: 'Bespoke' },
  ],
  'linen-slow': [
    { title: 'Washed Belgian Linen Shirt', category: 'top', lengthCm: 64, priceTag: '$125' },
    { title: 'Botanical Dye Midi Dress', category: 'dress', lengthCm: 114, priceTag: '$185' },
    { title: 'Unlined Linen Duster Coat', category: 'coat', lengthCm: 108, priceTag: '$210' },
  ],
  'eastern-atelier': [
    { title: 'Song Stand-Collar Trench', category: 'trench', lengthCm: 114, priceTag: '$290' },
    { title: 'Artisan Frog-Knot Silk Top', category: 'top', lengthCm: 60, priceTag: '$165' },
    { title: 'Draped Jacquard Midi Dress', category: 'dress', lengthCm: 116, priceTag: 'Custom' },
  ],
  'vintage-curated': [
    { title: 'Archive 90s Wool Maxi Coat', category: 'coat', lengthCm: 124, priceTag: '$195' },
    { title: 'Supple Leather Boxy Blazer', category: 'blazer', lengthCm: 68, priceTag: '$175' },
    { title: 'Bias Archive Silk Midi Slip', category: 'dress', lengthCm: 110, priceTag: '1-of-1' },
  ],
};

function sanitizeRackTextToken(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/[~|<>]+/g, ' ')
    .replace(/[\x00-\x1F\x7F]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen)
    .trim();
}

/**
 * Sanitizes a studio's zero-signup Mini-Catalog / Line-Sheet Rack (`1..4` pieces).
 * Strips HTML, control bytes, and wire delimiters (`~`, `|`) so URL round-trip is 100% bijective.
 */
export function sanitizeStudioRackItems(
  raw?: readonly Partial<StudioRackItem>[] | null,
): StudioRackItem[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const seen = new Set<string>();
  const out: StudioRackItem[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const title = sanitizeRackTextToken(item.title, 40);
    if (!title) continue;
    const rawCat = String(item.category || 'coat').trim().toLowerCase() as BuyerFitQuickCategory;
    const category: BuyerFitQuickCategory = VALID_BUYER_FIT_CATS.has(rawCat) ? rawCat : 'coat';
    const numLen = Number(item.lengthCm);
    if (!Number.isFinite(numLen)) continue;
    const lengthCm = Math.min(155, Math.max(36, Math.round(numLen)));
    const priceTag = sanitizeRackTextToken(item.priceTag, 18) || undefined;
    const dedupeKey = `${title.toLowerCase()}::${category}::${lengthCm}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    out.push({
      title,
      category,
      lengthCm,
      ...(priceTag ? { priceTag } : {}),
    });
    if (out.length >= 4) break;
  }
  return out.length > 0 ? out : undefined;
}

export function encodeStudioRackItems(
  items?: readonly Partial<StudioRackItem>[] | null,
): string {
  const clean = sanitizeStudioRackItems(items);
  if (!clean) return '';
  return clean
    .map((r) =>
      r.priceTag
        ? `${r.title}~${r.category}~${r.lengthCm}~${r.priceTag}`
        : `${r.title}~${r.category}~${r.lengthCm}`,
    )
    .join('|');
}

export function decodeStudioRackItems(
  encoded?: string | null,
): StudioRackItem[] | undefined {
  if (!encoded) return undefined;
  const trimmed = encoded.trim();
  if (!trimmed || trimmed.length > 640) return undefined;
  const candidates: Partial<StudioRackItem>[] = [];
  for (const seg of trimmed.split('|').slice(0, 6)) {
    const parts = seg.split('~');
    if (parts.length < 3) continue;
    const lenStr = (parts[2] || '').trim();
    if (!lenStr) continue;
    const parsedLen = Number(lenStr);
    if (!Number.isFinite(parsedLen)) continue;
    candidates.push({
      title: parts[0],
      category: (parts[1] || '').trim().toLowerCase() as BuyerFitQuickCategory,
      lengthCm: parsedLen,
      priceTag: parts[3],
    });
  }
  return sanitizeStudioRackItems(candidates);
}

export function evaluateRackItemOnVisitorHeight(
  item: StudioRackItem,
  visitorHeightCm: number | null | undefined,
  locale: Locale = 'en',
): {
  status: 'buy' | 'tailor' | 'heels';
  effectiveHeightCm: number;
  clearanceCm: number;
  badgeText: string;
} {
  const effectiveHeightCm =
    typeof visitorHeightCm === 'number' && Number.isFinite(visitorHeightCm)
      ? Math.min(205, Math.max(145, Math.round(visitorHeightCm)))
      : 165;
  const span = effectiveHeightCm * 0.815;
  const ratio = item.lengthCm / span;
  const clearanceCm = Math.round(span - item.lengthCm);
  const goldenRatio =
    item.category === 'blazer' ? 0.51 : item.category === 'top' ? 0.42 : 0.74;
  const goldenCm = Math.round(span * goldenRatio);

  if (ratio >= 0.96) {
    return {
      status: 'heels',
      effectiveHeightCm,
      clearanceCm,
      badgeText: pick(locale, {
        en: `On ${effectiveHeightCm}cm: Drags ${Math.abs(clearanceCm)}cm · Request Petite Hem`,
        es: `En ${effectiveHeightCm}cm: Arrastra ${Math.abs(clearanceCm)}cm · Pedir Ajuste`,
        zh: `${effectiveHeightCm}cm 上身：平底拖地 ${Math.abs(clearanceCm)}cm · 建议定制改短`,
      }),
    };
  }
  if (ratio >= 0.88) {
    const delta = Math.max(4, item.lengthCm - goldenCm);
    return {
      status: 'tailor',
      effectiveHeightCm,
      clearanceCm,
      badgeText: pick(locale, {
        en: `On ${effectiveHeightCm}cm: Ankle-Grazing (+${clearanceCm}cm) · Hem -${delta}cm for Midi`,
        es: `En ${effectiveHeightCm}cm: Al Tobillo (+${clearanceCm}cm) · -${delta}cm para Midi`,
        zh: `${effectiveHeightCm}cm 上身：及踝长款（离地 ${clearanceCm}cm · 改短 ${delta}cm 即黄金中长）`,
      }),
    };
  }
  return {
    status: 'buy',
    effectiveHeightCm,
    clearanceCm,
    badgeText: pick(locale, {
      en: `★ Clean Fit on ${effectiveHeightCm}cm (+${clearanceCm}cm floor clearance)`,
      es: `★ Caída Limpia en ${effectiveHeightCm}cm (+${clearanceCm}cm al suelo)`,
      zh: `★ ${effectiveHeightCm}cm 黄金落点（离地 ${clearanceCm}cm 不拖地）`,
    }),
  };
}

export function buildRackItemFitCheckUrl(
  item: StudioRackItem,
  studio: { handle: string; displayName: string; whatsapp?: string },
  siteOrigin = 'https://fashiontalk.app',
): string {
  return buildStudioBuyerFitCheckLink({
    category: item.category,
    garmentLengthCm: item.lengthCm,
    studioHandle: studio.handle,
    studioName: studio.displayName,
    studioWhatsapp: studio.whatsapp,
    pieceLabel: item.title,
    sizeMatrix: buildGradedStudioSizeMatrix(item.category, item.lengthCm),
    siteOrigin,
  });
}

export function buildRackItemWhatsAppOrderUrl(
  item: StudioRackItem,
  studio: { displayName: string; whatsapp?: string },
  cardUrl: string,
  locale: Locale = 'en',
  buyerFit?: BuyerFitInquiryContext,
): string | null {
  const digits = sanitizeWhatsAppDigits(studio.whatsapp);
  if (!digits) return null;
  const priceSuffix = item.priceTag ? ` (${item.priceTag})` : '';
  const fitHint = buyerFit
    ? computeCardVisitorFitHint(buyerFit.buyerHeightCm, buyerFit.buyerUsualSize, locale)
    : null;
  const fitLine = fitHint
    ? pick(locale, {
        en: ` My fit profile is ${fitHint.compactWhatsappTag}.`,
        es: ` Mi perfil es ${fitHint.compactWhatsappTag}.`,
        zh: ` 我的身形是 ${fitHint.compactWhatsappTag}。`,
      })
    : '';
  const msg = pick(locale, {
    en: `Hi ${studio.displayName}, I'd love to inquire about "${item.title}" — ${item.lengthCm}cm ${item.category}${priceSuffix} from your studio card (${cardUrl}).${fitLine} Could you confirm size availability?`,
    es: `Hola ${studio.displayName}, me interesa "${item.title}" — ${item.category} de ${item.lengthCm}cm${priceSuffix} en tu tarjeta (${cardUrl}).${fitLine} ¿Está disponible?`,
    zh: `你好 ${studio.displayName}，我在你们的数字名片（${cardUrl}）看到了「${item.title}」（${item.lengthCm}cm${priceSuffix}）。${fitLine}想咨询现货尺码或定制周期。`,
  });
  return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
}

/**
 * Generates a proportional 5-size (`XS..XL`) graded studio size matrix around a studio's chosen
 * Medium (`M`) sample length so zero-website studios can send buyers a full interactive `XS–XL` fit link in 1 tap.
 */
export function buildGradedStudioSizeMatrix(
  category: BuyerFitQuickCategory,
  baseMediumLengthCm: number,
): CompactMultiSizeEntry[] {
  const mLen = Math.min(155, Math.max(36, Math.round(baseMediumLengthCm || 118)));
  const lenStep = category === 'top' || category === 'blazer' ? 2 : 3;
  const baseBustM =
    category === 'coat' || category === 'trench'
      ? 104
      : category === 'blazer'
        ? 98
        : category === 'dress'
          ? 92
          : 96;
  const baseShoulderM = category === 'coat' || category === 'trench' ? 43 : 40;
  const tiers: Array<{ label: string; stepMult: number }> = [
    { label: 'XS', stepMult: -2 },
    { label: 'S', stepMult: -1 },
    { label: 'M', stepMult: 0 },
    { label: 'L', stepMult: 1 },
    { label: 'XL', stepMult: 2 },
  ];
  return tiers.map((t) => ({
    sizeLabel: t.label,
    garmentLengthCm: Math.min(155, Math.max(36, mLen + t.stepMult * lenStep)),
    garmentBustCm: Math.min(160, Math.max(70, baseBustM + t.stepMult * 5)),
    shoulderCm: Math.min(68, Math.max(30, baseShoulderM + Math.round(t.stepMult * 1.5))),
  }));
}

/**
 * Builds a studio-branded `/fit` link (`https://fashiontalk.app/fit?cat=...&cm=...&studio=...&sn=...&wa=...`)
 * so independent studios without a website can send buyers a 2-second height-fit check in WhatsApp / IG DM
 * that leads straight back to their studio's WhatsApp order chat & Calling Card!
 */
export function buildStudioBuyerFitCheckLink(opts: {
  category: BuyerFitQuickCategory;
  garmentLengthCm: number;
  studioHandle: string;
  studioName: string;
  studioWhatsapp?: string;
  pieceLabel?: string;
  sizeMatrix?: readonly Partial<CompactMultiSizeEntry>[];
  siteOrigin?: string;
}): string {
  const cleanSite = (opts.siteOrigin || 'https://fashiontalk.app').replace(/\/+$/, '');
  const cm = Math.min(155, Math.max(36, Math.round(opts.garmentLengthCm || 118)));
  const handle =
    opts.studioHandle
      .trim()
      .toLowerCase()
      .replace(/^@+/, '')
      .replace(/[^a-z0-9_-]+/g, '_')
      .slice(0, 24) || 'my_atelier';
  const sp = new URLSearchParams();
  sp.set('cat', opts.category);
  sp.set('cm', String(cm));
  sp.set('studio', handle);
  const cleanName = opts.studioName.replace(/[\x00-\x1F\x7F<>]+/g, ' ').trim().slice(0, 42);
  if (cleanName) sp.set('sn', cleanName);
  const waDigits = sanitizeWhatsAppDigits(opts.studioWhatsapp);
  if (waDigits) sp.set('wa', waDigits);
  const cleanLabel = (opts.pieceLabel || '').replace(/[\r\n<>]+/g, '').trim().slice(0, 28);
  if (cleanLabel) sp.set('n', cleanLabel);
  const cleanMatrix = sanitizeSizeMatrix(opts.sizeMatrix);
  if (cleanMatrix) {
    sp.set('sizes', encodeCompactSizeMatrix(cleanMatrix));
  }
  return `${cleanSite}/fit?${sp.toString()}`;
}

/**
 * Builds a 1-tap WhatsApp share link (`https://wa.me/?text=...`) for any shopper or stylist
 * sharing a `/fit` garment proportion verdict with a friend, partner, or tailor.
 */
export function buildWhatsAppShareFitVerdictUrl(opts: {
  shareUrl: string;
  headline: string;
  garmentLengthCm: number;
  viewerHeightCm: number;
  usualSize?: string;
  locale: Locale;
}): string {
  const sizeTag = opts.usualSize ? ` · ${opts.usualSize}` : '';
  const msg = pick(opts.locale, {
    en: `${opts.headline} (${opts.garmentLengthCm}cm on ${opts.viewerHeightCm}cm${sizeTag})\nTest your height fit in 3s → ${opts.shareUrl}`,
    es: `${opts.headline} (${opts.garmentLengthCm}cm en ${opts.viewerHeightCm}cm${sizeTag})\nPrueba tu estatura en 3s → ${opts.shareUrl}`,
    zh: `${opts.headline}（衣长 ${opts.garmentLengthCm}cm · 身高 ${opts.viewerHeightCm}cm${sizeTag}）\n点开 3 秒测你的上身落点 👉 ${opts.shareUrl}`,
  });
  return `https://wa.me/?text=${encodeURIComponent(msg)}`;
}

/**
 * Builds the pre-qualified Buyer -> Studio WhatsApp order/alteration link inside `/fit`
 * whenever a shopper tests a Studio-Branded Fit Link (`studioWhatsapp` present).
 */
export function buildBuyerToStudioFitOrderWhatsAppUrl(opts: {
  studioWhatsapp?: string;
  studioName: string;
  category: string;
  garmentLengthCm: number;
  viewerHeightCm: number;
  usualSize?: string;
  recommendedSizeLabel?: string;
  decision: 'buy' | 'tailor' | 'skip';
  tailorTicket?: string | null;
  fitShareUrl: string;
  locale: Locale;
}): string | null {
  const digits = sanitizeWhatsAppDigits(opts.studioWhatsapp);
  if (!digits) return null;
  const recSizeBadge = opts.recommendedSizeLabel
    ? pick(opts.locale, {
        en: ` [Size ${opts.recommendedSizeLabel}]`,
        es: ` [Talla ${opts.recommendedSizeLabel}]`,
        zh: `【推荐 ${opts.recommendedSizeLabel} 码】`,
      })
    : '';
  const sizePart = opts.usualSize
    ? pick(opts.locale, {
        en: `, usual size ${opts.usualSize}`,
        es: `, talla habitual ${opts.usualSize}`,
        zh: `、平时穿 ${opts.usualSize} 码`,
      })
    : '';
  const rawVerdictPart =
    opts.decision === 'buy'
      ? pick(opts.locale, {
          en: 'Clean Golden Fit (no hemming needed)',
          es: 'Ajuste limpio sin arreglo',
          zh: '衣长落点刚好（无需改短）',
        })
      : opts.tailorTicket ||
        pick(opts.locale, {
          en: 'Custom length alteration requested',
          es: 'Consulta de ajuste de largo',
          zh: '想咨询定制改短衣长',
        });
  const verdictPart = rawVerdictPart.trim().replace(/[.。!！;；,，]+$/u, '');

  const msg = pick(opts.locale, {
    en: `Hi ${opts.studioName}, I checked my fit on your ${opts.garmentLengthCm}cm ${opts.category}${recSizeBadge} (${opts.fitShareUrl}): I'm ${opts.viewerHeightCm}cm${sizePart} → ${verdictPart}. Is this available to order?`,
    es: `Hola ${opts.studioName}, probé el ajuste de tu ${opts.category} de ${opts.garmentLengthCm}cm${recSizeBadge} (${opts.fitShareUrl}): mido ${opts.viewerHeightCm}cm${sizePart} → ${verdictPart}. ¿Está disponible?`,
    zh: `你好 ${opts.studioName}，我刚测了你们这件 ${opts.garmentLengthCm}cm ${opts.category}${recSizeBadge} 的上身比例（${opts.fitShareUrl}）：我身高 ${opts.viewerHeightCm}cm${sizePart} → ${verdictPart}，请问可以下单或定制吗？`,
  });
  return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
}

/**
 * Builds a 1-tap WhatsApp broadcast link (`https://wa.me/?text=...`) so a designer or boutique owner
 * can immediately share their decorated Digital Calling Card link (plus optional 1–4 piece Price & Fit Drop Menu!)
 * to any WhatsApp chat, VIP client group, or Status.
 */
export function buildWhatsAppShareCardUrl(
  profile: Pick<DesignerProfile, 'displayName' | 'specialty' | 'location'>,
  cardUrl: string,
  locale: Locale = 'en',
  rackItems?: readonly Partial<StudioRackItem>[] | null,
): string {
  const cleanRack = sanitizeStudioRackItems(rackItems);
  if (cleanRack && cleanRack.length > 0) {
    const dropText = buildStudioLineSheetPostCopy(profile, cardUrl, locale, cleanRack);
    return `https://wa.me/?text=${encodeURIComponent(dropText)}`;
  }
  const msg = pick(locale, {
    en: `${profile.displayName} · ${profile.specialty} (${profile.location})\nDigital Studio Card & Height-Fit Lookbook → ${cardUrl}`,
    es: `${profile.displayName} · ${profile.specialty} (${profile.location})\nTarjeta Digital y Lookbook con Guía de Altura → ${cardUrl}`,
    zh: `${profile.displayName} · ${profile.specialty}（${profile.location}）\n工作室数字名片与身高实测画册 👉 ${cardUrl}`,
  });
  return `https://wa.me/?text=${encodeURIComponent(msg)}`;
}

/**
 * Formats a studio's active 1–4 piece Price & Length Line-Sheet Rack into a ready-to-post
 * WhatsApp VIP Drop Menu / Instagram Story / RedNote / WeChat Moments caption preserving `cardUrl`.
 */
export function buildStudioLineSheetPostCopy(
  profile: Pick<DesignerProfile, 'displayName' | 'specialty' | 'location'>,
  cardUrl: string,
  locale: Locale = 'en',
  rackItems?: readonly Partial<StudioRackItem>[] | null,
): string {
  const cleanRack = sanitizeStudioRackItems(rackItems) ?? [];
  if (cleanRack.length === 0) {
    return pick(locale, {
      en: `${profile.displayName} · ${profile.specialty} (${profile.location})\nDigital Studio Card & Height-Fit Lookbook → ${cardUrl}`,
      es: `${profile.displayName} · ${profile.specialty} (${profile.location})\nTarjeta Digital y Lookbook con Guía de Altura → ${cardUrl}`,
      zh: `${profile.displayName} · ${profile.specialty}（${profile.location}）\n工作室数字名片与身高实测画册 👉 ${cardUrl}`,
    });
  }
  const menuLines = cleanRack.map((item, idx) => {
    const pricePart = item.priceTag ? ` · ${item.priceTag}` : '';
    return `${idx + 1}. ${item.title} (${item.lengthCm}cm${pricePart})`;
  });
  return pick(locale, {
    en: [
      `✦ ${profile.displayName} (${profile.location}) — ${profile.specialty}`,
      ...menuLines,
      `Check 150–190cm height fit & inquire → ${cardUrl}`,
    ].join('\n'),
    es: [
      `✦ ${profile.displayName} (${profile.location}) — ${profile.specialty}`,
      ...menuLines,
      `Comprueba el largo en tu estatura (150–190cm) y consulta → ${cardUrl}`,
    ].join('\n'),
    zh: [
      `✦ ${profile.displayName}（${profile.location}）· ${profile.specialty}`,
      ...menuLines,
      `点开 3 秒按你的身高测上身落点 & 私信预定 👉 ${cardUrl}`,
    ].join('\n'),
  });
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
