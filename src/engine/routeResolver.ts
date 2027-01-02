import { pick } from '../data/i18n';
import { Locale } from '../types/fashion';
import {
  BestieDuelSpec,
  CapsuleSpec,
  FitPassportSpec,
  hasPlainDesignQueryInSearch,
  parseCapsuleSpecFromSearch,
  parseDuelSpecFromSearch,
  parseFitPassportFromSearch,
  parseStoreFitSpecFromSearch,
  peekCardPreviewHandle,
  peekPlainCardHandleFromSearch,
  StoreFitSpec,
} from './urlSpecCodecs';

export type QuickstartTab = 'preview' | 'use' | 'deploy';

export type ResolvedAppRoute =
  | { kind: 'explore' }
  | { kind: 'studios' }
  | { kind: 'saved' }
  | { kind: 'protocol' }
  | { kind: 'support' }
  | { kind: 'demo' }
  | { kind: 'twin'; friendSpec?: FitPassportSpec }
  | { kind: 'store-fit'; spec?: StoreFitSpec }
  | { kind: 'capsule'; spec?: CapsuleSpec }
  | { kind: 'duel'; spec?: BestieDuelSpec }
  | { kind: 'quickstart'; tab: QuickstartTab }
  | { kind: 'ai-design'; search: string }
  | {
      kind: 'designer-card';
      handle: string;
      previewToken?: string;
      plainCardSearch?: string;
      marketingPreview?: boolean;
    }
  | { kind: 'look'; slug: string }
  | { kind: 'embed'; slug: string }
  | { kind: 'unknown'; rawPath: string };

/**
 * Fault-tolerant URL & deep-link router:
 * Gracefully normalizes uppercase characters, trailing slashes, `@` prefixes,
 * friendly route aliases (/studios, /saved, /studio/:handle, /piece/:slug),
 * and malformed paths so shared links from TikTok, X, Instagram, or AI agents NEVER dead-end!
 */
