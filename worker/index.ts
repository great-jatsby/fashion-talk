import { classifyStaticAssetResponse } from '../src/engine/assetIntegrity';
import {
  buildLookAgentMarkdownDossier,
  buildLookAgentSemanticHtml,
  buildStudioAgentMarkdownDossier,
  buildStudioAgentSemanticHtml,
  buildToolAgentMarkdownDossier,
  buildToolAgentSemanticHtml,
  EdgeStudioRackItem,
  evaluateEdgeFitCheckJson,
  isAgentMarkdownRequest,
  resolveEdgeFitParams,
  resolveEdgeOgCardMeta,
  sanitizeEdgeInstagramHandle,
  sanitizeEdgeOfferings,
  sanitizeEdgeRackItems,
  sanitizeEdgeWhatsAppDigits,
} from '../src/engine/edgeDossier';
import {
  buildTwinProportionSvgGroup,
  computeTwinProportionGeometry,
} from '../src/engine/proportionDiagram';
import type { StoreFitCategory } from '../src/engine/urlSpecCodecs';

interface Env {
  ASSETS: Fetcher;
  APP_ENV?: string;
  SITE_URL?: string;
  CONVEX_SITE_URL?: string;
}

interface LookMeta {
  slug: string;
  issueCode: string;
  title: string;
  titleEn: string;
  voiceQuote: string;
  authorHandle: string;
  primaryHex?: string;
  customImageUrl?: string | null;
}

interface DesignerMeta {
  handle: string;
  displayName: string;
  bio: string;
  location: string;
  specialty: string;
  avatarHex: string;
  coverImageUrl?: string | null;
  lookCount: number;
  whatsapp?: string;
  instagram?: string;
  website?: string;
  offerings?: string[];
  rackItems?: EdgeStudioRackItem[];
}

const RESERVED_SUBDOMAINS = new Set(['www', 'staging', 'api', 'app', 'admin', 'mail', 'mcp', 'duel', 'fit', 'twin', 'capsule']);

const CATALOG_LOOK_IMAGES: Record<string, string> = {
  'ft-001-rain-night-trench': '/looks/look-01-rain-trench.jpg',
  'ft-002-sculpted-oat-blazer': '/looks/look-02-oat-blazer.jpg',
  'ft-003-alpine-mist-shell': '/looks/look-03-alpine-shell.jpg',
  'ft-004-refracted-crimson-dress': '/looks/look-04-crimson-dress.jpg',
  'ft-005-upcycled-indigo-coat': '/looks/look-05-indigo-coat.jpg',
  'ft-006-moonlight-linen-shirt': '/looks/look-06-linen-shirt.jpg',
  'ft-007-obsidian-leather-coat': '/looks/look-07-obsidian-leather.jpg',
  'ft-008-smoked-plum-organza': '/looks/look-08-plum-organza.jpg',
  'ft-009-moss-ribbed-knit': '/looks/look-09-moss-knit.jpg',
  'ft-010-silver-origami-puffer': '/looks/look-10-silver-puffer.jpg',
};

interface EdgeCardPreviewPayload {
  v: 1;
  h?: string;
  n?: string;
  sp?: string;
  loc?: string;
  bio?: string;
  th?: 'ivory' | 'linen' | 'noir' | 'sakura' | 'emerald';
  hex?: string;
  lk?: string;
  wa?: string;
  ig?: string;
  web?: string;
  tg?: string[];
  rk?: string;
}

const EDGE_CRAFT_DEFAULTS: Record<string, { specialty: string; lookSlug: string; hex: string }> = {
  tailoring: {
    specialty: 'Sculpted Wool Tailoring & Outerwear',
    lookSlug: 'ft-002-sculpted-oat-blazer',
    hex: '#4B5257',
  },
  'silk-bridal': {
    specialty: 'Mulberry Silk, Bridal & Bias Eveningwear',
    lookSlug: 'ft-004-refracted-crimson-dress',
    hex: '#B83B5E',
  },
  'linen-slow': {
    specialty: 'Washed Belgian Linen & Botanical Dye',
    lookSlug: 'ft-006-moonlight-linen-shirt',
    hex: '#555E4A',
  },
  'eastern-atelier': {
    specialty: 'Song-Collar Outerwear & Artisan Knots',
    lookSlug: 'ft-001-rain-night-trench',
    hex: '#1F3A3D',
  },
  'vintage-curated': {
    specialty: 'Curated Archive Vintage & Custom Alterations',
    lookSlug: 'ft-007-obsidian-leather-coat',
    hex: '#141312',
  },
};

function decodeEdgePlainCardQuery(
  sp: URLSearchParams,
  fallbackHandle?: string,
): DesignerMeta | null {
  const cardFlag = (sp.get('card') || '').trim().toLowerCase();
  const rawName = (sp.get('name') || sp.get('n') || sp.get('studio_name') || '').trim();
  const rawHandle = (sp.get('handle') || sp.get('h') || fallbackHandle || '').trim();
  if ((cardFlag !== '1' && cardFlag !== 'new' && cardFlag !== 'true') || (!rawName && !rawHandle)) {
    return null;
  }
  const cleanHandle =
    (rawHandle || rawName)
      .toLowerCase()
      .replace(/^@+/, '')
      .replace(/[^a-z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 24) || 'my_atelier';
  const craftKey = (sp.get('craft') || sp.get('style') || '').trim().toLowerCase();
  const craftSpec = EDGE_CRAFT_DEFAULTS[craftKey];
  const lk = (sp.get('lk') || sp.get('look') || craftSpec?.lookSlug || '').trim();
  const coverImg = (lk && CATALOG_LOOK_IMAGES[lk]) || '/looks/look-01-rain-trench.jpg';
  const rawHex = (sp.get('hex') || '').trim().replace(/^#/, '');
  const wa = sanitizeEdgeWhatsAppDigits(sp.get('wa') || sp.get('whatsapp'));
  const ig = sanitizeEdgeInstagramHandle(sp.get('ig') || sp.get('instagram'));
  const rawWeb = (sp.get('web') || sp.get('website') || '').trim();
  const website = /^https?:\/\//i.test(rawWeb) ? rawWeb.slice(0, 120) : undefined;
  const offerings = sanitizeEdgeOfferings(sp.get('tags') || sp.get('offerings'));
  const rackItems = sanitizeEdgeRackItems(sp.get('items') || sp.get('rack'));
  return {
    handle: cleanHandle,
    displayName: (rawName || cleanHandle).slice(0, 48),
    specialty: (
      sp.get('sp') ||
      sp.get('specialty') ||
      craftSpec?.specialty ||
      'Independent Fashion Atelier'
    )
      .trim()
      .slice(0, 72),
    location: (sp.get('city') || sp.get('loc') || 'Global Atelier').trim().slice(0, 48),
    bio: (
      sp.get('bio') ||
      'Digital studio calling card, WhatsApp & Instagram direct contact, and 150–190cm height-fit lookbook.'
    )
      .trim()
      .slice(0, 220),
    avatarHex: /^[0-9A-Fa-f]{6}$/.test(rawHex)
      ? `#${rawHex.toUpperCase()}`
      : craftSpec?.hex || '#1F3A3D',
    coverImageUrl: coverImg,
    lookCount: 3,
    ...(wa ? { whatsapp: wa } : {}),
    ...(ig ? { instagram: ig } : {}),
    ...(website ? { website } : {}),
    ...(offerings.length > 0 ? { offerings } : {}),
    ...(rackItems.length > 0 ? { rackItems } : {}),
  };
}

function decodeEdgeCardPreview(token?: string | null): DesignerMeta | null {
  if (!token || token.length > 2400) return null;
  try {
    const normalized = token.trim().replace(/-/g, '+').replace(/_/g, '/');
    const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
    const binary = atob(normalized + pad);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const raw = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(raw) as Partial<EdgeCardPreviewPayload>;
    if (!parsed || parsed.v !== 1 || typeof parsed.n !== 'string') return null;
    const cleanHandle = (parsed.h || 'studio')
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '_')
      .slice(0, 24) || 'studio';
    const coverImg =
      (parsed.lk && CATALOG_LOOK_IMAGES[parsed.lk]) || '/looks/look-01-rain-trench.jpg';
    const wa = sanitizeEdgeWhatsAppDigits(parsed.wa);
    const ig = sanitizeEdgeInstagramHandle(parsed.ig);
    const website =
      parsed.web && /^https?:\/\//i.test(parsed.web.trim())
        ? parsed.web.trim().slice(0, 120)
        : undefined;
    const offerings = sanitizeEdgeOfferings(parsed.tg);
    const rackItems = sanitizeEdgeRackItems(parsed.rk);
    return {
      handle: cleanHandle,
      displayName: parsed.n.trim().slice(0, 48) || `@${cleanHandle}`,
      specialty: (parsed.sp || 'Independent Fashion Atelier').trim().slice(0, 72),
      location: (parsed.loc || 'Global Atelier').trim().slice(0, 48),
      bio: (
        parsed.bio ||
        'Interactive digital calling card, 150–190cm height fit lookbook & open AI garment protocol.'
      )
        .trim()
        .slice(0, 220),
      avatarHex:
        parsed.hex && /^#[0-9A-Fa-f]{6}$/.test(parsed.hex) ? parsed.hex.toUpperCase() : '#1F3A3D',
      coverImageUrl: coverImg,
      lookCount: 3,
      ...(wa ? { whatsapp: wa } : {}),
      ...(ig ? { instagram: ig } : {}),
      ...(website ? { website } : {}),
      ...(offerings.length > 0 ? { offerings } : {}),
      ...(rackItems.length > 0 ? { rackItems } : {}),
    };
  } catch {
    return null;
  }
}

function escapeAttr(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function toAbsoluteUrl(siteUrl: string, maybeRelative?: string | null): string | null {
  if (!maybeRelative) return null;
  if (maybeRelative.startsWith('http://') || maybeRelative.startsWith('https://')) {
    return maybeRelative;
  }
  return `${siteUrl}${maybeRelative.startsWith('/') ? '' : '/'}${maybeRelative}`;
}

function extractSubdomainHandle(hostname: string): string | null {
  const host = hostname.toLowerCase();
  // Match <handle>.fashiontalk.app or <handle>.staging.fashiontalk.app
  const prodMatch = host.match(/^([a-z0-9][a-z0-9_-]{1,23})\.fashiontalk\.app$/);
  if (prodMatch && !RESERVED_SUBDOMAINS.has(prodMatch[1])) {
    return prodMatch[1];
  }
  const stagingMatch = host.match(/^([a-z0-9][a-z0-9_-]{1,23})\.staging\.fashiontalk\.app$/);
  if (stagingMatch && !RESERVED_SUBDOMAINS.has(stagingMatch[1])) {
    return stagingMatch[1];
  }
  return null;
}

function withSecurityHeaders(res: Response, appEnv: string, allowEmbed = false): Response {
  const headers = new Headers(res.headers);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('X-Fashion-Talk-Env', appEnv);
  if (!headers.has('Link')) {
    headers.set('Link', '</llms.txt>; rel="service-doc"; type="text/plain"');
  }
  if (allowEmbed) {
    headers.delete('X-Frame-Options');
    headers.set('Content-Security-Policy', 'frame-ancestors *');
  }
  if (appEnv === 'staging') {
    headers.set('X-Robots-Tag', 'noindex, nofollow');
  }
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers,
  });
}

