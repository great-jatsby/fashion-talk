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
}

const RESERVED_SUBDOMAINS = new Set(['www', 'staging', 'api', 'app', 'admin', 'mail', 'mcp']);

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

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 1800): Promise<T | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function renderDesignerHtml(
  request: Request,
  env: Env,
  url: URL,
  siteUrl: string,
  appEnv: string,
  handle: string,
  isSubdomain: boolean,
): Promise<Response> {
  const [indexRes, designer] = await Promise.all([
    env.ASSETS.fetch(new Request(new URL('/', url.origin), { method: 'GET', headers: request.headers })),
    env.CONVEX_SITE_URL
      ? fetchJsonWithTimeout<DesignerMeta>(
          `${env.CONVEX_SITE_URL.replace(/\/+$/, '')}/api/designer?handle=${encodeURIComponent(handle)}`,
        )
      : Promise.resolve(null),
  ]);

  const ogTitle = designer
    ? `${designer.displayName} (@${designer.handle}) · FASHION TALK Atelier`
    : `@${handle} · FASHION TALK Atelier`;
  const ogDesc = designer
    ? `${designer.bio.slice(0, 130)} · ${designer.location} · ${designer.lookCount} looks on ${handle}.fashiontalk.app`
    : `Voice-first fashion atelier & digital calling card for @${handle} on Fashion Talk.`;
  const ogUrl = isSubdomain ? `https://${url.hostname}/` : `${siteUrl}/@${encodeURIComponent(handle)}`;
  const absoluteImg = toAbsoluteUrl(siteUrl, designer?.coverImageUrl);

  const rewritten = new HTMLRewriter()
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
        el.append(`<meta property="og:url" content="${escapeAttr(ogUrl)}" />`, { html: true });
        el.append(`<meta property="og:type" content="profile" />`, { html: true });
        el.append(`<meta name="twitter:card" content="summary_large_image" />`, { html: true });
        el.append(`<meta name="twitter:title" content="${escapeAttr(ogTitle)}" />`, { html: true });
        el.append(`<meta name="twitter:description" content="${escapeAttr(ogDesc)}" />`, { html: true });
        if (absoluteImg) {
          el.append(`<meta property="og:image" content="${escapeAttr(absoluteImg)}" />`, { html: true });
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

  return withSecurityHeaders(rewritten, appEnv);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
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

    // AI-Agent Discovery Standard: /llms.txt (Open Garment DNA Protocol & Live 12-Tool MCP)
    if (url.pathname === '/llms.txt') {
      const llmsTxt = [
        `# FASHION TALK — Open Garment DNA Protocol, Studio Calling Card Network & 12-Tool MCP Server`,
        ``,
        `> Public-good, zero-platform-AI-token-burn fashion design & iteration network where humans and their own AI agents (Claude, ChatGPT, Cursor, Perplexity, OpenClaw) inspect design details, critique & iterate silhouettes, verify height-fit physics, co-back zero-inventory Group-Bespoke micro-batches, export 1:1 .DXF CAD starter blocks, and discover independent studios.`,
        ``,
        `## Machine-Readable Discovery Endpoints (CORS Open)`,
        `- GET ${siteUrl}/.well-known/mcp.json — Standard MCP Server Discovery Manifest`,
        `- POST ${siteUrl}/api/mcp — Streamable HTTP JSON-RPC 2.0 MCP Server (12 tools)`,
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
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'public, max-age=300',
            'Access-Control-Allow-Origin': '*',
          },
        }),
        appEnv,
      );
    }

    // Machine-Readable Open Feeds: /api/studios.json, /api/feed.json, and /@:handle/card.json
    if ((url.pathname === '/api/studios.json' || url.pathname === '/api/studios') && env.CONVEX_SITE_URL) {
      const upstreamRes = await fetch(`${env.CONVEX_SITE_URL.replace(/\/+$/, '')}/api/studios`);
      return withSecurityHeaders(upstreamRes, appEnv);
    }
    if ((url.pathname === '/api/feed.json' || url.pathname === '/api/feed') && env.CONVEX_SITE_URL) {
      const upstreamRes = await fetch(`${env.CONVEX_SITE_URL.replace(/\/+$/, '')}/api/feed`);
      return withSecurityHeaders(upstreamRes, appEnv);
    }
    const cardJsonMatch = url.pathname.match(/^\/@([a-zA-Z0-9_-]{2,24})\/card\.json$/);
    if (cardJsonMatch && env.CONVEX_SITE_URL) {
      const h = cardJsonMatch[1].toLowerCase();
      const upstreamRes = await fetch(
        `${env.CONVEX_SITE_URL.replace(/\/+$/, '')}/api/designer?handle=${encodeURIComponent(h)}`,
      );
      return withSecurityHeaders(upstreamRes, appEnv);
    }

    // Raw Open-Source Garment DNA JSON endpoint: /look/:slug/dna.json or /api/look/:slug/dna.json
    const dnaMatch = url.pathname.match(/^\/(?:api\/)?look\/([a-zA-Z0-9_-]+)\/dna\.json$/);
    if (dnaMatch && env.CONVEX_SITE_URL) {
      const slug = dnaMatch[1];
      const upstreamUrl = `${env.CONVEX_SITE_URL.replace(/\/+$/, '')}/api/look-dna?slug=${encodeURIComponent(slug)}`;
      const upstreamRes = await fetch(upstreamUrl, { method: 'GET' });
      return withSecurityHeaders(upstreamRes, appEnv);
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
      return renderDesignerHtml(request, env, url, siteUrl, appEnv, subdomainHandle, true);
    }

    // Direct Designer Card path (/@<handle> or fault-tolerant /studio/<handle>, /designer/<handle>, /u/<handle>)
    const designerPathMatch = url.pathname.match(
      /^\/(?:@|studio\/@?|designer\/@?|u\/@?)([a-zA-Z0-9_-]{2,24})\/?$/,
    );
    if (designerPathMatch) {
      return renderDesignerHtml(
        request,
        env,
        url,
        siteUrl,
        appEnv,
        designerPathMatch[1].toLowerCase(),
        false,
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

    // Embeddable Return-Risk Fit Widget for Shopify / Webflow / Indie Studios (/embed/look/:slug)
    const embedMatch = url.pathname.match(/^\/embed\/(?:look\/)?([a-zA-Z0-9_-]+)\/?$/);
    if (embedMatch) {
      const indexRes = await env.ASSETS.fetch(
        new Request(new URL('/', url.origin), { method: 'GET', headers: request.headers }),
      );
      return withSecurityHeaders(indexRes, appEnv, true);
    }

    // Dynamic Open Graph + JSON-LD metadata injection for /look/:slug (and aliases /piece/:slug, /design/:slug)
    const lookMatch = url.pathname.match(/^\/(?:look|piece|design)\/([a-zA-Z0-9_-]+)\/?$/);
    if (lookMatch && env.CONVEX_SITE_URL) {
      const slug = lookMatch[1].toLowerCase();
      const [indexRes, look] = await Promise.all([
        env.ASSETS.fetch(new Request(new URL('/', url.origin), { method: 'GET', headers: request.headers })),
        fetchJsonWithTimeout<LookMeta>(
          `${env.CONVEX_SITE_URL.replace(/\/+$/, '')}/api/look?slug=${encodeURIComponent(slug)}`,
        ),
      ]);

      if (!look) {
        return withSecurityHeaders(indexRes, appEnv);
      }

      const ogTitle = `${look.titleEn || look.title} (${look.issueCode}) · FASHION TALK`;
      const ogDesc = `“${look.voiceQuote.slice(0, 110)}” — Designed by ${look.authorHandle} · Redesign & check fit on Fashion Talk`;
      const ogUrl = `${siteUrl}/look/${encodeURIComponent(look.slug)}`;
      const absoluteOgImage = toAbsoluteUrl(siteUrl, look.customImageUrl);

      const rewritten = new HTMLRewriter()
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

      return withSecurityHeaders(rewritten, appEnv);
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

    // Default static SPA asset serving with edge-grade cache headers
    const assetRes = await env.ASSETS.fetch(request);
    if (url.pathname.startsWith('/assets/')) {
      const headers = new Headers(assetRes.headers);
      headers.set('Cache-Control', 'public, max-age=31536000, immutable');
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