export function resolveFaultTolerantRoute(
  pathname: string,
  search = '',
  subdomainHandle?: string | null,
): ResolvedAppRoute {
  if (subdomainHandle) {
    const cleanSub = subdomainHandle
      .trim()
      .toLowerCase()
      .replace(/^@+/, '')
      .replace(/[^a-z0-9_-]+/g, '');
    if (cleanSub.length >= 2) {
      return { kind: 'designer-card', handle: cleanSub.slice(0, 24) };
    }
  }

  let decodedPath = pathname || '/';
  try {
    decodedPath = decodeURIComponent(pathname || '/');
  } catch {
    decodedPath = pathname || '/';
  }
  const cleanPath = decodedPath.trim().replace(/\/+$/, '') || '/';
  const lower = cleanPath.toLowerCase();

  // Query param fallbacks (?view=designers, ?studio=lin_atelier, ?look=ft-001..., ?c=<previewToken> or plain AI ?card=1&name=...)
  const sp = new URLSearchParams(search || '');
  const rawCardParam = sp.get('card')?.trim();
  const isPlainCardFlag =
    rawCardParam === '1' || rawCardParam === 'new' || rawCardParam === 'true';
  const qPreviewToken =
    sp.get('c')?.trim() || (!isPlainCardFlag ? rawCardParam : undefined) || undefined;
  const qMarketingFlag =
    Boolean(qPreviewToken) ||
    isPlainCardFlag ||
    sp.get('preview') === '1' ||
    sp.get('marketing') === '1' ||
    sp.get('kit') === 'marketing';

  // Universal Plain-URL AI Tool Calling Card Builder (/@handle?card=1&..., /?card=1&name=..., or /card/new?name=...)
  if (lower === '/card/new' || isPlainCardFlag) {
    const pathHandleMatch = cleanPath.match(
      /^\/(?:preview\/@?|card-preview\/@?|@|studio\/@?|designer\/@?|atelier\/@?|cards?\/@?)([a-zA-Z0-9_.-]{2,32})$/i,
    );
    const pathHandleHint =
      pathHandleMatch && lower !== '/card/new' ? pathHandleMatch[1] : undefined;
    const normalizedSearch =
      lower === '/card/new' && !isPlainCardFlag
        ? `${search ? `${search}&` : '?'}card=1`
        : search;
    const plainHandle =
      peekPlainCardHandleFromSearch(normalizedSearch, pathHandleHint) || 'my_atelier';
    return {
      kind: 'designer-card',
      handle: plainHandle,
      plainCardSearch: normalizedSearch,
      marketingPreview: false,
    };
  }

  // Universal Plain-URL AI Tool Garment Design Builder (/?design=1&title=... or /design/new?title=...)
  if (lower === '/design/new' || hasPlainDesignQueryInSearch(search)) {
    return {
      kind: 'ai-design',
      search:
        lower === '/design/new' && !hasPlainDesignQueryInSearch(search)
          ? `${search ? `${search}&` : '?'}design=1`
          : search,
    };
  }

  // Shareable Calling Card Preview routes: /preview/@:handle?c=..., /preview/:handle, /card-preview?c=...
  const previewCardMatch = cleanPath.match(/^\/(?:preview|card-preview)\/@?([a-zA-Z0-9_.-]{2,32})$/i);
  if (previewCardMatch) {
    const normalizedPreviewHandle = previewCardMatch[1]
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 24);
    if (normalizedPreviewHandle.length >= 2) {
      return {
        kind: 'designer-card',
        handle: normalizedPreviewHandle,
        previewToken: qPreviewToken,
        marketingPreview: true,
      };
    }
  }

  if ((lower === '/preview' || lower === '/card-preview') && qPreviewToken) {
    const peekedHandle = peekCardPreviewHandle(qPreviewToken);
    if (peekedHandle) {
      return {
        kind: 'designer-card',
        handle: peekedHandle,
        previewToken: qPreviewToken,
        marketingPreview: true,
      };
    }
  }

  // Explicit first-class tool & embed pathnames take strict precedence over root `?studio=` / `?look=` fallbacks (`Bug B73` / `C58`)
  if (lower === '/demo' || lower === '/tour' || lower === '/video') {
    return { kind: 'demo' };
  }
  if (lower === '/twin' || lower === '/passport' || lower === '/fit-id' || lower === '/fit-passport') {
    return { kind: 'twin', friendSpec: parseFitPassportFromSearch(search) ?? undefined };
  }
  if (lower === '/fit' || lower === '/fit-check' || lower === '/will-it-fit') {
    return { kind: 'store-fit', spec: parseStoreFitSpecFromSearch(search) ?? undefined };
  }
  if (lower === '/capsule' || lower === '/pack' || lower === '/wardrobe') {
    return { kind: 'capsule', spec: parseCapsuleSpecFromSearch(search) ?? undefined };
  }
  if (lower === '/duel' || lower === '/vs' || lower === '/compare-height') {
    return { kind: 'duel', spec: parseDuelSpecFromSearch(search) ?? undefined };
  }

  const embedMatch = cleanPath.match(/^\/embed\/(?:look\/)?([a-zA-Z0-9_-]{2,90})$/i);
  if (embedMatch) {
    return { kind: 'embed', slug: embedMatch[1].toLowerCase() };
  }

  if (lower === '/' || lower === '/explore' || lower === '/gallery' || lower === '/home') {
    const qView = sp.get('view')?.toLowerCase();
    if (qView === 'twin' || qView === 'passport' || sp.get('twin') === '1') {
      return { kind: 'twin', friendSpec: parseFitPassportFromSearch(search) ?? undefined };
    }
    if (qView === 'fit' || qView === 'fit-check' || sp.get('fit') === '1') {
      return { kind: 'store-fit', spec: parseStoreFitSpecFromSearch(search) ?? undefined };
    }
    if (qView === 'capsule' || qView === 'pack' || sp.get('capsule') === '1') {
      return { kind: 'capsule', spec: parseCapsuleSpecFromSearch(search) ?? undefined };
    }
    if (qView === 'duel' || qView === 'vs' || sp.get('duel') === '1') {
      return { kind: 'duel', spec: parseDuelSpecFromSearch(search) ?? undefined };
    }
    if (qPreviewToken) {
      const peekedHandle = peekCardPreviewHandle(qPreviewToken);
      if (peekedHandle) {
        return {
          kind: 'designer-card',
          handle: peekedHandle,
          previewToken: qPreviewToken,
          marketingPreview: true,
        };
      }
    }
    const qLookRoot = sp.get('look')?.trim();
    if (qLookRoot && /^[a-zA-Z0-9_-]{2,80}$/.test(qLookRoot)) {
      return { kind: 'look', slug: qLookRoot.toLowerCase() };
    }
    const qStudioRoot = (sp.get('studio') || sp.get('designer') || sp.get('handle'))?.trim();
    if (qStudioRoot) {
      const h = qStudioRoot.toLowerCase().replace(/^@+/, '').replace(/[^a-z0-9_-]+/g, '');
      if (h.length >= 2) {
        return {
          kind: 'designer-card',
          handle: h.slice(0, 24),
          previewToken: qPreviewToken,
          marketingPreview: qMarketingFlag || undefined,
        };
      }
    }
    if (qView === 'designers' || qView === 'studios') return { kind: 'studios' };
    if (qView === 'closet' || qView === 'saved') return { kind: 'saved' };
    if (qView === 'protocol' || qView === 'mcp') return { kind: 'protocol' };
    if (qView === 'support' || qView === 'donate') return { kind: 'support' };
    if (qView === 'demo' || qView === 'tour' || qView === 'video') return { kind: 'demo' };
    if (qView === 'start' || qView === 'quickstart' || qView === 'preview' || qView === 'deploy') {
      return {
        kind: 'quickstart',
        tab: qView === 'deploy' ? 'deploy' : qView === 'start' ? 'use' : 'preview',
      };
    }
    return { kind: 'explore' };
  }

  const qLook = sp.get('look')?.trim();
  if (qLook && /^[a-zA-Z0-9_-]{2,80}$/.test(qLook)) {
    return { kind: 'look', slug: qLook.toLowerCase() };
  }
  const qStudio = (sp.get('studio') || sp.get('designer') || sp.get('handle'))?.trim();
  if (qStudio) {
    const h = qStudio.toLowerCase().replace(/^@+/, '').replace(/[^a-z0-9_-]+/g, '');
    if (h.length >= 2) {
      return {
        kind: 'designer-card',
        handle: h.slice(0, 24),
        previewToken: qPreviewToken,
        marketingPreview: qMarketingFlag || undefined,
      };
    }
  }

  if (
    lower === '/start' ||
    lower === '/quickstart' ||
    lower === '/launch' ||
    lower === '/preview' ||
    lower === '/card-preview' ||
    lower === '/deploy'
  ) {
    const rawTab = sp.get('tab')?.toLowerCase();
    const tab: QuickstartTab =
      rawTab === 'use' || rawTab === 'deploy' || rawTab === 'preview'
        ? rawTab
        : lower === '/deploy'
          ? 'deploy'
          : lower === '/preview' || lower === '/card-preview'
            ? 'preview'
            : 'preview';
    return { kind: 'quickstart', tab };
  }

  if (lower === '/studios' || lower === '/designers' || lower === '/ateliers') {
    return { kind: 'studios' };
  }
  if (lower === '/saved' || lower === '/closet' || lower === '/my-designs' || lower === '/archive') {
    return { kind: 'saved' };
  }
  if (lower === '/protocol' || lower === '/mcp' || lower === '/api-docs' || lower === '/developers') {
    return { kind: 'protocol' };
  }
  if (lower === '/support' || lower === '/donate' || lower === '/patron') {
    return { kind: 'support' };
  }

  // Designer Calling Card aliases (forward- & backward-compatible):
  // /@handle, /studio/handle, /designer/handle, /atelier/handle, /u/handle, /card/handle, /cards/handle, /profile/handle, /creator/handle, /brand/handle
  const cardMatch = cleanPath.match(
    /^\/(?:@|studio\/@?|designer\/@?|atelier\/@?|u\/@?|cards?\/@?|profile\/@?|creator\/@?|brand\/@?)([a-zA-Z0-9_.-]{2,32})$/i,
  );
  if (cardMatch) {
    const normalizedHandle = cardMatch[1]
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 24);
    if (normalizedHandle.length >= 2) {
      return {
        kind: 'designer-card',
        handle: normalizedHandle,
        previewToken: qPreviewToken,
        marketingPreview: qMarketingFlag || undefined,
      };
    }
  }

  // Garment Permalink aliases: /look/:slug, /looks/:slug (excluding .jpg/.png), /design/:slug, /piece/:slug
  if (!/\.(jpg|jpeg|png|webp|svg|json|txt|js|css|ico)$/i.test(cleanPath)) {
    const lookMatch = cleanPath.match(
      /^\/(?:look|looks|design|piece|garment)\/([a-zA-Z0-9_-]{2,96})$/i,
    );
    if (lookMatch) {
      return { kind: 'look', slug: lookMatch[1].toLowerCase() };
    }
  }

  return { kind: 'unknown', rawPath: cleanPath };
}