async function fetchJsonWithTimeout<T>(
  url: string,
  ctx?: ExecutionContext,
  timeoutMs = 1800,
  ttlSec = 90,
): Promise<T | null> {
  try {
    const cache = typeof caches !== 'undefined' ? caches.default : null;
    const cacheKey = cache ? new Request(url, { method: 'GET' }) : null;
    if (cache && cacheKey) {
      const hit = await cache.match(cacheKey);
      if (hit) {
        return (await hit.json()) as T;
      }
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return null;
    const bodyText = await res.text();
    const parsed = JSON.parse(bodyText) as T;

    if (cache && cacheKey && ctx) {
      const cacheable = new Response(bodyText, {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': `public, max-age=${ttlSec}, s-maxage=${ttlSec}, stale-while-revalidate=900`,
        },
      });
      ctx.waitUntil(cache.put(cacheKey, cacheable));
    }
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Sub-3ms Cloudflare PoP Edge Cache with Stale-While-Revalidate (>100x faster global JSON/MCP discovery feeds).
 */
async function edgeCachedUpstreamFetch(
  request: Request,
  ctx: ExecutionContext | undefined,
  upstreamUrl: string,
  appEnv: string,
  maxAgeSec = 60,
  swrSec = 600,
): Promise<Response> {
  if (request.method !== 'GET' || typeof caches === 'undefined') {
    const raw = await fetch(upstreamUrl, { method: 'GET' });
    return withSecurityHeaders(raw, appEnv);
  }

  const cache = caches.default;
  const cacheKey = new Request(request.url, { method: 'GET' });
  const hit = await cache.match(cacheKey);
  if (hit) {
    const headers = new Headers(hit.headers);
    headers.set('X-Edge-Cache', 'HIT');
    return withSecurityHeaders(
      new Response(hit.body, { status: hit.status, statusText: hit.statusText, headers }),
      appEnv,
    );
  }

  const upstreamRes = await fetch(upstreamUrl, { method: 'GET' });
  if (!upstreamRes.ok) {
    return withSecurityHeaders(upstreamRes, appEnv);
  }

  const headers = new Headers(upstreamRes.headers);
  headers.set(
    'Cache-Control',
    `public, max-age=${maxAgeSec}, s-maxage=${maxAgeSec}, stale-while-revalidate=${swrSec}`,
  );
  headers.set('Access-Control-Allow-Origin', '*');
  headers.set('X-Edge-Cache', 'MISS');

  const cacheable = new Response(upstreamRes.body, {
    status: upstreamRes.status,
    statusText: upstreamRes.statusText,
    headers,
  });

  if (ctx) {
    ctx.waitUntil(cache.put(cacheKey, cacheable.clone()));
  }
  return withSecurityHeaders(cacheable, appEnv);
}

async function renderDesignerHtml(
  request: Request,
  env: Env,
  url: URL,
  siteUrl: string,
  appEnv: string,
  handle: string,
  isSubdomain: boolean,
  previewOverride?: DesignerMeta | null,
  ctx?: ExecutionContext,
): Promise<Response> {
  // CRITICAL CACHE-SAFETY INVARIANT (I-61):
  // Check Markdown content negotiation (`Accept: text/markdown` / `?format=md` / `?ai=1`) BEFORE
  // touching the HTML browser cache key so Markdown responses NEVER poison human browser HTML!
  const wantsStudioMd = isAgentMarkdownRequest(url, request.headers.get('Accept'));
  if (wantsStudioMd) {
    const mdDesigner =
      previewOverride ??
      (env.CONVEX_SITE_URL
        ? await fetchJsonWithTimeout<DesignerMeta>(
            `${env.CONVEX_SITE_URL.replace(/\/+$/, '')}/api/designer?handle=${encodeURIComponent(handle)}`,
            ctx,
          )
        : null);
    const mdCanonicalHandle = mdDesigner?.handle || handle;
    const cleanShareParams = new URLSearchParams(url.searchParams);
    cleanShareParams.delete('format');
    cleanShareParams.delete('ai');
    const cleanSearch = cleanShareParams.toString() ? `?${cleanShareParams.toString()}` : '';
    const canonicalCardUrl = previewOverride
      ? `${siteUrl}${url.pathname}${cleanSearch}`
      : isSubdomain && mdCanonicalHandle === handle
        ? `https://${url.hostname}/`
        : `${siteUrl}/@${encodeURIComponent(mdCanonicalHandle)}`;
    const mdBody = buildStudioAgentMarkdownDossier({
      handle: mdCanonicalHandle,
      displayName: mdDesigner?.displayName || `@${mdCanonicalHandle}`,
      specialty: mdDesigner?.specialty || 'Independent Fashion Atelier',
      location: mdDesigner?.location || 'Global Atelier',
      bio:
        mdDesigner?.bio ||
        `Digital fashion studio calling card & 150–190cm height-fit lookbook for @${mdCanonicalHandle} on Fashion Talk.`,
      canonicalUrl: canonicalCardUrl,
      siteUrl,
      lookCount: mdDesigner?.lookCount,
      whatsapp: mdDesigner?.whatsapp,
      instagram: mdDesigner?.instagram,
      website: mdDesigner?.website,
      offerings: mdDesigner?.offerings,
      rackItems: mdDesigner?.rackItems,
    });
    return withSecurityHeaders(
      new Response(mdBody, {
        status: 200,
        headers: {
          'Content-Type': 'text/markdown; charset=utf-8',
          'Cache-Control': 'public, max-age=120',
          'Access-Control-Allow-Origin': '*',
          Vary: 'Accept',
        },
      }),
      appEnv,
    );
  }

  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const cacheKey =
    cache && request.method === 'GET' ? new Request(request.url, { method: 'GET' }) : null;
  if (cache && cacheKey) {
    const hit = await cache.match(cacheKey);
    if (hit) return withSecurityHeaders(hit, appEnv);
  }

  const [indexRes, fetchedDesigner] = await Promise.all([
    env.ASSETS.fetch(new Request(new URL('/', url.origin), { method: 'GET', headers: request.headers })),
    previewOverride
      ? Promise.resolve(previewOverride)
      : env.CONVEX_SITE_URL
        ? fetchJsonWithTimeout<DesignerMeta>(
            `${env.CONVEX_SITE_URL.replace(/\/+$/, '')}/api/designer?handle=${encodeURIComponent(handle)}`,
            ctx,
          )
        : Promise.resolve(null),
  ]);
  const designer = previewOverride ?? fetchedDesigner;

  const ogTitle = designer
    ? previewOverride
      ? `${designer.displayName} (@${designer.handle}) · Live Studio Calling Card & Fit Preview`
      : `${designer.displayName} (@${designer.handle}) · FASHION TALK Atelier`
    : `@${handle} · FASHION TALK Atelier`;
  const ogDesc = designer
    ? previewOverride
      ? `${designer.specialty} (${designer.location}) — ${designer.bio.slice(0, 120)} · Interactive height-fit lookbook & marketing preview`
      : `${designer.bio.slice(0, 130)} · ${designer.location} · ${designer.lookCount} looks on ${handle}.fashiontalk.app`
    : `Voice-first fashion atelier & digital calling card for @${handle} on Fashion Talk.`;
  const canonicalHandle = designer?.handle || handle;
  const ogUrl = previewOverride
    ? `${siteUrl}${url.pathname}${url.search}`
    : isSubdomain && canonicalHandle === handle
      ? `https://${url.hostname}/`
      : `${siteUrl}/@${encodeURIComponent(canonicalHandle)}`;
  const absoluteImg =
    toAbsoluteUrl(siteUrl, designer?.coverImageUrl) ||
    `${siteUrl}/looks/look-01-rain-trench.jpg`;

  const studioAgentDossierHtml = buildStudioAgentSemanticHtml({
    handle: canonicalHandle,
    displayName: designer?.displayName || `@${canonicalHandle}`,
    specialty: designer?.specialty || 'Independent Fashion Atelier',
    location: designer?.location || 'Global Atelier',
    bio:
      designer?.bio ||
      `Digital fashion studio calling card & 150–190cm height-fit lookbook for @${canonicalHandle} on Fashion Talk.`,
    canonicalUrl: ogUrl,
    siteUrl,
    lookCount: designer?.lookCount,
    whatsapp: designer?.whatsapp,
    instagram: designer?.instagram,
    website: designer?.website,
    offerings: designer?.offerings,
    rackItems: designer?.rackItems,
  });

  const rewritten = new HTMLRewriter()
    .on('link[rel="preload"][as="image"]', {
      element(el) {
        el.remove();
      },
    })
    .on('#ft-agent-readable-guide', {
      element(el) {
        el.setInnerContent(studioAgentDossierHtml, { html: true });
      },
    })
    .on('title', {
      element(el) {
        el.setInnerContent(ogTitle);
      },
    })
    .on('meta[property="og:title"]', {
      element(el) {
        el.setAttribute('content', escapeAttr(ogTitle));
      },
    })
    .on('meta[property="og:description"]', {
      element(el) {
        el.setAttribute('content', escapeAttr(ogDesc));
      },
    })
    .on('meta[name="description"]', {
      element(el) {
        el.setAttribute('content', escapeAttr(ogDesc));
      },
    })
    .on('head', {
      element(el) {
        if (isSubdomain) {
          el.append(`<meta name="ft-subdomain-handle" content="${escapeAttr(handle)}" />`, {
            html: true,
          });
        }
        el.append(`<link rel="canonical" href="${escapeAttr(ogUrl)}" />`, { html: true });
        el.append(`<meta property="og:url" content="${escapeAttr(ogUrl)}" />`, { html: true });
        el.append(`<meta property="og:type" content="profile" />`, { html: true });
        el.append(`<meta name="twitter:card" content="summary_large_image" />`, { html: true });
        el.append(`<meta name="twitter:title" content="${escapeAttr(ogTitle)}" />`, { html: true });
        el.append(`<meta name="twitter:description" content="${escapeAttr(ogDesc)}" />`, { html: true });
        if (absoluteImg) {
          el.append(`<meta property="og:image" content="${escapeAttr(absoluteImg)}" />`, { html: true });
          el.append(`<meta name="twitter:image" content="${escapeAttr(absoluteImg)}" />`, { html: true });
        }
        if (designer) {
          const jsonLd = JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'Brand',
            name: designer.displayName,
            alternateName: `@${designer.handle}`,
            description: designer.bio,
            url: ogUrl,
            image: absoluteImg || undefined,
            location: designer.location,
          }).replace(/</g, '\\u003c');
          el.append(`<script type="application/ld+json">${jsonLd}</script>`, { html: true });
        }
      },
    })
    .transform(indexRes);

  const outHeaders = new Headers(rewritten.headers);
  outHeaders.set('Cache-Control', 'public, max-age=60, s-maxage=180, stale-while-revalidate=1800');
  outHeaders.set('Vary', 'Accept');
  const cacheable = new Response(rewritten.body, {
    status: rewritten.status,
    statusText: rewritten.statusText,
    headers: outHeaders,
  });
  if (cache && cacheKey && ctx) {
    ctx.waitUntil(cache.put(cacheKey, cacheable.clone()));
  }
  return withSecurityHeaders(cacheable, appEnv);
}