/**
 * Sanitizes user-supplied external links on Calling Cards (blocks javascript:/data: XSS,
 * enforces https://, and cleans social handles).
 */
export function sanitizeExternalHref(raw?: string | null, socialBase?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) return null;

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.toString();
      }
    } catch {
      return null;
    }
    return null;
  }

  if (socialBase) {
    const handle = trimmed
      .replace(/^@+/, '')
      .replace(/^\/+|\/+$/g, '')
      .split(/[/?#]/)[0];
    return handle ? `${socialBase}${encodeURIComponent(handle)}` : null;
  }

  if (/^[a-zA-Z0-9][a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(\/.*)?$/.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return null;
}

/**
 * Pure deterministic browser tab `<title>` resolver across all SPA views & modal states.
 * Guarantees `document.title` never stays stale after navigating away from `/@handle` or `/look/:slug`!
 */
export function resolveDocumentTitle(
  state: {
    view: 'stage' | 'designers' | 'designer-card' | 'closet' | 'protocol';
    designerHandle?: string | null;
    designerDisplayName?: string | null;
    studioLookTitle?: string | null;
    studioIssueCode?: string | null;
    fitPassportOpen?: boolean;
    storeFitOpen?: boolean;
    capsuleOpen?: boolean;
    duelOpen?: boolean;
  },
  locale: Locale = 'en',
): string {
  if (state.duelOpen) {
    return pick(locale, {
      en: 'Bestie Height Duel (/duel) · FASHION TALK',
      es: 'Duelo de Estatura con Amigas (/duel) · FASHION TALK',
      zh: '闺蜜同款身高差落点PK (/duel) · FASHION TALK',
    });
  }
  if (state.capsuleOpen) {
    return pick(locale, {
      en: 'Height × City 3-Piece Capsule (/capsule) · FASHION TALK',
      es: 'Cápsula 3 Piezas Altura × Clima (/capsule) · FASHION TALK',
      zh: '身高 × 城市三件套胶囊衣橱 (/capsule) · FASHION TALK',
    });
  }
  if (state.storeFitOpen) {
    return pick(locale, {
      en: 'Any-Store Fit Verdict (/fit) · FASHION TALK',
      es: 'Veredicto Universal de Talla (/fit) · FASHION TALK',
      zh: '全网网购衣长防踩雷实测 (/fit) · FASHION TALK',
    });
  }
  if (state.fitPassportOpen) {
    return pick(locale, {
      en: 'Golden Garment Length Passport (/twin) · FASHION TALK',
      es: 'Pasaporte de Largos Ideales (/twin) · FASHION TALK',
      zh: '10 秒黄金衣长护照 (/twin) · FASHION TALK',
    });
  }
  if (state.view === 'designer-card' && state.designerHandle) {
    const clean = state.designerHandle.replace(/^@+/, '');
    const display = state.designerDisplayName?.trim();
    return display
      ? `${display} (@${clean}) · FASHION TALK Atelier`
      : `@${clean} · FASHION TALK Atelier`;
  }
  if (state.view === 'designers') {
    return pick(locale, {
      en: 'Independent Studios & Sample Rooms · FASHION TALK',
      es: 'Estudios Independientes y Talleres · FASHION TALK',
      zh: '独立设计师名录与低起订样衣房 · FASHION TALK',
    });
  }
  if (state.view === 'closet') {
    return pick(locale, {
      en: 'My Saved & Remixed Designs · FASHION TALK',
      es: 'Mis Diseños Guardados · FASHION TALK',
      zh: '我的设计与胶囊档案 · FASHION TALK',
    });
  }
  if (state.view === 'protocol') {
    return pick(locale, {
      en: 'Open Garment DNA & 12-Tool MCP Protocol · FASHION TALK',
      es: 'Protocolo Abierto Garment DNA y MCP · FASHION TALK',
      zh: '开源服装 DNA 与 12 工具 MCP 协议 · FASHION TALK',
    });
  }
  if (state.studioLookTitle) {
    const code = state.studioIssueCode ? ` (${state.studioIssueCode})` : '';
    return `${state.studioLookTitle}${code} · FASHION TALK`;
  }
  return pick(locale, {
    en: 'FASHION TALK — Explore, Redesign & Iterate Fashion',
    es: 'FASHION TALK — Explora, Mide y Rediseña Moda',
    zh: 'FASHION TALK — 实测真实身高衣长、独立工作室名片与自带 AI 改款',
  });
}