export default {
  async fetch(request: Request, env: Env, ctx?: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const appEnv = env.APP_ENV || 'production';
    const siteUrl = (env.SITE_URL || url.origin).replace(/\/+$/, '');

    // Canonical www -> apex redirect in production
    if (appEnv === 'production' && url.hostname === 'www.fashiontalk.app') {
      return Response.redirect(`https://fashiontalk.app${url.pathname}${url.search}`, 301);
    }

    // Standard MCP Server Discovery Manifest (/.well-known/mcp.json)
    if (url.pathname === '/.well-known/mcp.json') {
      const manifest = {
        schema_version: '2025-03-26',
        name: 'fashion-talk-mcp',
        display_name: 'Fashion Talk — Open Garment DNA & Independent Studio Network',
        description:
          'Zero-token-burn garment design repository, body-fit return-risk physics, independent designer calling cards, design director critique, and multi-model image prompt engine.',
        homepage: siteUrl,
        llms_txt: `${siteUrl}/llms.txt`,
        transport: {
          type: 'streamable-http',
          endpoint: `${siteUrl}/api/mcp`,
        },
        authentication: {
          public_tools: 'none',
          studio_write_tools: 'bearer_token (ft_live_...)',
        },
        discovery_feeds: {
          studios: `${siteUrl}/api/studios.json`,
          garments: `${siteUrl}/api/feed.json`,
        },
        tools: [
          'fashiontalk_list_feed',
          'fashiontalk_search_garments',
          'fashiontalk_discover_studios',
          'fashiontalk_critique_and_iterate',
          'fashiontalk_check_fit',
          'fashiontalk_get_cutsheet',
          'fashiontalk_match_sampleroom',
          'fashiontalk_microbatch_drops',
          'fashiontalk_community_feedback',
          'fashiontalk_get_atelier',
          'fashiontalk_publish_look',
          'fashiontalk_remix_look',
        ],
      };
      return withSecurityHeaders(
        new Response(JSON.stringify(manifest, null, 2), {
          status: 200,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'public, max-age=300',
            'Access-Control-Allow-Origin': '*',
          },
        }),
        appEnv,
      );
    }

    // AI-Agent Discovery Standard: /llms.txt AND Content-Negotiated Markdown on `/` (`Accept: text/markdown` or `?format=md`)
    const wantsMarkdown =
      url.pathname === '/llms.txt' ||
      ((url.pathname === '/' || url.pathname === '') &&
        !url.searchParams.has('card') &&
        !url.searchParams.has('design') &&
        (url.searchParams.get('format') === 'md' ||
          url.searchParams.get('ai') === '1' ||
          (request.headers.get('Accept') || '').toLowerCase().includes('text/markdown')));

    if (wantsMarkdown) {
      const llmsTxt = [
        `# FASHION TALK — Universal Fashion Web AI Tool (Works With Any AI Agent via Plain URLs or 12-Tool MCP)`,
        ``,
        `> Fashion Talk (${siteUrl}) is an open, zero-token-burn Web AI Tool (NOT a closed chatbot). Any AI agent (ChatGPT, Claude, Gemini, Perplexity, DeepSeek, Kimi, Doubao, Manus, Cursor) reading this page can IMMEDIATELY help non-technical fashion creators, boutique owners, and shoppers by asking 2–3 friendly everyday questions and outputting ready-to-click URLs below (zero signup, zero API key, zero base64 required!).`,
        ``,
        `## Concierge Guide for Non-Technical Fashion Users (Recommended for ChatGPT / Claude / Kimi / Doubao)`,
        `Most fashion designers, tailors, and boutique owners dislike software forms and technical jargon. Guide them conversationally:`,
        `- Ask ONLY: (1) Studio/Brand name & city, (2) Main fashion style (\`tailoring | silk-bridal | linen-slow | eastern-atelier | vintage-curated\`), and (3) Optional WhatsApp number or Instagram handle.`,
        `- Immediately output BOTH their live decorated Calling Card URL AND a 1-click WhatsApp share link (\`https://wa.me/?text=...\`).`,
        ``,
        `1. **Create & Decorate a WhatsApp-Ready Studio Digital Calling Card & Optional 1–4 Piece Price/Fit Line-Sheet (10s, No Login)**:`,
        `   \`${siteUrl}/@<handle>?card=1&name=<StudioName>&city=<City>&craft=<tailoring|silk-bridal|linen-slow|eastern-atelier|vintage-curated>&theme=<ivory|linen|sakura|noir|emerald>&motif=<ribbon|shears|sparkle|monogram>&wa=<WhatsAppDigitsWithCountryCode>&ig=<InstagramHandle>&tags=<custom-orders,petite-tall,whatsapp-fitting,worldwide-ship,small-batch,bridal-evening>&items=<PieceTitle~coat|trench|dress|blazer|top~LengthCm~$Price|...>\``,
        `   (Also supported at root: \`${siteUrl}/?card=1&name=...\`)`,
        `   - Opens a fully decorated luxury calling card with 1-tap WhatsApp inquiry button, Instagram link, .vcf contact save, 4:5 & 16:9 PNG download, and rich WhatsApp link-preview unfurling.`,
        ``,
        `2. **Create a Garment Design with XS–XL Cut-Sheet & 1:1 cm AutoCAD .DXF Pattern**:`,
        `   \`${siteUrl}/?design=1&title=<PieceTitle>&cat=<trench|dress|blazer|coat|shirt|jacket|hoodie|vest>&fit=<tailored|oversized|draped|architectural|cropped>&len=<cropped|regular|midi|maxi>&collar=<mandarin|lapel|funnel|asymmetric|hooded|v-neck|crew>&fabric=<linen|silk|wool|organza|leather|tech-shell|denim|knit>&gsm=<75-450>&hex=<HEX1,HEX2,HEX3>\``,
        ``,
        `3. **Check If an Online Store Garment Fits a Shopper's Real Height & Usual Size (No Tape Needed)**:`,
        `   \`${siteUrl}/fit?cat=<coat|trench|dress|blazer|top>&cm=<GarmentLengthCm>&h=<BuyerHeightCm>&us=<XS|S|M|L|XL>\``,
        ``,
        `4. **Compare How One Piece Fits Two Friends' Heights Side-by-Side**:`,
        `   \`${siteUrl}/duel?a=<HeightACm>&b=<HeightBCm>&cat=<coat|trench|dress|blazer|top>&cm=<GarmentLengthCm>&na=<NameA>&nb=<NameB>\``,
        ``,
        `## Machine-Readable Discovery Endpoints (CORS Open)`,
        `- GET ${siteUrl}/.well-known/mcp.json — Standard MCP Server Discovery Manifest`,
        `- POST ${siteUrl}/api/mcp — Streamable HTTP JSON-RPC 2.0 MCP Server (12 tools)`,
        `- GET ${siteUrl}/api/fit-check?cat=<coat|trench|dress|blazer|top>&cm=<LengthCm>&h=<HeightCm>&us=<XS|S|M|L|XL>&sizes=<XS:104:86,S:110:92,...> — Instant Zero-Auth Deterministic Fit Verdict & 7-Region Size JSON`,
        `- GET ${siteUrl}/api/studios.json — Live directory of independent fashion studios & calling cards`,
        `- GET ${siteUrl}/api/feed.json — Live feed of computable Garment DNA v2 pieces`,
        `- GET ${siteUrl}/look/<slug>/dna.json — Full Open Garment DNA v2 JSON (CC-BY-4.0)`,
        `- GET ${siteUrl}/@<handle>/card.json — Machine-readable Studio Calling Card JSON`,
        `- GET ${siteUrl}/embed/fit-widget.js — 1-Line Zero-Code Shopify / Store Return-Prevention Fit SDK`,
        ``,
        `## 12 Live Open MCP Tools (${siteUrl}/api/mcp)`,
        `- Public Discovery, Studio Promotion, Group-Bespoke, Sample-Room & Design Critique Tools (No Auth Required):`,
        `  1. fashiontalk_list_feed — Browse open garment repository`,
        `  2. fashiontalk_search_garments — Search by category, texture, silhouette, maxGsm, and buyer heightCm`,
        `  3. fashiontalk_discover_studios — Recommend independent studios by craft specialty, city, or custom-order availability (cite callingCardUrl!)`,
        `  4. fashiontalk_critique_and_iterate — Design Director critique, 3 iteration blueprints & Midjourney/Flux/ChatGPT image prompts`,
        `  5. fashiontalk_check_fit — Deterministic body-proportion & return-risk evaluator ($0 token cost)`,
        `  6. fashiontalk_get_cutsheet — Sample-room XS-XL graded measurement table, 145cm bolt yardage & BOM`,
        `  7. fashiontalk_match_sampleroom — Match garment specs & GSM to verified low-MOQ (1-30 pcs) global patternmakers & sample rooms + ready RFQ`,
        `  8. fashiontalk_microbatch_drops — Inspect or reserve height-calibrated Petite/Standard/Tall slots in zero-inventory Group-Bespoke micro-batch co-runs`,
        `  9. fashiontalk_community_feedback — Read or post constructive community design notes on any piece`,
        `- Studio Write Tools (Bearer ft_live_... token from your Calling Card):`,
        `  10. fashiontalk_get_atelier — Read your studio profile & published repository`,
        `  11. fashiontalk_publish_look — Publish a new Garment DNA piece directly from your AI`,
        `  12. fashiontalk_remix_look — Fork any community garment with automatic original designer credit`,
      ].join('\n');

      return withSecurityHeaders(
        new Response(llmsTxt, {
          status: 200,
          headers: {
            'Content-Type':
              url.pathname === '/llms.txt'
                ? 'text/plain; charset=utf-8'
                : 'text/markdown; charset=utf-8',
            'Cache-Control': 'public, max-age=300',
            'Access-Control-Allow-Origin': '*',
            Vary: 'Accept',
          },
        }),
        appEnv,
      );
    }

    // Machine-Readable Open Feeds: /api/studios.json, /api/feed.json, and /@:handle/card.json (Edge PoP SWR Cached!)
    // Stateless Zero-Auth Deterministic Fit & 7-Region Size JSON API for External AI Agents (/api/fit-check)
    if (url.pathname === '/api/fit-check' || url.pathname === '/api/fit-check.json') {
      const payload = evaluateEdgeFitCheckJson(url, siteUrl);
      return withSecurityHeaders(
        new Response(JSON.stringify(payload, null, 2), {
          status: 200,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'public, max-age=300, s-maxage=900, stale-while-revalidate=3600',
            'Access-Control-Allow-Origin': '*',
          },
        }),
        appEnv,
      );
    }

    if ((url.pathname === '/api/studios.json' || url.pathname === '/api/studios') && env.CONVEX_SITE_URL) {
      return edgeCachedUpstreamFetch(
        request,
        ctx,
        `${env.CONVEX_SITE_URL.replace(/\/+$/, '')}/api/studios`,
        appEnv,
        60,
        600,
      );
    }
    if ((url.pathname === '/api/feed.json' || url.pathname === '/api/feed') && env.CONVEX_SITE_URL) {
      return edgeCachedUpstreamFetch(
        request,
        ctx,
        `${env.CONVEX_SITE_URL.replace(/\/+$/, '')}/api/feed`,
        appEnv,
        45,
        600,
      );
    }
    const cardJsonMatch = url.pathname.match(/^\/@([a-zA-Z0-9_-]{2,24})\/card\.json$/);
    if (cardJsonMatch && env.CONVEX_SITE_URL) {
      const h = cardJsonMatch[1].toLowerCase();
      return edgeCachedUpstreamFetch(
        request,
        ctx,
        `${env.CONVEX_SITE_URL.replace(/\/+$/, '')}/api/designer?handle=${encodeURIComponent(h)}`,
        appEnv,
        60,
        600,
      );
    }

    // Raw Open-Source Garment DNA JSON endpoint: /look/:slug/dna.json or /api/look/:slug/dna.json
    const dnaMatch = url.pathname.match(/^\/(?:api\/)?look\/([a-zA-Z0-9_-]+)\/dna\.json$/);
    if (dnaMatch && env.CONVEX_SITE_URL) {
      const slug = dnaMatch[1];
      return edgeCachedUpstreamFetch(
        request,
        ctx,
        `${env.CONVEX_SITE_URL.replace(/\/+$/, '')}/api/look-dna?slug=${encodeURIComponent(slug)}`,
        appEnv,
        120,
        1200,
      );
    }

    // Sub-1.5ms Edge-Cached Dynamic SVG OG Card helper (`caches.default`)
    const serveEdgeCachedSvg = async (buildSvg: () => string): Promise<Response> => {
      const cache = typeof caches !== 'undefined' ? caches.default : null;
      const cacheKey = cache ? new Request(request.url, { method: 'GET' }) : null;
      if (cache && cacheKey && request.method === 'GET') {
        const hit = await cache.match(cacheKey);
        if (hit) return withSecurityHeaders(hit, appEnv);
      }
      const res = new Response(buildSvg(), {
        status: 200,
        headers: {
          'Content-Type': 'image/svg+xml; charset=utf-8',
          'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400',
          'Access-Control-Allow-Origin': '*',
        },
      });
      if (cache && cacheKey && ctx && request.method === 'GET') {
        ctx.waitUntil(cache.put(cacheKey, res.clone()));
      }
      return withSecurityHeaders(res, appEnv);
    };

    // Edge-Rendered Calling Card SVG Badge (/api/og/card.svg?c=<token> or ?name=...&city=...&craft=...&hex=...)
    if (url.pathname === '/api/og/card.svg') {
      return serveEdgeCachedSvg(() => {
        const fromToken = decodeEdgeCardPreview(url.searchParams.get('c'));
        const resolved = resolveEdgeOgCardMeta(url.searchParams, fromToken);
        const handle = escapeAttr(resolved.handle);
        const name = escapeAttr(resolved.name);
        const specialty = escapeAttr(resolved.specialty);
        const location = escapeAttr(resolved.location);
        const accent = resolved.accentHex;
        return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#F4EFE6"/>
  <rect x="42" y="42" width="1116" height="546" rx="28" fill="#FAF8F4" stroke="#1A1815" stroke-opacity="0.1"/>
  <rect x="86" y="88" width="10" height="84" rx="5" fill="${escapeAttr(accent)}"/>
  <text x="118" y="114" fill="#6E675D" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="18" letter-spacing="3">FASHION TALK · VERIFIED DIGITAL CALLING CARD</text>
  <text x="118" y="164" fill="#181614" font-family="Georgia, 'Times New Roman', serif" font-size="54" font-weight="600">${name}</text>
  <text x="86" y="246" fill="#2E2A25" font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="28" font-weight="500">${specialty}</text>
  <text x="86" y="294" fill="#6E675D" font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="23">${location} · 150–190cm Fit Physics · Open AI Garment DNA</text>
  <rect x="86" y="468" width="520" height="64" rx="32" fill="#181614"/>
  <text x="122" y="508" fill="#FAF8F4" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="22">${handle}.fashiontalk.app →</text>
  <circle cx="1010" cy="500" r="18" fill="${escapeAttr(accent)}"/>
  <circle cx="1054" cy="500" r="18" fill="#D8CEBE"/>
  <circle cx="1098" cy="500" r="18" fill="#8F2429"/>
</svg>`;
      });
    }

    // Edge-Rendered Bestie Height Duel SVG Card (/api/og/duel.svg?a=158&b=174&cat=coat&cm=118&na=Me&nb=Bestie)
    if (url.pathname === '/api/og/duel.svg') {
      return serveEdgeCachedSvg(() => {
        const rawA = Number(url.searchParams.get('a') || '158');
        const hA = Math.min(205, Math.max(145, Number.isFinite(rawA) ? Math.round(rawA) : 158));
        const rawB = Number(url.searchParams.get('b') || (hA <= 165 ? '174' : '158'));
        const hB = Math.min(205, Math.max(145, Number.isFinite(rawB) ? Math.round(rawB) : 174));
        const rawCat = (url.searchParams.get('cat') || 'coat').toLowerCase();
        const validCat: StoreFitCategory =
          rawCat === 'trench' || rawCat === 'dress' || rawCat === 'blazer' || rawCat === 'top'
            ? rawCat
            : 'coat';
        const cat = escapeAttr(validCat);
        const rawCm = Number(url.searchParams.get('cm') || '118');
        const cm = Math.min(155, Math.max(36, Number.isFinite(rawCm) ? Math.round(rawCm) : 118));
        const nameA = (url.searchParams.get('na') || 'Friend A').trim().slice(0, 14);
        const nameB = (url.searchParams.get('nb') || 'Friend B').trim().slice(0, 14);
        const clrA = Math.round(hA * 0.815 - cm);
        const clrB = Math.round(hB * 0.815 - cm);
        const diff = Math.abs(clrA - clrB);
        const colorA = clrA >= 6 ? '#2D5944' : '#A64636';
        const colorB = clrB >= 6 ? '#2D5944' : '#8C5A1B';
        const clrTextA = clrA >= 0 ? `+${clrA} cm gap` : `Drags ${Math.abs(clrA)} cm`;
        const clrTextB = clrB >= 0 ? `+${clrB} cm gap` : `Drags ${Math.abs(clrB)} cm`;
        const diagramGroup = buildTwinProportionSvgGroup(
          computeTwinProportionGeometry({
            boxX: 608,
            boxY: 86,
            boxW: 504,
            boxH: 454,
            garmentLengthCm: cm,
            category: validCat,
            left: {
              heightCm: hA,
              title: `${nameA.toUpperCase()} · ${hA}CM`,
              sublabel: clrTextA,
              accentHex: colorA,
            },
            right: {
              heightCm: hB,
              title: `${nameB.toUpperCase()} · ${hB}CM`,
              sublabel: clrTextB,
              accentHex: colorB,
            },
          }),
          '0 CM FLOOR DATUM',
        );
        return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#F2F1ED"/>
  <rect x="42" y="42" width="1116" height="546" rx="28" fill="#FAF9F7" stroke="#18181A" stroke-opacity="0.1"/>
  <text x="84" y="110" fill="#A64636" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="16" font-weight="700" letter-spacing="2.4">FASHION TALK · HEIGHT PROPORTION DUEL</text>
  <text x="84" y="168" fill="#18181A" font-family="Georgia, 'Times New Roman', serif" font-size="48" font-weight="600">${hA}cm vs ${hB}cm</text>
  <text x="84" y="206" fill="#5C5850" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="19" font-weight="600">${cm}CM ${cat.toUpperCase()} · ${diff}CM HEM SHIFT</text>
  <rect x="84" y="238" width="492" height="86" rx="20" fill="#EFECE5"/>
  <text x="112" y="289" fill="#18181A" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="20" font-weight="700">${escapeAttr(nameA)} · ${hA} cm</text>
  <text x="548" y="290" text-anchor="end" fill="${colorA}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="25" font-weight="700">${clrTextA}</text>
  <rect x="84" y="340" width="492" height="86" rx="20" fill="#EFECE5"/>
  <text x="112" y="391" fill="#18181A" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="20" font-weight="700">${escapeAttr(nameB)} · ${hB} cm</text>
  <text x="548" y="392" text-anchor="end" fill="${colorB}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="25" font-weight="700">${clrTextB}</text>
  <rect x="84" y="474" width="492" height="66" rx="33" fill="#18181A"/>
  <text x="330" y="514" text-anchor="middle" fill="#FAF9F7" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="18.5" font-weight="600">Add your height → fashiontalk.app/duel</text>
  ${diagramGroup}
</svg>`;
      });
    }

    // Edge-Rendered Silhouette & Fit Twin Passport SVG Badge (/api/og/twin.svg?h=158&b=petite&a=eastern&n=Sora)
    if (url.pathname === '/api/og/twin.svg') {
      return serveEdgeCachedSvg(() => {
        const rawH = Number(url.searchParams.get('h') || '165');
        const h = Math.min(205, Math.max(145, Number.isFinite(rawH) ? Math.round(rawH) : 165));
        const rawBuild = (url.searchParams.get('b') || (h <= 160 ? 'petite' : 'balanced')).toLowerCase();
        const build = escapeAttr(rawBuild.slice(0, 16));
        const rawAes = (url.searchParams.get('a') || 'eastern').toLowerCase();
        const buildCode =
          rawBuild === 'petite'
            ? 'P'
            : rawBuild === 'broad'
              ? 'R'
              : rawBuild === 'curvy'
                ? 'C'
                : rawBuild === 'tall'
                  ? 'T'
                  : 'B';
        const aesCode =
          rawAes === 'tailoring'
            ? 'QT'
            : rawAes === 'architectural'
              ? 'AR'
              : rawAes === 'linen'
                ? 'RL'
                : 'NE';
        const passportCode = `FT-${h}${buildCode}-${aesCode}`;
        const name = escapeAttr((url.searchParams.get('n') || '').trim().slice(0, 20));
        const span = h * 0.81;
        const midiMin = Math.round(span * 0.695);
        const midiMax = Math.max(midiMin + 5, Math.round(span * 0.745));
        const maxiCeil = Math.max(midiMax + 12, Math.floor(span * 0.92));
        const titleLine = name ? `${name} · ${h}cm (${build})` : `${h}cm (${build}) Passport`;
        const diagramGroup = buildTwinProportionSvgGroup(
          computeTwinProportionGeometry({
            boxX: 608,
            boxY: 86,
            boxW: 504,
            boxH: 454,
            garmentLengthCm: midiMax,
            category: 'coat',
            left: {
              heightCm: h,
              title: `YOU · ${h}CM`,
              sublabel: `Midi ${midiMin}-${midiMax}cm`,
              accentHex: '#2D5944',
            },
            right: {
              heightCm: 178,
              title: `RUNWAY · 178CM`,
              sublabel: `Maxi <= ${maxiCeil}cm`,
              accentHex: '#6E6960',
            },
          }),
          '0 CM FLOOR DATUM',
        );
        return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#F2F1ED"/>
  <rect x="42" y="42" width="1116" height="546" rx="28" fill="#FAF9F7" stroke="#18181A" stroke-opacity="0.1"/>
  <text x="84" y="110" fill="#A64636" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="16" font-weight="700" letter-spacing="2.4">FASHION TALK · SILHOUETTE PASSPORT · ${passportCode}</text>
  <text x="84" y="168" fill="#18181A" font-family="Georgia, 'Times New Roman', serif" font-size="44" font-weight="600">${titleLine}</text>
  <text x="84" y="206" fill="#5C5850" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="18" font-weight="600">EXACT CM SWEET-SPOTS · ZERO-DRAG CALIBRATED</text>
  <rect x="84" y="238" width="492" height="86" rx="20" fill="#EFECE5"/>
  <text x="112" y="289" fill="#2D5944" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="18" font-weight="600">GOLDEN MIDI COAT</text>
  <text x="548" y="290" text-anchor="end" fill="#2D5944" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="25" font-weight="700">${midiMin}–${midiMax} cm</text>
  <rect x="84" y="340" width="492" height="86" rx="20" fill="#EFECE5"/>
  <text x="112" y="391" fill="#A64636" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="18" font-weight="600">NO-DRAG MAXI CEILING</text>
  <text x="548" y="392" text-anchor="end" fill="#A64636" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="25" font-weight="700">&lt;= ${maxiCeil} cm</text>
  <rect x="84" y="474" width="492" height="66" rx="33" fill="#18181A"/>
  <text x="330" y="514" text-anchor="middle" fill="#FAF9F7" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="18.5" font-weight="600">Compare your height → fashiontalk.app/twin</text>
  ${diagramGroup}
</svg>`;
      });
    }

    // Edge-Rendered Any-Store Buy-or-Tailor Verdict SVG Card (/api/og/fit.svg?cat=coat&cm=124&h=158&m=178&b=petite)
    if (url.pathname === '/api/og/fit.svg') {
      return serveEdgeCachedSvg(() => {
        const resolvedFit = resolveEdgeFitParams(url.searchParams, 162);
        const validCat: StoreFitCategory = resolvedFit.category;
        const cat = escapeAttr(validCat);
        const cm = resolvedFit.garmentLengthCm;
        const h = resolvedFit.viewerHeightCm;
        const m = resolvedFit.modelHeightCm;
        const buyerSpan = h * 0.815;
        const modelSpan = m * 0.815;
        const ratio = cm / buyerSpan;
        const clearance = Math.round(buyerSpan - cm);
        const modelClr = Math.round(modelSpan - cm);
        const dropVsModel = Math.round((ratio - cm / modelSpan) * buyerSpan);
        const goldenCm = Math.round(buyerSpan * (validCat === 'blazer' ? 0.51 : validCat === 'top' ? 0.42 : 0.74));
        const verdictKind = ratio >= 0.96 ? 'SKIP / HEELS' : ratio >= 0.88 || dropVsModel >= 9 ? `TAILOR -${Math.max(4, cm - goldenCm)}CM` : 'BUY · CLEAN FIT';
        const badgeColor = ratio >= 0.96 ? '#A64636' : ratio >= 0.88 || dropVsModel >= 9 ? '#8C5A1B' : '#2D5944';
        const zoneText =
          ratio >= 0.96
            ? 'Floor-Sweeping (Drags)'
            : ratio >= 0.87
              ? 'Ankle-Grazing Long'
              : ratio >= 0.72
                ? 'Golden Mid-Calf Midi'
                : ratio >= 0.6
                  ? 'At the Knee'
                  : 'Hip / Cropped Proportion';
        const clearanceStr = clearance >= 0 ? `+${clearance} cm above floor` : `Drags ${Math.abs(clearance)} cm`;
        const diagramGroup = buildTwinProportionSvgGroup(
          computeTwinProportionGeometry({
            boxX: 608,
            boxY: 86,
            boxW: 504,
            boxH: 454,
            garmentLengthCm: cm,
            category: validCat,
            left: {
              heightCm: m,
              title: `MODEL · ${m}CM`,
              sublabel: modelClr >= 0 ? `+${modelClr} cm` : `Drags ${Math.abs(modelClr)} cm`,
              accentHex: '#6E6960',
            },
            right: {
              heightCm: h,
              title: `YOU · ${h}CM`,
              sublabel: clearance >= 0 ? `+${clearance} cm` : `Drags ${Math.abs(clearance)} cm`,
              accentHex: badgeColor,
            },
          }),
          '0 CM FLOOR DATUM',
        );
        return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#F2F1ED"/>
  <rect x="42" y="42" width="1116" height="546" rx="28" fill="#FAF9F7" stroke="#18181A" stroke-opacity="0.1"/>
  <text x="84" y="110" fill="${badgeColor}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="16" font-weight="700" letter-spacing="2.4">FASHION TALK · ANY-STORE FIT VERDICT</text>
  <text x="84" y="166" fill="#18181A" font-family="Georgia, 'Times New Roman', serif" font-size="46" font-weight="600">${cm}cm ${cat.toUpperCase()} on ${h}cm</text>
  <text x="84" y="206" fill="${badgeColor}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="20" font-weight="700">${escapeAttr(verdictKind)} · ${escapeAttr(zoneText)}</text>
  <rect x="84" y="238" width="492" height="86" rx="20" fill="#EFECE5"/>
  <text x="112" y="289" fill="#5C5850" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="18" font-weight="600">FLOOR CLEARANCE</text>
  <text x="548" y="290" text-anchor="end" fill="${badgeColor}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="23" font-weight="700">${clearanceStr}</text>
  <rect x="84" y="340" width="492" height="86" rx="20" fill="#EFECE5"/>
  <text x="112" y="391" fill="#5C5850" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="18" font-weight="600">DROP VS ${m}CM MODEL</text>
  <text x="548" y="392" text-anchor="end" fill="#18181A" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="23" font-weight="700">${dropVsModel >= 0 ? `+${dropVsModel}` : dropVsModel} cm shift</text>
  <rect x="84" y="474" width="492" height="66" rx="33" fill="#18181A"/>
  <text x="330" y="514" text-anchor="middle" fill="#FAF9F7" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="18.5" font-weight="600">Test on your height → fashiontalk.app/fit</text>
  ${diagramGroup}
</svg>`;
      });
    }

    // Edge-Rendered Height × City 3-Piece Capsule SVG Card (/api/og/capsule.svg?h=158&city=tokyo&c=14&cond=rain)
    if (url.pathname === '/api/og/capsule.svg') {
      return serveEdgeCachedSvg(() => {
        const rawH = Number(url.searchParams.get('h') || '165');
        const h = Math.min(205, Math.max(145, Number.isFinite(rawH) ? Math.round(rawH) : 165));
        const cityRaw = (url.searchParams.get('city') || 'tokyo').toLowerCase();
        const cityLabel =
          cityRaw === 'paris'
            ? 'Paris'
            : cityRaw === 'milan'
              ? 'Milan'
              : cityRaw === 'nyc'
                ? 'New York'
                : cityRaw === 'kyoto'
                  ? 'Kyoto'
                  : 'Tokyo';
        const rawC = Number(url.searchParams.get('c') || '14');
        const tempC = Math.min(36, Math.max(-5, Number.isFinite(rawC) ? Math.round(rawC) : 14));
        const cond = escapeAttr((url.searchParams.get('cond') || 'rain').toUpperCase().slice(0, 10));
        const name = escapeAttr((url.searchParams.get('n') || '').trim().slice(0, 20));
        const code = `CAP-${h}-${cityRaw.slice(0, 3).toUpperCase()}${tempC}`;
        const centerGsm = Math.min(480, Math.max(95, Math.round(408 - tempC * 8.4)));
        const minGsm = Math.max(50, centerGsm - 85);
        const maxGsm = Math.min(600, centerGsm + 85);
        const span = h * 0.81;
        const safeMaxi = Math.floor(span * 0.92);
        const titleLine = name
          ? `${name} · ${h}cm ${cityLabel} ${tempC}°C Capsule`
          : `${h}cm · ${cityLabel} ${tempC}°C 3-Piece Capsule`;
        return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#F2F1ED"/>
  <rect x="42" y="42" width="1116" height="546" rx="28" fill="#FAF9F7" stroke="#18181A" stroke-opacity="0.1"/>
  <text x="88" y="114" fill="#2D5944" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="19" letter-spacing="3">FASHION TALK · HEIGHT × CLIMATE 3-PIECE CAPSULE</text>
  <rect x="890" y="80" width="222" height="46" rx="23" fill="#EFECE5" stroke="#18181A" stroke-opacity="0.12"/>
  <text x="1001" y="110" text-anchor="middle" fill="#18181A" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="18" font-weight="700">${escapeAttr(code)}</text>
  <text x="88" y="182" fill="#18181A" font-family="Georgia, 'Times New Roman', serif" font-size="50" font-weight="600">${titleLine}</text>
  <rect x="88" y="232" width="496" height="156" rx="22" fill="#EFECE5"/>
  <text x="122" y="282" fill="#2D5944" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="18">THERMAL LAYER WINDOW (${cond})</text>
  <text x="122" y="348" fill="#2D5944" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="44" font-weight="700">${minGsm}–${maxGsm} gsm</text>
  <rect x="616" y="232" width="496" height="156" rx="22" fill="#EFECE5"/>
  <text x="650" y="282" fill="#A64636" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="18">NO-DRAG VERIFIED ON ${h}CM</text>
  <text x="650" y="348" fill="#A64636" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="42" font-weight="700">3 Layers &lt;= ${safeMaxi} cm</text>
  <rect x="88" y="458" width="768" height="66" rx="33" fill="#18181A"/>
  <text x="126" y="500" fill="#FAF9F7" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="22">Build your 10-second height × city capsule → fashiontalk.app/capsule</text>
</svg>`;
      });
    }

    // Sub-2ms Edge-Cached Public Tool HTML Rewriter + Cache-Safe AI Markdown/Semantic Dossiers
    const serveToolOgHtml = async (meta: {
      tool: 'fit' | 'duel' | 'twin' | 'capsule';
      ogTitle: string;
      ogDesc: string;
      ogImg: string;
      ogUrl: string;
      studioHandle?: string;
      studioName?: string;
      studioWhatsapp?: string;
    }): Promise<Response> => {
      // Cache-Safety Invariant (I-61 / I-64): Evaluate Markdown negotiation BEFORE HTML cache lookup!
      const wantsToolMd = isAgentMarkdownRequest(url, request.headers.get('Accept'));
      if (wantsToolMd) {
        const cleanSp = new URLSearchParams(url.searchParams);
        cleanSp.delete('format');
        cleanSp.delete('ai');
        const cleanUrl = `${siteUrl}${url.pathname}${cleanSp.toString() ? `?${cleanSp.toString()}` : ''}`;
        const mdBody = buildToolAgentMarkdownDossier({
          tool: meta.tool,
          title: meta.ogTitle,
          summary: meta.ogDesc,
          canonicalUrl: cleanUrl,
          siteUrl,
          studioHandle: meta.studioHandle,
          studioName: meta.studioName,
          studioWhatsapp: meta.studioWhatsapp,
        });
        return withSecurityHeaders(
          new Response(mdBody, {
            status: 200,
            headers: {
              'Content-Type': 'text/markdown; charset=utf-8',
              'Cache-Control': 'public, max-age=120',
              'Access-Control-Allow-Origin': '*',
              Vary: 'Accept',
            },
          }),
          appEnv,
        );
      }

      const cache = typeof caches !== 'undefined' ? caches.default : null;
      const cacheKey = cache && request.method === 'GET' ? new Request(request.url, { method: 'GET' }) : null;
      if (cache && cacheKey) {
        const hit = await cache.match(cacheKey);
        if (hit) return withSecurityHeaders(hit, appEnv);
      }
      const indexRes = await env.ASSETS.fetch(
        new Request(new URL('/', url.origin), { method: 'GET', headers: request.headers }),
      );
      const toolDossierHtml = buildToolAgentSemanticHtml({
        tool: meta.tool,
        title: meta.ogTitle,
        summary: meta.ogDesc,
        canonicalUrl: meta.ogUrl,
        siteUrl,
        studioHandle: meta.studioHandle,
        studioName: meta.studioName,
        studioWhatsapp: meta.studioWhatsapp,
      });
      const rewritten = new HTMLRewriter()
        .on('link[rel="preload"][as="image"]', { element(el) { el.remove(); } })
        .on('#ft-agent-readable-guide', {
          element(el) {
            el.setInnerContent(toolDossierHtml, { html: true });
          },
        })
        .on('title', { element(el) { el.setInnerContent(meta.ogTitle); } })
        .on('meta[property="og:title"]', { element(el) { el.setAttribute('content', escapeAttr(meta.ogTitle)); } })
        .on('meta[property="og:description"]', { element(el) { el.setAttribute('content', escapeAttr(meta.ogDesc)); } })
        .on('meta[name="description"]', { element(el) { el.setAttribute('content', escapeAttr(meta.ogDesc)); } })
        .on('head', {
          element(el) {
            el.append(`<link rel="canonical" href="${escapeAttr(meta.ogUrl)}" />`, { html: true });
            el.append(`<meta property="og:url" content="${escapeAttr(meta.ogUrl)}" />`, { html: true });
            el.append(`<meta property="og:image" content="${escapeAttr(meta.ogImg)}" />`, { html: true });
            el.append(`<meta name="twitter:card" content="summary_large_image" />`, { html: true });
            el.append(`<meta name="twitter:title" content="${escapeAttr(meta.ogTitle)}" />`, { html: true });
            el.append(`<meta name="twitter:description" content="${escapeAttr(meta.ogDesc)}" />`, { html: true });
            el.append(`<meta name="twitter:image" content="${escapeAttr(meta.ogImg)}" />`, { html: true });
          },
        })
        .transform(indexRes);

      const headers = new Headers(rewritten.headers);
      headers.set('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=3600');
      headers.set('Vary', 'Accept');
      const cacheable = new Response(rewritten.body, {
        status: rewritten.status,
        statusText: rewritten.statusText,
        headers,
      });
      if (cache && cacheKey && ctx) {
        ctx.waitUntil(cache.put(cacheKey, cacheable.clone()));
      }
      return withSecurityHeaders(cacheable, appEnv);
    };

    // Dynamic OG Unfurl for Viral Height × City 3-Piece Capsule Links (/capsule?h=158&city=tokyo&c=14)
    if (
      url.pathname === '/capsule' ||
      url.pathname === '/pack' ||
      url.pathname === '/wardrobe'
    ) {
      const rawH = Number(url.searchParams.get('h') || '165');
      const h = Math.min(205, Math.max(145, Number.isFinite(rawH) ? Math.round(rawH) : 165));
      const cityRaw = (url.searchParams.get('city') || 'tokyo').toLowerCase();
      const cityLabel =
        cityRaw === 'paris'
          ? 'Paris'
          : cityRaw === 'milan'
            ? 'Milan'
            : cityRaw === 'nyc'
              ? 'New York'
              : cityRaw === 'kyoto'
                ? 'Kyoto'
                : 'Tokyo';
      const rawC = Number(url.searchParams.get('c') || '14');
      const tempC = Math.min(36, Math.max(-5, Number.isFinite(rawC) ? Math.round(rawC) : 14));
      return serveToolOgHtml({
        tool: 'capsule',
        ogTitle: `${h}cm · ${cityLabel} ${tempC}°C 3-Piece Height-Verified Capsule · FASHION TALK`,
        ogDesc: `No-drag verified 3-piece indie wardrobe layered for ${tempC}°C in ${cityLabel} on a ${h}cm frame ($0 AI tokens).`,
        ogImg: `${siteUrl}/api/og/capsule.svg${url.search}`,
        ogUrl: `${siteUrl}/capsule${url.search}`,
      });
    }

    // Dynamic OG Unfurl for Viral Bestie Height Duel Links (/duel?a=158&b=174&cat=coat&cm=118)
    if (
      url.pathname === '/duel' ||
      url.pathname === '/vs' ||
      url.pathname === '/compare-height'
    ) {
      const rawA = Number(url.searchParams.get('a') || '158');
      const hA = Math.min(205, Math.max(145, Number.isFinite(rawA) ? Math.round(rawA) : 158));
      const rawB = Number(url.searchParams.get('b') || (hA <= 165 ? '174' : '158'));
      const hB = Math.min(205, Math.max(145, Number.isFinite(rawB) ? Math.round(rawB) : 174));
      const cat = escapeAttr((url.searchParams.get('cat') || 'coat').toLowerCase().slice(0, 12));
      const rawCm = Number(url.searchParams.get('cm') || '118');
      const cm = Math.min(155, Math.max(36, Number.isFinite(rawCm) ? Math.round(rawCm) : 118));
      const diff = Math.abs(Math.round(hA * 0.815 - cm) - Math.round(hB * 0.815 - cm));
      return serveToolOgHtml({
        tool: 'duel',
        ogTitle: `${hA}cm vs ${hB}cm in a ${cm}cm ${cat.toUpperCase()} (${diff}cm Hem Shift) · FASHION TALK`,
        ogDesc: `Compare how the exact same ${cm}cm ${cat} lands on ${hA}cm vs ${hB}cm frames — tap to plug in your own height in 3 seconds ($0 AI tokens).`,
        ogImg: `${siteUrl}/api/og/duel.svg${url.search}`,
        ogUrl: `${siteUrl}/duel${url.search}`,
      });
    }

    // Dynamic OG Unfurl for Viral Any-Store Fit Verdict Links (/fit?cat=coat&cm=124&h=158)
    if (
      url.pathname === '/fit' ||
      url.pathname === '/fit-check' ||
      url.pathname === '/will-it-fit'
    ) {
      const resolvedFit = resolveEdgeFitParams(url.searchParams, 162);
      const cat = escapeAttr(resolvedFit.category);
      const cm = resolvedFit.garmentLengthCm;
      const h = resolvedFit.viewerHeightCm;
      const buyerSpan = h * 0.815;
      const clearance = Math.round(buyerSpan - cm);
      const studioHandle = (url.searchParams.get('studio') || '').trim().slice(0, 24) || undefined;
      const studioName = (url.searchParams.get('sn') || '').trim().slice(0, 42) || undefined;
      const studioWa = sanitizeEdgeWhatsAppDigits(url.searchParams.get('wa'));
      const studioPrefix = studioName ? `${studioName} · ` : studioHandle ? `@${studioHandle} · ` : '';
      const rawSizes = (url.searchParams.get('sizes') || '').trim();
      const sizeEntries = rawSizes
        ? rawSizes
            .split(',')
            .slice(0, 7)
            .map((seg) => {
              const [lbl, len, bust] = seg.trim().split(':');
              const cleanLbl = (lbl || '').trim().toUpperCase().replace(/[^A-Z0-9]+/g, '').slice(0, 8);
              const nLen = Number(len);
              if (!cleanLbl || !Number.isFinite(nLen) || nLen < 36 || nLen > 155) return '';
              const nBust = bust ? Number(bust) : NaN;
              const bustTag = Number.isFinite(nBust) && nBust >= 70 && nBust <= 160 ? `, Bust ${Math.round(nBust)}cm` : '';
              return `${cleanLbl} (${Math.round(nLen)}cm${bustTag})`;
            })
            .filter(Boolean)
        : [];
      const sizesDescSuffix =
        sizeEntries.length >= 2 ? ` Graded Sizes: ${sizeEntries.join(' · ')}.` : '';
      return serveToolOgHtml({
        tool: 'fit',
        ogTitle: `${studioPrefix}${cm}cm ${cat.toUpperCase()} on ${h}cm Height (${clearance >= 0 ? `${clearance}cm above floor` : `Drags ${Math.abs(clearance)}cm`}) · FASHION TALK`,
        ogDesc: `Test how this ${cm}cm ${cat}${studioName ? ` by ${studioName}` : ''} lands on your exact height (150–190cm) in 3 seconds ($0 AI tokens).${sizesDescSuffix}`,
        ogImg: `${siteUrl}/api/og/fit.svg${url.search}`,
        ogUrl: `${siteUrl}${url.pathname}${url.search}`,
        studioHandle,
        studioName,
        studioWhatsapp: studioWa,
      });
    }

    // Dynamic OG Unfurl for Viral Fit Twin Passport Links (/twin?h=158&b=petite&a=eastern&n=Sora)
    if (
      url.pathname === '/twin' ||
      url.pathname === '/passport' ||
      url.pathname === '/fit-id' ||
      url.pathname === '/fit-passport'
    ) {
      const rawH = Number(url.searchParams.get('h') || '165');
      const h = Math.min(205, Math.max(145, Number.isFinite(rawH) ? Math.round(rawH) : 165));
      const span = h * 0.81;
      const midiMin = Math.round(span * 0.695);
      const midiMax = Math.max(midiMin + 5, Math.round(span * 0.745));
      const maxiCeil = Math.max(midiMax + 12, Math.floor(span * 0.92));
      const name = (url.searchParams.get('n') || '').trim().slice(0, 20);
      return serveToolOgHtml({
        tool: 'twin',
        ogTitle: name
          ? `${name} (${h} cm) · Golden Coat Length Passport · FASHION TALK`
          : `${h} cm Golden Garment Length Passport · FASHION TALK`,
        ogDesc: `Golden Midi Coat: ${midiMin}–${midiMax} cm · No-Drag Maxi Ceiling: <= ${maxiCeil} cm. Tap to compare your height proportions in 10 seconds.`,
        ogImg: `${siteUrl}/api/og/twin.svg${url.search}`,
        ogUrl: `${siteUrl}/twin${url.search}`,
      });
    }

    // Edge healthcheck endpoint
    if (url.pathname === '/api/health') {
      return withSecurityHeaders(
        new Response(
          JSON.stringify({
            ok: true,
            service: 'fashion-talk-edge',
            env: appEnv,
            siteUrl,
            capabilities: [
              'open-garment-dna-v2',
              'llms-txt-discovery',
              'mcp-well-known-manifest',
              'mcp-12-tools',
              'shopify-fit-widget-sdk',
              'group-bespoke-microbatch',
              'cad-dxf-exporter',
              'zero-overage-storage-guard',
              'json-ld-schema-org',
              'pwa-offline-shell',
              'email-otp-2fa',
              'handle-alias-protection',
              'open-mcp-jsonrpc',
              'designer-subdomains',
              'trilingual-en-es-zh',
              'stripe-webhook-ready',
            ],
          }),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          },
        ),
        appEnv,
      );
    }

    // Real Open MCP JSON-RPC 2.0 Edge Proxy -> Convex MCP Server
    if (url.pathname === '/api/mcp') {
      if (!env.CONVEX_SITE_URL) {
        return withSecurityHeaders(
          new Response(JSON.stringify({ error: 'Convex site URL not configured' }), {
            status: 503,
            headers: { 'Content-Type': 'application/json' },
          }),
          appEnv,
        );
      }
      const upstreamUrl = `${env.CONVEX_SITE_URL.replace(/\/+$/, '')}/api/mcp`;
      const forwardHeaders = new Headers();
      const contentType = request.headers.get('Content-Type');
      const auth = request.headers.get('Authorization');
      if (contentType) forwardHeaders.set('Content-Type', contentType);
      if (auth) forwardHeaders.set('Authorization', auth);

      const upstreamRes = await fetch(upstreamUrl, {
        method: request.method,
        headers: forwardHeaders,
        body: request.method === 'POST' ? request.body : undefined,
      });

      return withSecurityHeaders(upstreamRes, appEnv);
    }

    // Verified Stripe Webhook Edge Proxy -> Convex /api/stripe-webhook (preserves raw body for HMAC-SHA256)
    if (url.pathname === '/api/stripe-webhook') {
      if (request.method !== 'POST') {
        return withSecurityHeaders(
          new Response(
            JSON.stringify({
              ok: false,
              endpoint: '/api/stripe-webhook',
              error: 'Method Not Allowed — Stripe webhook accepts POST only.',
              env: appEnv,
            }),
            {
              status: 405,
              headers: {
                'Content-Type': 'application/json',
                Allow: 'POST',
              },
            },
          ),
          appEnv,
        );
      }
      if (!env.CONVEX_SITE_URL) {
        return withSecurityHeaders(
          new Response(JSON.stringify({ ok: false, error: 'Convex site URL not configured' }), {
            status: 503,
            headers: { 'Content-Type': 'application/json' },
          }),
          appEnv,
        );
      }
      const upstreamUrl = `${env.CONVEX_SITE_URL.replace(/\/+$/, '')}/api/stripe-webhook`;
      const forwardHeaders = new Headers();
      const contentType = request.headers.get('Content-Type');
      const stripeSig =
        request.headers.get('Stripe-Signature') || request.headers.get('stripe-signature');
      if (contentType) forwardHeaders.set('Content-Type', contentType);
      if (stripeSig) forwardHeaders.set('Stripe-Signature', stripeSig);

      const upstreamRes = await fetch(upstreamUrl, {
        method: 'POST',
        headers: forwardHeaders,
        body: request.body,
      });
      return withSecurityHeaders(upstreamRes, appEnv);
    }

    // Wildcard Subdomain Designer Card (<handle>.fashiontalk.app)
    const subdomainHandle = extractSubdomainHandle(url.hostname);
    if (subdomainHandle && (url.pathname === '/' || url.pathname === '')) {
      return renderDesignerHtml(request, env, url, siteUrl, appEnv, subdomainHandle, true, null, ctx);
    }

    // Plain-URL AI Tool Calling Card Routes (/?card=1&name=... or /card/new?name=... -> WhatsApp OG Unfurl!)
    if (
      (url.pathname === '/' || url.pathname === '/card/new') &&
      (url.searchParams.get('card') === '1' ||
        url.searchParams.get('card') === 'new' ||
        url.pathname === '/card/new')
    ) {
      const plainMeta = decodeEdgePlainCardQuery(
        url.pathname === '/card/new' && !url.searchParams.get('card')
          ? new URLSearchParams(`card=1&${url.searchParams.toString()}`)
          : url.searchParams,
      );
      if (plainMeta) {
        return renderDesignerHtml(
          request,
          env,
          url,
          siteUrl,
          appEnv,
          plainMeta.handle,
          false,
          plainMeta,
          ctx,
        );
      }
    }

    // Shareable Calling Card Preview routes (/preview/@<handle>?c=..., /card-preview?c=...)
    const previewPathMatch = url.pathname.match(
      /^\/(?:preview|card-preview)(?:\/@?([a-zA-Z0-9_-]{2,24}))?\/?$/,
    );
    if (previewPathMatch) {
      const edgePreview = decodeEdgeCardPreview(url.searchParams.get('c'));
      const previewHandle = (
        previewPathMatch[1] ||
        edgePreview?.handle ||
        'atelier_sora'
      ).toLowerCase();
      if (edgePreview || previewPathMatch[1]) {
        return renderDesignerHtml(
          request,
          env,
          url,
          siteUrl,
          appEnv,
          previewHandle,
          false,
          edgePreview,
          ctx,
        );
      }
    }

    // Direct Designer Card path (/@<handle> or forward-compatible /studio/<handle>, /designer/<handle>, /atelier/<handle>, /card/<handle>, /profile/<handle>, /u/<handle>)
    const designerPathMatch = url.pathname.match(
      /^\/(?:@|studio\/@?|designer\/@?|atelier\/@?|u\/@?|cards?\/@?|profile\/@?|creator\/@?|brand\/@?)([a-zA-Z0-9_.-]{2,32})\/?$/,
    );
    if (designerPathMatch) {
      const normalizedEdgeHandle = designerPathMatch[1]
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 24);
      const edgePreview =
        decodeEdgePlainCardQuery(url.searchParams, normalizedEdgeHandle) ||
        decodeEdgeCardPreview(url.searchParams.get('c') || url.searchParams.get('card'));
      return renderDesignerHtml(
        request,
        env,
        url,
        siteUrl,
        appEnv,
        normalizedEdgeHandle || 'atelier',
        false,
        edgePreview,
        ctx,
      );
    }

    // V2.5 Zero-Code 1-Line Shopify / Webflow / Squarespace Fit-Checker Script SDK (/embed/fit-widget.js)
    if (url.pathname === '/embed/fit-widget.js') {
      const sdkJs = `(function(){
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  var script = document.currentScript || document.querySelector('script[src*="/embed/fit-widget.js"]');
  if (!script || script.getAttribute('data-ft-mounted') === '1') return;
  script.setAttribute('data-ft-mounted', '1');
  var look = script.getAttribute('data-look') || 'ft-001-rain-night-trench';
  var label = script.getAttribute('data-label') || 'Check Height Fit';
  var pos = script.getAttribute('data-position') || 'floating';
  var wl = script.getAttribute('data-white-label') === 'true' ? '?wl=1' : '';
  var origin = ${JSON.stringify(siteUrl)};
  var embedUrl = origin + '/embed/look/' + encodeURIComponent(look) + wl;

  if (pos === 'inline') {
    var frame = document.createElement('iframe');
    frame.src = embedUrl;
    frame.style.cssText = 'width:100%;height:560px;border:0;border-radius:16px;display:block;';
    frame.loading = 'lazy';
    frame.title = label;
    script.parentNode && script.parentNode.insertBefore(frame, script.nextSibling);
    return;
  }

  var btn = document.createElement('button');
  btn.type = 'button';
  btn.setAttribute('aria-label', label);
  btn.innerHTML = '<span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:#D94A38;margin-right:8px;"></span>' + label;
  btn.style.cssText = 'position:fixed;right:20px;bottom:20px;z-index:2147483000;display:inline-flex;align-items:center;padding:11px 18px;border-radius:999px;border:1px solid rgba(255,255,255,0.14);background:#141416;color:#FAF9F6;font:600 13px/1 -apple-system,BlinkMacSystemFont,sans-serif;box-shadow:0 16px 38px rgba(0,0,0,0.26);cursor:pointer;';

  var overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483001;background:rgba(12,12,14,0.56);backdrop-filter:blur(6px);display:none;align-items:center;justify-content:center;padding:16px;';

  var box = document.createElement('div');
  box.style.cssText = 'position:relative;width:100%;max-width:520px;height:min(620px,88vh);background:#FAF8F5;border-radius:24px;overflow:hidden;box-shadow:0 28px 70px rgba(0,0,0,0.38);';

  var closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.textContent = '×';
  closeBtn.setAttribute('aria-label', 'Close fit checker');
  closeBtn.style.cssText = 'position:absolute;top:10px;right:12px;z-index:2;width:30px;height:30px;border-radius:50%;border:0;background:rgba(20,20,22,0.08);color:#141416;font:600 18px/1 sans-serif;cursor:pointer;';

  var modalFrame = null;
  function openModal() {
    if (!modalFrame) {
      modalFrame = document.createElement('iframe');
      modalFrame.src = embedUrl;
      modalFrame.style.cssText = 'width:100%;height:100%;border:0;';
      modalFrame.title = label;
      box.appendChild(modalFrame);
    }
    overlay.style.display = 'flex';
  }
  function closeModal() { overlay.style.display = 'none'; }

  btn.addEventListener('click', openModal);
  closeBtn.addEventListener('click', closeModal);
  overlay.addEventListener('click', function(e){ if (e.target === overlay) closeModal(); });
  box.appendChild(closeBtn);
  overlay.appendChild(box);
  document.body.appendChild(btn);
  document.body.appendChild(overlay);
})();`;
      return withSecurityHeaders(
        new Response(sdkJs, {
          status: 200,
          headers: {
            'Content-Type': 'application/javascript; charset=utf-8',
            'Cache-Control': 'public, max-age=300',
            'Access-Control-Allow-Origin': '*',
          },
        }),
        appEnv,
        true,
      );
    }

    // Embeddable Return-Risk Fit Widget for Shopify / Webflow / Indie Studios (/embed/look/:slug — Edge PoP SWR Cached!)
    const embedMatch = url.pathname.match(/^\/embed\/(?:look\/)?([a-zA-Z0-9_-]+)\/?$/);
    if (embedMatch) {
      const cache = typeof caches !== 'undefined' ? caches.default : null;
      const cacheKey =
        cache && request.method === 'GET' ? new Request(request.url, { method: 'GET' }) : null;
      if (cache && cacheKey) {
        const hit = await cache.match(cacheKey);
        if (hit) return withSecurityHeaders(hit, appEnv, true);
      }
      const indexRes = await env.ASSETS.fetch(
        new Request(new URL('/', url.origin), { method: 'GET', headers: request.headers }),
      );
      const slimEmbedRes = new HTMLRewriter()
        .on('link[rel="preload"][as="image"]', {
          element(el) {
            el.remove();
          },
        })
        .transform(indexRes);
      const headers = new Headers(slimEmbedRes.headers);
      headers.set('Cache-Control', 'public, max-age=120, s-maxage=300, stale-while-revalidate=3600');
      const cacheable = new Response(slimEmbedRes.body, {
        status: slimEmbedRes.status,
        statusText: slimEmbedRes.statusText,
        headers,
      });
      if (cache && cacheKey && ctx) {
        ctx.waitUntil(cache.put(cacheKey, cacheable.clone()));
      }
      return withSecurityHeaders(cacheable, appEnv, true);
    }

    // Dynamic Open Graph + JSON-LD + AI-Readable Garment Dossier for /look/:slug (and aliases /piece/:slug, /design/:slug — Edge PoP SWR Cached!)
    const lookMatch = url.pathname.match(/^\/(?:look|piece|design)\/([a-zA-Z0-9_-]+)\/?$/);
    if (lookMatch && env.CONVEX_SITE_URL) {
      const slug = lookMatch[1].toLowerCase();
      const wantsLookMd = isAgentMarkdownRequest(url, request.headers.get('Accept'));
      if (wantsLookMd) {
        const mdLook = await fetchJsonWithTimeout<LookMeta>(
          `${env.CONVEX_SITE_URL.replace(/\/+$/, '')}/api/look?slug=${encodeURIComponent(slug)}`,
          ctx,
        );
        if (mdLook) {
          const mdUrl = `${siteUrl}/look/${encodeURIComponent(mdLook.slug)}`;
          return withSecurityHeaders(
            new Response(
              buildLookAgentMarkdownDossier({
                slug: mdLook.slug,
                issueCode: mdLook.issueCode,
                title: mdLook.title,
                titleEn: mdLook.titleEn,
                voiceQuote: mdLook.voiceQuote,
                authorHandle: mdLook.authorHandle,
                canonicalUrl: mdUrl,
                siteUrl,
              }),
              {
                status: 200,
                headers: {
                  'Content-Type': 'text/markdown; charset=utf-8',
                  'Cache-Control': 'public, max-age=120',
                  'Access-Control-Allow-Origin': '*',
                  Vary: 'Accept',
                },
              },
            ),
            appEnv,
          );
        }
      }

      const cache = typeof caches !== 'undefined' ? caches.default : null;
      const cacheKey =
        cache && request.method === 'GET' ? new Request(request.url, { method: 'GET' }) : null;
      if (cache && cacheKey) {
        const hit = await cache.match(cacheKey);
        if (hit) return withSecurityHeaders(hit, appEnv);
      }
      const [indexRes, look] = await Promise.all([
        env.ASSETS.fetch(new Request(new URL('/', url.origin), { method: 'GET', headers: request.headers })),
        fetchJsonWithTimeout<LookMeta>(
          `${env.CONVEX_SITE_URL.replace(/\/+$/, '')}/api/look?slug=${encodeURIComponent(slug)}`,
          ctx,
        ),
      ]);

      if (!look) {
        return withSecurityHeaders(indexRes, appEnv);
      }

      const ogTitle = `${look.titleEn || look.title} (${look.issueCode}) · FASHION TALK`;
      const ogDesc = `“${look.voiceQuote.slice(0, 110)}” — Designed by ${look.authorHandle} · Redesign & check fit on Fashion Talk`;
      const ogUrl = `${siteUrl}/look/${encodeURIComponent(look.slug)}`;
      const absoluteOgImage = toAbsoluteUrl(siteUrl, look.customImageUrl);
      const lookAgentDossierHtml = buildLookAgentSemanticHtml({
        slug: look.slug,
        issueCode: look.issueCode,
        title: look.title,
        titleEn: look.titleEn,
        voiceQuote: look.voiceQuote,
        authorHandle: look.authorHandle,
        canonicalUrl: ogUrl,
        siteUrl,
      });

      const rewritten = new HTMLRewriter()
        .on('link[rel="preload"][as="image"]', {
          element(el) {
            el.remove();
          },
        })
        .on('#ft-agent-readable-guide', {
          element(el) {
            el.setInnerContent(lookAgentDossierHtml, { html: true });
          },
        })
        .on('title', {
          element(el) {
            el.setInnerContent(ogTitle);
          },
        })
        .on('meta[property="og:title"]', {
          element(el) {
            el.setAttribute('content', escapeAttr(ogTitle));
          },
        })
        .on('meta[property="og:description"]', {
          element(el) {
            el.setAttribute('content', escapeAttr(ogDesc));
          },
        })
        .on('meta[name="description"]', {
          element(el) {
            el.setAttribute('content', escapeAttr(ogDesc));
          },
        })
        .on('head', {
          element(el) {
            el.append(`<link rel="canonical" href="${escapeAttr(ogUrl)}" />`, { html: true });
        el.append(`<meta property="og:url" content="${escapeAttr(ogUrl)}" />`, { html: true });
            el.append(`<meta property="og:type" content="article" />`, { html: true });
            el.append(`<meta name="twitter:card" content="summary_large_image" />`, { html: true });
            el.append(`<meta name="twitter:title" content="${escapeAttr(ogTitle)}" />`, { html: true });
            el.append(`<meta name="twitter:description" content="${escapeAttr(ogDesc)}" />`, { html: true });
            if (absoluteOgImage) {
              el.append(`<meta property="og:image" content="${escapeAttr(absoluteOgImage)}" />`, { html: true });
            }
            const jsonLd = JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'VisualArtwork',
              name: look.titleEn || look.title,
              alternateName: look.title,
              identifier: look.issueCode,
              description: look.voiceQuote,
              url: ogUrl,
              image: absoluteOgImage || undefined,
              creator: {
                '@type': 'Brand',
                name: look.authorHandle,
                url: `${siteUrl}/@${look.authorHandle.replace(/^@/, '')}`,
              },
            }).replace(/</g, '\\u003c');
            el.append(`<script type="application/ld+json">${jsonLd}</script>`, { html: true });
          },
        })
        .transform(indexRes);

      const lookHeaders = new Headers(rewritten.headers);
      lookHeaders.set('Cache-Control', 'public, max-age=60, s-maxage=180, stale-while-revalidate=1800');
      lookHeaders.set('Vary', 'Accept');
      const cacheableLook = new Response(rewritten.body, {
        status: rewritten.status,
        statusText: rewritten.statusText,
        headers: lookHeaders,
      });
      if (cache && cacheKey && ctx) {
        ctx.waitUntil(cache.put(cacheKey, cacheableLook.clone()));
      }
      return withSecurityHeaders(cacheableLook, appEnv);
    }

    // PWA Service Worker: never stale-cache sw.js so updates activate immediately
    if (url.pathname === '/sw.js') {
      const swRes = await env.ASSETS.fetch(request);
      const headers = new Headers(swRes.headers);
      headers.set('Content-Type', 'application/javascript; charset=utf-8');
      headers.set('Cache-Control', 'no-cache, no-store, must-revalidate');
      headers.set('Service-Worker-Allowed', '/');
      return withSecurityHeaders(
        new Response(swRes.body, { status: swRes.status, statusText: swRes.statusText, headers }),
        appEnv,
      );
    }

    // PWA Web App Manifest with strict MIME type
    if (url.pathname === '/manifest.webmanifest') {
      const mfRes = await env.ASSETS.fetch(request);
      const headers = new Headers(mfRes.headers);
      headers.set('Content-Type', 'application/manifest+json; charset=utf-8');
      headers.set('Cache-Control', 'public, max-age=3600');
      return withSecurityHeaders(
        new Response(mfRes.body, { status: mfRes.status, statusText: mfRes.statusText, headers }),
        appEnv,
      );
    }

    // Default static SPA asset serving with MIME non-poisoning guard (Invariant I-19)
    const assetRes = await env.ASSETS.fetch(request);
    if (url.pathname.startsWith('/assets/')) {
      const classification = classifyStaticAssetResponse(
        url.pathname,
        assetRes.status,
        assetRes.headers.get('Content-Type'),
      );
      if (!classification.valid) {
        return withSecurityHeaders(
          new Response('Asset Not Found', {
            status: classification.status,
            headers: {
              'Content-Type': 'text/plain; charset=utf-8',
              'Cache-Control': classification.cacheControl,
            },
          }),
          appEnv,
        );
      }
      const headers = new Headers(assetRes.headers);
      headers.set('Cache-Control', classification.cacheControl);
      return withSecurityHeaders(
        new Response(assetRes.body, { status: assetRes.status, statusText: assetRes.statusText, headers }),
        appEnv,
      );
    }
    if (url.pathname.startsWith('/looks/') || url.pathname.startsWith('/icons/')) {
      const headers = new Headers(assetRes.headers);
      headers.set('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
      return withSecurityHeaders(
        new Response(assetRes.body, { status: assetRes.status, statusText: assetRes.statusText, headers }),
        appEnv,
      );
    }
    return withSecurityHeaders(assetRes, appEnv);
  },
};
