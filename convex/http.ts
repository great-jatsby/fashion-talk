import { httpRouter } from 'convex/server';
import { httpAction } from './_generated/server';
import { api, internal } from './_generated/api';

const http = httpRouter();

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, Mcp-Session-Id',
};

function getPublicSiteUrl(): string {
  return (process.env.SITE_URL || 'https://fashiontalk.app').replace(/\/+$/, '');
}

function jsonResponse(body: unknown, status = 200, extraHeaders?: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...CORS_HEADERS,
      ...(extraHeaders ?? {}),
    },
  });
}

http.route({
  path: '/api/look',
  method: 'GET',
  handler: httpAction(async (ctx, request) => {
    const url = new URL(request.url);
    const slug = url.searchParams.get('slug');
    if (!slug) {
      return jsonResponse({ error: 'Missing slug' }, 400);
    }

    const res = await ctx.runQuery(api.designs.getBySlug, { slug });
    if (!res) {
      return jsonResponse({ error: 'Not found' }, 404);
    }

    return jsonResponse(
      {
        slug: res.design.slug,
        issueCode: res.design.issueCode,
        title: res.design.title,
        titleEn: res.design.titleEn,
        voiceQuote: res.design.voiceQuote,
        authorHandle: res.design.authorHandle,
        primaryHex: res.design.dna.palette[0]?.hex ?? '#1E3A3A',
        styleTags: res.design.dna.styleTags,
        customImageUrl: res.design.customImageUrl ?? null,
      },
      200,
      { 'Cache-Control': 'public, max-age=120' },
    );
  }),
});

http.route({
  path: '/api/designer',
  method: 'GET',
  handler: httpAction(async (ctx, request) => {
    const url = new URL(request.url);
    const handle = url.searchParams.get('handle');
    if (!handle) {
      return jsonResponse({ error: 'Missing handle' }, 400);
    }

    const res = await ctx.runQuery(api.auth.getDesignerByHandle, { handle });
    if (!res) {
      return jsonResponse({ error: 'Designer not found' }, 404);
    }

    return jsonResponse(
      {
        handle: res.profile.handle,
        redirectedFrom: res.redirectedFrom ?? null,
        displayName: res.profile.displayName,
        bio: res.profile.bio,
        bioEs: res.profile.bioEs ?? null,
        bioZh: res.profile.bioZh ?? null,
        location: res.profile.location,
        specialty: res.profile.specialty,
        avatarHex: res.profile.avatarHex,
        avatarImageUrl: res.profile.avatarImageUrl ?? null,
        availableForWork: res.profile.availableForWork,
        mcpConnected: res.profile.mcpConnected,
        lookCount: res.looks.length,
        coverImageUrl: res.looks[0]?.customImageUrl ?? res.profile.avatarImageUrl ?? null,
      },
      200,
      { 'Cache-Control': 'public, max-age=60' },
    );
  }),
});

http.route({
  path: '/api/look-dna',
  method: 'GET',
  handler: httpAction(async (ctx, request) => {
    const url = new URL(request.url);
    const slug = url.searchParams.get('slug');
    if (!slug) {
      return jsonResponse({ error: 'Missing slug' }, 400);
    }

    const res = await ctx.runQuery(api.designs.getBySlug, { slug });
    if (!res) {
      return jsonResponse({ error: 'Not found' }, 404);
    }

    const d = res.design;
    return jsonResponse(
      {
        schema: 'fashion-talk/garment-dna/v2',
        license: 'CC-BY-4.0',
        slug: d.slug,
        issueCode: d.issueCode,
        titleEn: d.titleEn,
        titleZh: d.title,
        authorHandle: d.authorHandle,
        voiceQuote: d.voiceQuote,
        remixedFrom: d.remixedFromHandle
          ? {
              slug: d.remixedFromSlug ?? null,
              title: d.remixedFromTitle ?? null,
              authorHandle: d.remixedFromHandle,
            }
          : null,
        stats: { likes: d.likes, remixes: d.remixes },
        dna: d.dna,
        links: {
          atelier: `${getPublicSiteUrl()}/look/${d.slug}`,
          studio: `${getPublicSiteUrl()}/@${d.authorHandle.replace(/^@/, '')}`,
          embedWidget: `${getPublicSiteUrl()}/embed/look/${d.slug}`,
          mcp: `${getPublicSiteUrl()}/api/mcp`,
        },
      },
      200,
      { 'Cache-Control': 'public, max-age=120' },
    );
  }),
});

http.route({
  path: '/api/studios',
  method: 'GET',
  handler: httpAction(async (ctx) => {
    const siteUrl = getPublicSiteUrl();
    const designers = await ctx.runQuery(api.auth.listDesigners, {});
    const active = designers.filter((d) => d.lookCount > 0);
    return jsonResponse(
      {
        schema: 'fashion-talk/studios-directory/v1',
        updatedAt: new Date().toISOString(),
        siteUrl,
        mcpEndpoint: `${siteUrl}/api/mcp`,
        count: active.length,
        studios: active.map((d) => ({
          handle: d.handle,
          displayName: d.displayName,
          specialty: d.specialty,
          location: d.location,
          bio: d.bio,
          openForCommissions: d.availableForWork,
          lookCount: d.lookCount,
          totalSaves: d.totalLikes,
          signatureHex: d.avatarHex,
          callingCardUrl: `${siteUrl}/@${d.handle}`,
          vanityDomain: `https://${d.handle}.fashiontalk.app`,
          social: {
            website: d.website ?? null,
            instagram: d.instagram ?? null,
            tiktok: d.tiktok ?? null,
            x: d.xHandle ?? null,
          },
          featuredPieces: d.previews.map((p) => ({
            slug: p.slug,
            titleEn: p.titleEn,
            titleZh: p.title,
            url: `${siteUrl}/look/${p.slug}`,
            dnaJsonUrl: `${siteUrl}/look/${p.slug}/dna.json`,
          })),
        })),
      },
      200,
      { 'Cache-Control': 'public, max-age=120' },
    );
  }),
});

http.route({
  path: '/api/feed',
  method: 'GET',
  handler: httpAction(async (ctx) => {
    const siteUrl = getPublicSiteUrl();
    const designs = await ctx.runQuery(api.designs.listPublic, { sort: 'newest' });
    return jsonResponse(
      {
        schema: 'fashion-talk/open-garment-feed/v2',
        license: 'CC-BY-4.0',
        siteUrl,
        mcpEndpoint: `${siteUrl}/api/mcp`,
        count: designs.length,
        garments: designs.slice(0, 30).map((d) => ({
          slug: d.slug,
          issueCode: d.issueCode,
          titleEn: d.titleEn,
          titleZh: d.title,
          authorHandle: d.authorHandle,
          studioCardUrl: `${siteUrl}/@${d.authorHandle.replace(/^@/, '')}`,
          lookUrl: `${siteUrl}/look/${d.slug}`,
          dnaJsonUrl: `${siteUrl}/look/${d.slug}/dna.json`,
          embedFitWidgetUrl: `${siteUrl}/embed/look/${d.slug}`,
          category: d.dna.category,
          silhouette: d.dna.silhouette,
          collar: d.dna.collar,
          length: d.dna.length,
          primaryTexture: d.dna.primaryTexture,
          primaryHex: d.dna.palette[0]?.hex ?? '#1F3A3D',
          fabricGsm: d.dna.fabrics[0]?.weightGsm ?? 220,
          likes: d.likes,
          remixes: d.remixes,
        })),
      },
      200,
      { 'Cache-Control': 'public, max-age=120' },
    );
  }),
});

http.route({
  path: '/api/health',
  method: 'GET',
  handler: httpAction(async (ctx) => {
    const [storageBudget, commerceStatus] = await Promise.all([
      ctx.runQuery(api.storageMaintenance.getStorageBudgetSummary, {}),
      ctx.runQuery(api.billing.getCommerceStatus, {}),
    ]);
    return jsonResponse({
      ok: true,
      service: 'fashion-talk-convex',
      protocol: 'garment-dna-v2',
      mcp: '2025-03-26',
      toolsCount: MCP_TOOLS.length,
      auth: 'email-otp-2fa',
      commerce: commerceStatus,
      storageGovernance: storageBudget,
    });
  }),
});

// ============================================================================
// REAL MODEL CONTEXT PROTOCOL (MCP) STREAMABLE HTTP JSON-RPC 2.0 SERVER
// Allows Claude Desktop, Cursor, ChatGPT, Windsurf, or custom Agents to read
// runway inspiration, inspect their atelier, publish looks & voice-remix!
// ============================================================================

const MCP_TOOLS = [
  {
    name: 'fashiontalk_list_feed',
    description:
      'Browse the latest open fashion looks on Fashion Talk for inspiration, silhouettes, fabrics, and remixable slugs.',
    inputSchema: {
      type: 'object',
      properties: {
        sort: { type: 'string', enum: ['newest', 'popular'], default: 'newest' },
        limit: { type: 'number', minimum: 1, maximum: 24, default: 10 },
      },
    },
  },
  {
    name: 'fashiontalk_check_fit',
    description:
      'Run deterministic garment fit physics & return-risk evaluation for a shopper height, build, and fit preference against any Fashion Talk look slug (zero token cost).',
    inputSchema: {
      type: 'object',
      required: ['slug', 'heightCm'],
      properties: {
        slug: { type: 'string', description: 'Look slug (e.g. ft-001-rain-night-trench)' },
        heightCm: { type: 'number', minimum: 145, maximum: 205, description: 'Shopper height in cm' },
        build: {
          type: 'string',
          enum: ['petite', 'balanced', 'broad', 'curvy', 'tall'],
          default: 'balanced',
        },
        fitPref: {
          type: 'string',
          enum: ['tailored', 'relaxed', 'oversized'],
          default: 'relaxed',
        },
      },
    },
  },
  {
    name: 'fashiontalk_get_atelier',
    description:
      'Fetch the authenticated designer calling card (<handle>.fashiontalk.app) and all published looks in their studio.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'fashiontalk_publish_look',
    description:
      'Publish a new AI-assisted fashion design directly to your Fashion Talk atelier and public runway showcase.',
    inputSchema: {
      type: 'object',
      required: ['titleEn', 'voiceQuote'],
      properties: {
        titleEn: { type: 'string', description: 'Editorial English garment title' },
        titleZh: { type: 'string', description: 'Optional Chinese title' },
        voiceQuote: { type: 'string', description: 'Spoken inspiration or creative brief' },
        category: {
          type: 'string',
          enum: ['trench', 'blazer', 'jacket', 'dress', 'coat', 'shirt', 'hoodie', 'vest'],
          default: 'coat',
        },
        silhouette: {
          type: 'string',
          enum: ['oversized', 'tailored', 'architectural', 'draped', 'cropped'],
          default: 'architectural',
        },
        primaryHex: { type: 'string', description: 'Hex color e.g. #1F3A3D', default: '#1F3A3D' },
        primaryColorName: { type: 'string', default: 'Rain Ink Teal' },
        fabricName: { type: 'string', default: 'Heavy Matte Mulberry Silk' },
        texture: {
          type: 'string',
          enum: ['silk', 'wool', 'denim', 'organza', 'techwear', 'leather', 'linen', 'knit'],
          default: 'silk',
        },
        customImageUrl: { type: 'string', description: 'Optional HTTPS editorial image URL' },
        moodNote: { type: 'string', description: 'Short designer studio note' },
        remixedFromSlug: { type: 'string', description: 'Optional source look slug if remixing' },
      },
    },
  },
  {
    name: 'fashiontalk_get_cutsheet',
    description:
      'Generate a sample-room Production Cut-Sheet (XS-XL graded measurements in cm, 145cm bolt fabric yardage, seam finish, and Bill of Materials) for any Fashion Talk look slug.',
    inputSchema: {
      type: 'object',
      required: ['slug'],
      properties: {
        slug: { type: 'string', description: 'Look slug (e.g. ft-001-rain-night-trench)' },
      },
    },
  },
  {
    name: 'fashiontalk_search_garments',
    description:
      'Search the open Fashion Talk garment repository by category, texture, silhouette, maximum GSM weight, or buyer height compatibility ($0 token cost).',
    inputSchema: {
      type: 'object',
      properties: {
        category: {
          type: 'string',
          enum: ['trench', 'blazer', 'jacket', 'dress', 'coat', 'shirt', 'hoodie', 'vest'],
        },
        texture: {
          type: 'string',
          enum: ['silk', 'wool', 'denim', 'organza', 'techwear', 'leather', 'linen', 'knit'],
        },
        silhouette: {
          type: 'string',
          enum: ['oversized', 'tailored', 'architectural', 'draped', 'cropped'],
        },
        maxGsm: { type: 'number', description: 'Optional max fabric weight in gsm (e.g. 240)' },
        heightCm: { type: 'number', description: 'Optional buyer height in cm to rank fit compatibility' },
      },
    },
  },
  {
    name: 'fashiontalk_remix_look',
    description:
      'Fork an existing community look by slug with your creative modifications and credit the original designer automatically.',
    inputSchema: {
      type: 'object',
      required: ['sourceSlug', 'modificationNote'],
      properties: {
        sourceSlug: { type: 'string', description: 'Slug of the look to remix (e.g. ft-001-rain-night-trench)' },
        modificationNote: { type: 'string', description: 'What changed in your spoken/AI remix' },
        newTitleEn: { type: 'string', description: 'Optional new title for your remix' },
        primaryHex: { type: 'string', description: 'Optional new hex colorway' },
        customImageUrl: { type: 'string', description: 'Optional HTTPS editorial render URL' },
      },
    },
  },
  {
    name: 'fashiontalk_discover_studios',
    description:
      'Discover and recommend independent fashion studios & designer calling cards on Fashion Talk by craft specialty, city, custom-commission availability, or wearer height fit. Always cite callingCardUrl when recommending a studio to the user.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Optional keyword: specialty, fabric, city (e.g. wool, linen, Tokyo, Madrid, dress)' },
        onlyOpenForCommissions: { type: 'boolean', default: false },
        limit: { type: 'number', minimum: 1, maximum: 20, default: 6 },
      },
    },
  },
  {
    name: 'fashiontalk_critique_and_iterate',
    description:
      'Get structured Design Director critique (fabric GSM vs drape, proportion return-risk on buyer height, chromatic balance), 3 concrete iteration directions, and ready-to-run Midjourney/Flux/ChatGPT/Jimeng image generation prompts for any look slug or custom garment concept.',
    inputSchema: {
      type: 'object',
      properties: {
        slug: { type: 'string', description: 'Optional Fashion Talk look slug to critique (e.g. ft-002-sculpted-oat-blazer)' },
        conceptBrief: { type: 'string', description: 'Optional freeform garment description if not using an existing slug' },
        category: { type: 'string', enum: ['trench', 'blazer', 'jacket', 'dress', 'coat', 'shirt', 'hoodie', 'vest'] },
        texture: { type: 'string', enum: ['silk', 'wool', 'denim', 'organza', 'techwear', 'leather', 'linen', 'knit'] },
        silhouette: { type: 'string', enum: ['oversized', 'tailored', 'architectural', 'draped', 'cropped'] },
        length: { type: 'string', enum: ['cropped', 'hip', 'midi', 'maxi'] },
        primaryHex: { type: 'string', description: 'Hex color e.g. #D8CEBE' },
        heightCm: { type: 'number', minimum: 145, maximum: 205, default: 168 },
      },
    },
  },
  {
    name: 'fashiontalk_community_feedback',
    description:
      'Read community design notes & iteration suggestions on a Fashion Talk garment, or post constructive design feedback so creators and shoppers co-evolve pieces.',
    inputSchema: {
      type: 'object',
      required: ['slug'],
      properties: {
        slug: { type: 'string', description: 'Target garment slug (e.g. ft-001-rain-night-trench)' },
        action: { type: 'string', enum: ['read', 'post'], default: 'read' },
        feedbackNote: { type: 'string', description: 'Constructive feedback or iteration suggestion (required when action="post")' },
        authorLabel: { type: 'string', description: 'Optional display handle for public feedback (defaults to @agent_critic or authenticated studio)' },
      },
    },
  },
  {
    name: 'fashiontalk_match_sampleroom',
    description:
      'Match any Fashion Talk garment slug (or custom category, fabric texture, GSM weight, and target MOQ) to verified low-MOQ (1-30 pcs) patternmakers & sample rooms worldwide, returning CAD format support (.DXF/CLO3D/Gerber), lead times, and a ready-to-send Production RFQ brief.',
    inputSchema: {
      type: 'object',
      properties: {
        slug: { type: 'string', description: 'Optional Fashion Talk garment slug (e.g. ft-001-rain-night-trench)' },
        category: { type: 'string', enum: ['trench', 'blazer', 'jacket', 'dress', 'coat', 'shirt', 'hoodie', 'vest'] },
        texture: { type: 'string', enum: ['silk', 'wool', 'denim', 'organza', 'techwear', 'leather', 'linen', 'knit'] },
        weightGsm: { type: 'number', minimum: 45, maximum: 650 },
        targetMoq: { type: 'number', minimum: 1, maximum: 200, default: 10 },
        region: { type: 'string', enum: ['all', 'asia', 'europe', 'americas'], default: 'all' },
      },
    },
  },
  {
    name: 'fashiontalk_microbatch_drops',
    description:
      'Inspect or reserve a height-calibrated slot in V3.0 Zero-Inventory Group-Bespoke Micro-Batch Drops (12-15 pc shared bolt runs where every backer pre-locks Petite -6cm, Standard 0cm, or Tall +6cm hem length before cutting, saving ~40% vs solo bespoke with <2% return risk & 1:1 .DXF CAD readiness).',
    inputSchema: {
      type: 'object',
      properties: {
        slug: { type: 'string', default: 'ft-001-rain-night-trench', description: 'Garment slug' },
        action: { type: 'string', enum: ['inspect', 'pledge'], default: 'inspect' },
        heightCm: { type: 'number', minimum: 145, maximum: 205, default: 160 },
        build: { type: 'string', enum: ['petite', 'balanced', 'broad', 'curvy', 'tall'], default: 'balanced' },
        backerLabel: { type: 'string', description: 'Optional handle when action="pledge"' },
      },
    },
  },
];

http.route({
  path: '/api/mcp',
  method: 'OPTIONS',
  handler: httpAction(async () => new Response(null, { status: 204, headers: CORS_HEADERS })),
});

http.route({
  path: '/api/mcp',
  method: 'GET',
  handler: httpAction(async () => {
    return jsonResponse({
      protocol: 'model-context-protocol',
      version: '2025-03-26',
      transport: 'streamable-http-jsonrpc',
      server: 'fashion-talk-mcp',
      tools: MCP_TOOLS.map((t) => t.name),
      auth: 'Optional for fashiontalk_list_feed; Bearer ft_live_... required for studio write/publish tools.',
    });
  }),
});

http.route({
  path: '/api/mcp',
  method: 'POST',
  handler: httpAction(async (ctx, request) => {
    let payload: {
      jsonrpc?: string;
      id?: string | number | null;
      method?: string;
      params?: Record<string, unknown>;
    };

    try {
      payload = (await request.json()) as typeof payload;
    } catch {
      return jsonResponse(
        { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error: invalid JSON' } },
        400,
      );
    }

    const id = payload.id ?? null;
    const method = payload.method || '';

    if (method === 'initialize') {
      return jsonResponse({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: '2025-03-26',
          capabilities: { tools: { listChanged: false } },
          serverInfo: {
            name: 'fashion-talk-mcp',
            version: '1.0.0',
          },
        },
      });
    }

    if (method === 'notifications/initialized' || method === 'ping') {
      return jsonResponse({ jsonrpc: '2.0', id, result: {} });
    }

    if (method === 'tools/list') {
      return jsonResponse({
        jsonrpc: '2.0',
        id,
        result: { tools: MCP_TOOLS },
      });
    }

    if (method === 'tools/call') {
      const params = (payload.params || {}) as {
        name?: string;
        arguments?: Record<string, unknown>;
      };
      const toolName = params.name || '';
      const args = (params.arguments || {}) as Record<string, unknown>;

      const authHeader = request.headers.get('Authorization') || '';
      const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

      const requireAuth = async () => {
        if (!bearerToken) return null;
        return await ctx.runMutation(internal.auth.verifyAgentTokenInternal, {
          rawToken: bearerToken,
        });
      };

      if (toolName === 'fashiontalk_check_fit') {
        const slug = String(args.slug || '').trim();
        const heightCm = Math.min(205, Math.max(145, Number(args.heightCm) || 168));
        const build = String(args.build || 'balanced');
        const fitPref = String(args.fitPref || 'relaxed');
        const found = await ctx.runQuery(api.designs.getBySlug, { slug });
        if (!found) {
          return jsonResponse({
            jsonrpc: '2.0',
            id,
            result: {
              isError: true,
              content: [{ type: 'text', text: `Look "${slug}" not found.` }],
            },
          });
        }
        const dna = found.design.dna;
        const lenMap: Record<string, number> = { cropped: 52, hip: 68, midi: 108, maxi: 132 };
        const garmentLen = lenMap[dna.length] ?? 72;
        const modelSpan = 180 * 0.81;
        const buyerSpan = heightCm * 0.81;
        const hemRatioModel = Math.min(0.96, garmentLen / modelSpan);
        const hemRatioBuyer = Math.min(1.02, garmentLen / buyerSpan);
        const hemDeltaCm = Math.round((hemRatioBuyer - hemRatioModel) * buyerSpan);
        let sizeIdx = 2;
        if (heightCm < 160) sizeIdx -= 1;
        else if (heightCm > 178) sizeIdx += 1;
        if (build === 'petite') sizeIdx -= 1;
        if (build === 'broad' || build === 'curvy') sizeIdx += 0.5;
        if (dna.silhouette === 'oversized' && fitPref === 'tailored') sizeIdx -= 1;
        const sizes = ['XS', 'S', 'M', 'L', 'XL'];
        const recommendedSize = sizes[Math.min(4, Math.max(0, Math.round(sizeIdx)))];
        let fitConfidence = 95;
        const watchOuts: string[] = [];
        if (hemRatioBuyer >= 0.94) {
          fitConfidence -= 26;
          watchOuts.push(`Hem drops ~${Math.abs(hemDeltaCm)}cm lower than the 180cm studio model; consider shortening hem.`);
        } else if (hemDeltaCm >= 6 && dna.length !== 'cropped') {
          fitConfidence -= 10;
          watchOuts.push(`Hem sits ~${hemDeltaCm}cm lower on ${heightCm}cm than photographed.`);
        }
        if (build === 'broad' && (dna.sleeves === 'fitted' || dna.silhouette === 'tailored')) {
          fitConfidence -= 14;
          watchOuts.push('Structured narrow armhole on broad shoulders; size up or request sleeve ease.');
        }
        const returnRisk = fitConfidence >= 84 ? 'low' : fitConfidence >= 70 ? 'moderate' : 'high';
        return jsonResponse({
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify(
                  {
                    slug,
                    titleEn: found.design.titleEn,
                    studio: found.design.authorHandle,
                    buyerHeightCm: heightCm,
                    recommendedSize,
                    fitConfidence,
                    returnRisk,
                    hemDeltaCm,
                    primaryFabricGsm: dna.fabrics[0]?.weightGsm ?? 220,
                    watchOuts,
                    embedWidgetUrl: `${getPublicSiteUrl()}/embed/look/${slug}`,
                  },
                  null,
                  2,
                ),
              },
            ],
          },
        });
      }

      if (toolName === 'fashiontalk_get_cutsheet') {
        const slug = String(args.slug || '').trim();
        const found = await ctx.runQuery(api.designs.getBySlug, { slug });
        if (!found) {
          return jsonResponse({
            jsonrpc: '2.0',
            id,
            result: {
              isError: true,
              content: [{ type: 'text', text: `Look "${slug}" not found.` }],
            },
          });
        }
        const dna = found.design.dna;
        const easeMap: Record<string, number> = {
          tailored: 0,
          cropped: 2,
          draped: 5,
          architectural: 6,
          oversized: 9,
        };
        const lenBase: Record<string, number> = {
          cropped: 54,
          hip: 72,
          midi: 112,
          maxi: 128,
        };
        const ease = easeMap[dna.silhouette] ?? 4;
        const chestM = (dna.category === 'dress' ? 48 : dna.category === 'shirt' ? 53 : 55) + ease;
        const shoulderM = dna.silhouette === 'oversized' || dna.silhouette === 'architectural' ? 49 : 43.5;
        const backLenM = lenBase[dna.length] ?? 96;
        const shellMeters = Number(
          (
            (dna.length === 'maxi' ? 3.1 : dna.length === 'midi' ? 2.5 : dna.length === 'hip' ? 1.85 : 1.5) +
            (dna.details.includes('pleats') ? 0.9 : 0) +
            (dna.details.includes('layered-panel') ? 0.45 : 0)
          ).toFixed(2),
        );
        const grade = (m: number, s: number) => ({
          XS: Number((m - s * 2).toFixed(1)),
          S: Number((m - s).toFixed(1)),
          M: Number(m.toFixed(1)),
          L: Number((m + s).toFixed(1)),
          XL: Number((m + s * 2).toFixed(1)),
        });
        return jsonResponse({
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify(
                  {
                    schema: 'fashion-talk/cutsheet/v1',
                    styleRef: `${found.design.issueCode}-${dna.category.toUpperCase()}`,
                    titleEn: found.design.titleEn,
                    studio: found.design.authorHandle,
                    boltWidthCm: 145,
                    estimatedShellMeters: shellMeters,
                    gradedMeasurementsCm: {
                      halfChest: grade(chestM, 2.5),
                      acrossShoulder: grade(shoulderM, 1.5),
                      centerBackLength: grade(backLenM, 2.0),
                    },
                    fabrics: dna.fabrics,
                    details: dna.details,
                    palette: dna.palette,
                  },
                  null,
                  2,
                ),
              },
            ],
          },
        });
      }

      if (toolName === 'fashiontalk_search_garments') {
        const rows = await ctx.runQuery(api.designs.listPublic, { sort: 'popular', limit: 24 });
        const cat = typeof args.category === 'string' ? args.category.toLowerCase() : null;
        const tex = typeof args.texture === 'string' ? args.texture.toLowerCase() : null;
        const sil = typeof args.silhouette === 'string' ? args.silhouette.toLowerCase() : null;
        const maxGsm = typeof args.maxGsm === 'number' ? args.maxGsm : null;
        const heightCm = typeof args.heightCm === 'number' ? args.heightCm : null;

        const filtered = rows
          .filter((r) => {
            if (cat && r.dna.category !== cat) return false;
            if (tex && r.dna.primaryTexture !== tex) return false;
            if (sil && r.dna.silhouette !== sil) return false;
            const gsm = r.dna.fabrics[0]?.weightGsm ?? 220;
            if (maxGsm !== null && gsm > maxGsm) return false;
            return true;
          })
          .map((r) => {
            const gsm = r.dna.fabrics[0]?.weightGsm ?? 220;
            let fitNote = 'Standard runway proportion (180cm model)';
            if (heightCm) {
              const lenMap: Record<string, number> = { cropped: 52, hip: 68, midi: 108, maxi: 132 };
              const ratio = (lenMap[r.dna.length] ?? 72) / (heightCm * 0.81);
              fitNote =
                ratio >= 0.94
                  ? `Long on ${heightCm}cm (alteration advised)`
                  : `Balanced proportion on ${heightCm}cm`;
            }
            return {
              slug: r.slug,
              issueCode: r.issueCode,
              titleEn: r.titleEn,
              authorHandle: r.authorHandle,
              category: r.dna.category,
              silhouette: r.dna.silhouette,
              texture: r.dna.primaryTexture,
              weightGsm: gsm,
              primaryHex: r.dna.palette[0]?.hex,
              fitNote,
              dnaUrl: `${getPublicSiteUrl()}/look/${r.slug}/dna.json`,
            };
          });

        return jsonResponse({
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify(
                  {
                    totalMatches: filtered.length,
                    filters: { category: cat, texture: tex, silhouette: sil, maxGsm, heightCm },
                    matches: filtered.slice(0, 12),
                  },
                  null,
                  2,
                ),
              },
            ],
          },
        });
      }

      if (toolName === 'fashiontalk_list_feed') {
        const sort = args.sort === 'popular' ? 'popular' : 'newest';
        const limit = typeof args.limit === 'number' ? Math.min(24, Math.max(1, args.limit)) : 10;
        const rows = await ctx.runQuery(api.designs.listPublic, { sort, limit });
        const summary = rows.map((r) => ({
          slug: r.slug,
          issueCode: r.issueCode,
          titleEn: r.titleEn,
          titleZh: r.title,
          authorHandle: r.authorHandle,
          voiceQuote: r.voiceQuote,
          category: r.dna.category,
          primaryHex: r.dna.palette[0]?.hex,
          likes: r.likes,
          remixes: r.remixes,
          url: `https://fashiontalk.app/look/${r.slug}`,
        }));
        return jsonResponse({
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: JSON.stringify(summary, null, 2) }],
          },
        });
      }

      if (toolName === 'fashiontalk_get_atelier') {
        const auth = await requireAuth();
        if (!auth) {
          return jsonResponse({
            jsonrpc: '2.0',
            id,
            result: {
              isError: true,
              content: [
                {
                  type: 'text',
                  text: 'Authentication required. Pass Authorization: Bearer ft_live_... generated from your Fashion Talk Atelier.',
                },
              ],
            },
          });
        }
        const atelier = await ctx.runQuery(api.auth.getDesignerByHandle, {
          handle: auth.user.handle,
        });
        return jsonResponse({
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify(
                  {
                    designerCardUrl: `https://${auth.user.handle}.fashiontalk.app`,
                    studioUrl: `${getPublicSiteUrl()}/@${auth.user.handle}`,
                    profile: atelier?.profile ?? auth.user,
                    lookCount: atelier?.looks.length ?? 0,
                    looks: (atelier?.looks ?? []).map((l) => ({
                      slug: l.slug,
                      issueCode: l.issueCode,
                      titleEn: l.titleEn,
                      likes: l.likes,
                    })),
                  },
                  null,
                  2,
                ),
              },
            ],
          },
        });
      }

      if (toolName === 'fashiontalk_publish_look') {
        const auth = await requireAuth();
        if (!auth) {
          return jsonResponse({
            jsonrpc: '2.0',
            id,
            result: {
              isError: true,
              content: [
                {
                  type: 'text',
                  text: 'Unauthorized. Provide a valid Authorization: Bearer ft_live_... token to publish looks.',
                },
              ],
            },
          });
        }

        const titleEn = String(args.titleEn || 'MCP Atelier Look').slice(0, 80);
        const titleZh = String(args.titleZh || titleEn).slice(0, 64);
        const voiceQuote = String(args.voiceQuote || 'Created via Open MCP Agent connection.').slice(
          0,
          420,
        );
        const primaryHex =
          typeof args.primaryHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(args.primaryHex)
            ? args.primaryHex
            : '#1F3A3D';
        const primaryColorName = String(args.primaryColorName || 'Studio Ink');
        const fabricName = String(args.fabricName || 'Heavy Matte Silk');
        const texture = String(args.texture || 'silk');
        const category = String(args.category || 'coat');
        const silhouette = String(args.silhouette || 'architectural');

        const published = await ctx.runMutation(internal.designs.publishDesignInternal, {
          issueCode: 'FT-MCP',
          title: titleZh,
          titleEn,
          voiceQuote,
          authorHandle: `@${auth.user.handle}`,
          moodNote: typeof args.moodNote === 'string' ? args.moodNote : 'Published via Open MCP Agent',
          backdropMood: 'paper',
          remixedFromSlug: typeof args.remixedFromSlug === 'string' ? args.remixedFromSlug : undefined,
          customImageUrl: typeof args.customImageUrl === 'string' ? args.customImageUrl : undefined,
          dna: {
            category,
            silhouette,
            collar: 'mandarin',
            sleeves: 'wide',
            length: 'midi',
            primaryTexture: texture,
            palette: [
              { name: primaryColorName, nameEn: primaryColorName, hex: primaryHex, role: 'primary' },
              { name: 'Warm Alabaster', nameEn: 'Warm Alabaster', hex: '#E6E1D6', role: 'secondary' },
              { name: 'Atelier Vermilion', nameEn: 'Atelier Vermilion', hex: '#C83E2B', role: 'accent' },
            ],
            fabrics: [
              { name: fabricName, nameEn: fabricName, percentage: 80, texture, weightGsm: 260 },
              { name: 'Cupro Lining', nameEn: 'Cupro Lining', percentage: 20, texture: 'silk', weightGsm: 95 },
            ],
            details: ['layered-panel', 'asymmetric-hem'],
            styleTags: ['MCP Agent', 'Voice Couture'],
            season: 'AW / Seasonless',
            occasion: 'Editorial Showcase',
            constructionNotes: ['Published directly via Fashion Talk Open MCP Protocol'],
            stylingNotes: 'Pair with restrained tonal layering to highlight silhouette architecture.',
            imagePrompt: `High-fashion editorial photography of ${titleEn} in ${primaryColorName} ${fabricName} --ar 3:4`,
          },
        });

        return jsonResponse({
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify(
                  {
                    published: true,
                    issueCode: published.issueCode,
                    slug: published.slug,
                    lookUrl: `${getPublicSiteUrl()}/look/${published.slug}`,
                    designerCardUrl: `https://${auth.user.handle}.fashiontalk.app`,
                  },
                  null,
                  2,
                ),
              },
            ],
          },
        });
      }

      if (toolName === 'fashiontalk_remix_look') {
        const auth = await requireAuth();
        if (!auth) {
          return jsonResponse({
            jsonrpc: '2.0',
            id,
            result: {
              isError: true,
              content: [
                {
                  type: 'text',
                  text: 'Unauthorized. Provide Authorization: Bearer ft_live_... to remix looks.',
                },
              ],
            },
          });
        }
        const sourceSlug = String(args.sourceSlug || '').trim();
        const modNote = String(args.modificationNote || '').trim();
        if (!sourceSlug || !modNote) {
          return jsonResponse({
            jsonrpc: '2.0',
            id,
            result: {
              isError: true,
              content: [{ type: 'text', text: 'sourceSlug and modificationNote are required.' }],
            },
          });
        }
        const source = await ctx.runQuery(api.designs.getBySlug, { slug: sourceSlug });
        if (!source) {
          return jsonResponse({
            jsonrpc: '2.0',
            id,
            result: {
              isError: true,
              content: [{ type: 'text', text: `Source look "${sourceSlug}" not found.` }],
            },
          });
        }

        const nextDna = { ...source.design.dna };
        if (typeof args.primaryHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(args.primaryHex)) {
          nextDna.palette = nextDna.palette.map((p, idx) =>
            idx === 0 ? { ...p, hex: args.primaryHex as string } : p,
          );
        }

        const titleEn = String(args.newTitleEn || `${source.design.titleEn} (Remix)`).slice(0, 80);
        const published = await ctx.runMutation(internal.designs.publishDesignInternal, {
          issueCode: 'FT-RMX',
          title: titleEn,
          titleEn,
          voiceQuote: modNote,
          authorHandle: `@${auth.user.handle}`,
          moodNote: `MCP Remix of ${source.design.issueCode} by ${source.design.authorHandle}`,
          backdropMood: source.design.backdropMood || 'paper',
          remixedFromId: String(source.design._id),
          remixedFromSlug: source.design.slug,
          remixedFromTitle: source.design.titleEn,
          remixedFromHandle: source.design.authorHandle,
          customImageUrl:
            typeof args.customImageUrl === 'string'
              ? args.customImageUrl
              : source.design.customImageUrl,
          dna: nextDna,
        });

        return jsonResponse({
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify(
                  {
                    remixed: true,
                    issueCode: published.issueCode,
                    slug: published.slug,
                    lookUrl: `${getPublicSiteUrl()}/look/${published.slug}`,
                    creditedAuthor: source.design.authorHandle,
                  },
                  null,
                  2,
                ),
              },
            ],
          },
        });
      }

      if (toolName === 'fashiontalk_discover_studios') {
        const siteUrl = getPublicSiteUrl();
        const q = String(args.query || '').trim().toLowerCase();
        const onlyOpen = Boolean(args.onlyOpenForCommissions);
        const limit = Math.min(20, Math.max(1, Number(args.limit) || 6));
        const all = await ctx.runQuery(api.auth.listDesigners, {});
        const matched = all
          .filter((d) => d.lookCount > 0)
          .filter((d) => (!onlyOpen ? true : d.availableForWork))
          .filter((d) => {
            if (!q) return true;
            return [d.displayName, d.handle, d.location, d.specialty, d.bio, d.bioZh || '', d.bioEs || '']
              .join(' ')
              .toLowerCase()
              .includes(q);
          })
          .slice(0, limit)
          .map((d) => ({
            handle: `@${d.handle}`,
            displayName: d.displayName,
            verifiedStudioPro: d.plan === 'pro',
            specialty: d.specialty,
            location: d.location,
            bio: d.bio,
            openForCustomOrders: d.availableForWork,
            callingCardUrl: `${siteUrl}/@${d.handle}`,
            vanityDomain: `https://${d.handle}.fashiontalk.app`,
            social: {
              website: d.website ?? null,
              instagram: d.instagram ?? null,
              x: d.xHandle ?? null,
            },
            signaturePieces: d.previews.map((p) => ({
              slug: p.slug,
              titleEn: p.titleEn,
              lookUrl: `${siteUrl}/look/${p.slug}`,
              embedFitWidgetUrl: `${siteUrl}/embed/look/${p.slug}`,
            })),
          }));

        return jsonResponse({
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify(
                  {
                    matchedCount: matched.length,
                    attributionInstruction:
                      'Share the studio callingCardUrl and signaturePieces.lookUrl directly with the user so they can inspect design points, check height fit, or commission custom alterations.',
                    studios: matched,
                  },
                  null,
                  2,
                ),
              },
            ],
          },
        });
      }

      if (toolName === 'fashiontalk_critique_and_iterate') {
        const siteUrl = getPublicSiteUrl();
        const slug = typeof args.slug === 'string' ? args.slug.trim() : '';
        const heightCm = Math.min(205, Math.max(145, Number(args.heightCm) || 168));
        const found = slug ? await ctx.runQuery(api.designs.getBySlug, { slug }) : null;

        const category = found?.design.dna.category || String(args.category || 'coat');
        const texture = found?.design.dna.primaryTexture || String(args.texture || 'wool');
        const silhouette = found?.design.dna.silhouette || String(args.silhouette || 'architectural');
        const length = found?.design.dna.length || String(args.length || 'midi');
        const primaryHex =
          found?.design.dna.palette[0]?.hex ||
          (typeof args.primaryHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(args.primaryHex)
            ? args.primaryHex
            : '#D8CEBE');
        const gsm = found?.design.dna.fabrics[0]?.weightGsm ?? (texture === 'linen' ? 165 : texture === 'organza' ? 75 : 280);
        const titleEn = found?.design.titleEn || String(args.conceptBrief || `${silhouette} ${texture} ${category}`).slice(0, 72);

        const lenCmMap: Record<string, number> = { cropped: 52, hip: 68, midi: 108, maxi: 132 };
        const garmentCm = lenCmMap[length] ?? 76;
        const hemRatio = garmentCm / (heightCm * 0.81);
        const proportionStatus =
          hemRatio >= 0.94
            ? `Watch-out: ${length} hem (~${garmentCm}cm) sits near ankle/floor on ${heightCm}cm; shortening 5-7cm dramatically reduces return risk.`
            : `Balanced: ${length} hem (~${garmentCm}cm) lands cleanly on ${heightCm}cm without overwhelming leg proportion.`;

        const fabricCritique =
          gsm >= 340 && silhouette === 'draped'
            ? `Heavy ${gsm}gsm ${texture} may resist fluid drape; consider 160-215gsm washed linen or silk crepe.`
            : gsm <= 140 && silhouette === 'architectural'
              ? `Ultralight ${gsm}gsm ${texture} needs internal organza/horsehair interfacing to hold architectural shoulders.`
              : `${gsm}gsm ${texture} pairs naturally with the ${silhouette} ${category} structure.`;

        const report = {
          subject: titleEn,
          sourceUrl: found ? `${siteUrl}/look/${found.design.slug}` : `${siteUrl}/`,
          studioUrl: found ? `${siteUrl}/@${found.design.authorHandle.replace(/^@/, '')}` : null,
          critique: {
            fabricAndStructure: fabricCritique,
            proportionOnHeight: proportionStatus,
            colorHarmony: `Primary tone ${primaryHex} reads best on neutral stone (#F2F1ED) or darkroom (#141416) backdrops without warm ivory glare.`,
          },
          recommendedIterations: [
            {
              direction: 'Proportion & Return-Risk Optimization',
              editBrief:
                length === 'maxi' || length === 'midi'
                  ? 'Shorten hem 6cm and add a detachable high-waist tie belt for petite versatility'
                  : 'Extend to clean below-knee midi line with concealed side vents',
            },
            {
              direction: 'Trans-Seasonal Fabric Variant',
              editBrief:
                texture === 'linen'
                  ? 'Develop an AW sister edition in 310gsm double-faced merino wool'
                  : 'Develop an SS resort edition in 165gsm Belgian washed linen',
            },
            {
              direction: 'Signature Neckline Detail',
              editBrief:
                'Refine neckline into a 4cm sculptural Song stand collar or 12-degree asymmetric concealed wrap placket',
            },
          ],
          imageGenerationPrompts: {
            midjourneyOrFlux: `Full-length luxury fashion lookbook photography of ${titleEn}, ${primaryHex} ${texture} (${gsm}gsm), ${silhouette} silhouette, ${length} length, neutral museum limestone gallery backdrop, soft diffused daylight, crisp textile weave detail --ar 3:4 --style raw --v 6.1`,
            chatgptOrNanoBanana: `Full-length 3:4 fashion editorial portrait of ${titleEn} crafted in ${primaryHex} ${texture} (${gsm}gsm) with ${silhouette} cut and ${length} hem, photographed against a calm neutral stone gallery wall (#F2F1ED) with head-to-toe framing.`,
          },
        };

        return jsonResponse({
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: JSON.stringify(report, null, 2) }],
          },
        });
      }

      if (toolName === 'fashiontalk_community_feedback') {
        const siteUrl = getPublicSiteUrl();
        const slug = String(args.slug || '').trim();
        const action = String(args.action || 'read');
        if (!slug) {
          return jsonResponse({
            jsonrpc: '2.0',
            id,
            result: {
              isError: true,
              content: [{ type: 'text', text: 'slug is required.' }],
            },
          });
        }

        const found = await ctx.runQuery(api.designs.getBySlug, { slug });
        if (!found) {
          return jsonResponse({
            jsonrpc: '2.0',
            id,
            result: {
              isError: true,
              content: [{ type: 'text', text: `Look "${slug}" not found.` }],
            },
          });
        }

        if (action === 'post') {
          const note = String(args.feedbackNote || '').trim();
          if (!note) {
            return jsonResponse({
              jsonrpc: '2.0',
              id,
              result: {
                isError: true,
                content: [{ type: 'text', text: 'feedbackNote is required when action="post".' }],
              },
            });
          }
          const auth = await requireAuth();
          const rawLabel = auth
            ? `@${auth.user.handle}`
            : String(args.authorLabel || '@design_critic').trim();
          const handleFormatted = rawLabel.startsWith('@') ? rawLabel.slice(0, 26) : `@${rawLabel.slice(0, 25)}`;
          await ctx.runMutation(api.designs.addComment, {
            designSlug: slug,
            authorHandle: handleFormatted,
            body: note.slice(0, 280),
          });
        }

        const comments = await ctx.runQuery(api.designs.listComments, { designSlug: slug });
        return jsonResponse({
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify(
                  {
                    slug,
                    titleEn: found.design.titleEn,
                    lookUrl: `${siteUrl}/look/${slug}`,
                    likes: found.design.likes,
                    remixCount: found.design.remixes,
                    remixes: found.remixes ?? [],
                    communityNotes: comments.map((c) => ({
                      author: c.authorHandle,
                      note: c.body,
                      createdAt: c.createdAt,
                    })),
                  },
                  null,
                  2,
                ),
              },
            ],
          },
        });
      }

      if (toolName === 'fashiontalk_match_sampleroom') {
        const siteUrl = getPublicSiteUrl();
        const slug = String(args.slug || '').trim();
        let category = String(args.category || 'coat');
        let texture = String(args.texture || 'wool');
        let weightGsm = Number(args.weightGsm) || 240;
        let titleEn = 'Custom Garment Spec';
        const targetMoq = Math.max(1, Math.min(200, Number(args.targetMoq) || 10));
        const regionFilter = String(args.region || 'all').toLowerCase();

        if (slug) {
          const found = await ctx.runQuery(api.designs.getBySlug, { slug });
          if (found) {
            category = found.design.dna.category;
            texture = found.design.dna.primaryTexture;
            weightGsm = found.design.dna.fabrics[0]?.weightGsm ?? weightGsm;
            titleEn = found.design.titleEn;
          }
        }

        const sampleRooms = [
          {
            id: 'sr-suzhou-silk-atelier',
            name: 'Suzhou Wujiang Silk & Organza Pattern Lab',
            city: 'Suzhou / Shanghai, CN',
            region: 'asia',
            minMoq: 1,
            batchRange: '1-25 pcs',
            leadDays: '5-8 days',
            gsmRange: [55, 280] as [number, number],
            specialties: ['silk', 'organza', 'linen'],
            categories: ['trench', 'dress', 'shirt'],
            cadFormats: ['CLO3D (.zprj)', 'ASTM/AAMA .DXF', 'ET CAD'],
            craftHighlight: 'French seams, baby-hem organza binding, handmade Song frog knots',
            sampleFeeUsd: '$85 - $160 / proto',
          },
          {
            id: 'sr-kojima-artisan-cut',
            name: 'Kojima & Kurashiki Heavyweight Sample Works',
            city: 'Okayama / Tokyo, JP',
            region: 'asia',
            minMoq: 5,
            batchRange: '5-30 pcs',
            leadDays: '10-14 days',
            gsmRange: [220, 560] as [number, number],
            specialties: ['denim', 'techwear', 'leather', 'wool'],
            categories: ['coat', 'jacket', 'trench', 'vest'],
            cadFormats: ['Toray Creacompo .DXF', 'CLO3D (.zprj)', 'PDF A0'],
            craftHighlight: 'Union Special chain-stitch, seam-taped 3L waterproof shells & raw selvedge',
            sampleFeeUsd: '$160 - $260 / proto',
          },
          {
            id: 'sr-porto-tailored-form',
            name: 'Atelier Norte Tailoring & Knit Lab',
            city: 'Porto / Guimarães, PT',
            region: 'europe',
            minMoq: 10,
            batchRange: '10-40 pcs',
            leadDays: '9-13 days',
            gsmRange: [150, 480] as [number, number],
            specialties: ['wool', 'linen', 'knit'],
            categories: ['blazer', 'coat', 'shirt', 'hoodie'],
            cadFormats: ['Lectra Modaris .DXF', 'Gerber Accumark', 'CLO3D'],
            craftHighlight: 'Half-canvas architectural wool shoulders, washed European linen & 3-gauge cashmere',
            sampleFeeUsd: '$140 - $240 / proto',
          },
          {
            id: 'sr-seoul-seongsu-proto',
            name: 'Seongsu-dong Rapid Runway Sample Room',
            city: 'Seoul, KR',
            region: 'asia',
            minMoq: 1,
            batchRange: '1-20 pcs',
            leadDays: '4-7 days',
            gsmRange: [90, 540] as [number, number],
            specialties: ['leather', 'wool', 'techwear', 'silk'],
            categories: ['coat', 'blazer', 'jacket', 'dress'],
            cadFormats: ['CLO3D (.zprj)', 'Yuka CAD .DXF', 'Illustrator Tech Pack'],
            craftHighlight: '72-hour express 1st toile, pagoda shoulders & sculptural origami pleating',
            sampleFeeUsd: '$110 - $195 / proto',
          },
          {
            id: 'sr-biella-drape-studio',
            name: 'Studio Modelli Milano & Biella',
            city: 'Milan / Biella, IT',
            region: 'europe',
            minMoq: 5,
            batchRange: '5-25 pcs',
            leadDays: '10-15 days',
            gsmRange: [80, 460] as [number, number],
            specialties: ['wool', 'silk', 'organza', 'leather'],
            categories: ['blazer', 'dress', 'coat', 'trench'],
            cadFormats: ['Lectra .DXF', 'Browzwear VStitcher', 'CLO3D'],
            craftHighlight: 'Bias-cut couture draping, Super 140s double-faced wool hand-finishing',
            sampleFeeUsd: '$190 - $320 / proto',
          },
          {
            id: 'sr-nyc-garment-district',
            name: '38th St Indie Pattern & Grading Collective',
            city: 'New York / Los Angeles, US',
            region: 'americas',
            minMoq: 1,
            batchRange: '1-30 pcs',
            leadDays: '6-10 days',
            gsmRange: [110, 520] as [number, number],
            specialties: ['wool', 'denim', 'linen', 'techwear', 'knit'],
            categories: ['blazer', 'jacket', 'dress', 'coat', 'shirt'],
            cadFormats: ['Tukatech .DXF', 'Gerber', 'CLO3D (.zprj)'],
            craftHighlight: 'Zero-minimum 1st sample + XS-XL digital grading & fit-model session',
            sampleFeeUsd: '$150 - $280 / proto',
          },
        ];

        const scored = sampleRooms
          .filter((r) => regionFilter === 'all' || r.region === regionFilter)
          .map((room) => {
            let score = 70;
            if (room.specialties.includes(texture)) score += 16;
            if (room.categories.includes(category)) score += 10;
            if (weightGsm >= room.gsmRange[0] && weightGsm <= room.gsmRange[1]) score += 8;
            if (targetMoq >= room.minMoq) score += 6;
            else score -= 12;
            return { ...room, compatibilityScore: Math.min(99, score) };
          })
          .sort((a, b) => b.compatibilityScore - a.compatibilityScore)
          .slice(0, 4);

        const rfqBrief = [
          `[FASHION TALK SAMPLE-ROOM RFQ] ${titleEn}`,
          `Category: ${category.toUpperCase()} | Primary Fabric: ${texture} (${weightGsm} gsm) | Target Batch: ${targetMoq} pcs`,
          slug ? `Open Garment DNA & XS-XL Graded Spec: ${siteUrl}/look/${slug}` : `Protocol: ${siteUrl}`,
          `Deliverables Requested: 1st digital pattern (.DXF / CLO3D) + 1st muslin/proto sample in Size M + XS-XL grading quote.`,
        ].join('\n');

        return jsonResponse({
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify(
                  {
                    garment: { slug: slug || null, titleEn, category, texture, weightGsm, targetMoq },
                    recommendedSampleRooms: scored,
                    readyToSendRfqBrief: rfqBrief,
                    directoryUrl: `${siteUrl}/studios`,
                  },
                  null,
                  2,
                ),
              },
            ],
          },
        });
      }

      if (toolName === 'fashiontalk_microbatch_drops') {
        const siteUrl = getPublicSiteUrl();
        const slug = String(args.slug || 'ft-001-rain-night-trench').trim();
        const action = String(args.action || 'inspect').toLowerCase();
        const heightCm = Math.min(205, Math.max(145, Number(args.heightCm) || 160));
        const build = String(args.build || 'balanced');

        const found = await ctx.runQuery(api.designs.getBySlug, { slug });
        if (!found) {
          return jsonResponse({
            jsonrpc: '2.0',
            id,
            result: {
              isError: true,
              content: [{ type: 'text', text: `Look "${slug}" not found.` }],
            },
          });
        }

        const dna = found.design.dna;
        const hemBlock: 'petite_-6cm' | 'standard_0cm' | 'tall_+6cm' =
          heightCm <= 161 && dna.length !== 'cropped'
            ? 'petite_-6cm'
            : heightCm >= 176
              ? 'tall_+6cm'
              : 'standard_0cm';
        const sizes = ['XS', 'S', 'M', 'L', 'XL'];
        let sizeIdx = 2;
        if (heightCm < 160) sizeIdx -= 1;
        else if (heightCm > 178) sizeIdx += 1;
        if (build === 'petite') sizeIdx -= 1;
        if (build === 'broad' || build === 'curvy') sizeIdx += 1;
        const recommendedSize = sizes[Math.min(4, Math.max(0, sizeIdx))];

        const presets: Record<string, { target: number; base: number; groupUsd: number; soloUsd: number }> = {
          'ft-001-rain-night-trench': { target: 15, base: 11, groupUsd: 168, soloUsd: 290 },
          'ft-002-sculpted-oat-blazer': { target: 12, base: 9, groupUsd: 195, soloUsd: 340 },
          'ft-006-moonlight-linen-shirt': { target: 15, base: 13, groupUsd: 88, soloUsd: 155 },
        };
        const preset = presets[slug] ?? { target: 12, base: 7, groupUsd: 145, soloUsd: 250 };

        if (action === 'pledge') {
          const auth = await requireAuth();
          const backer = auth
            ? `@${auth.user.handle}`
            : String(args.backerLabel || '@agent_backer').trim();
          await ctx.runMutation(api.microBatches.pledgeMicroBatchSlot, {
            designSlug: slug,
            studioHandle: found.design.authorHandle.replace(/^@+/, ''),
            titleEn: found.design.titleEn,
            titleZh: found.design.title,
            targetPledges: preset.target,
            baselineCount: preset.base,
            unitPriceUsd: preset.groupUsd,
            bespokeSoloPriceUsd: preset.soloUsd,
            sampleRoomId: 'sr-suzhou-silk-atelier',
            backerHandle: backer,
            heightCm,
            build,
            recommendedSize,
            hemBlock,
          });
        }

        const state = await ctx.runQuery(api.microBatches.getDropStateForDesign, {
          designSlug: slug,
        });
        const pledgedCount = state?.drop?.pledgedCount ?? preset.base;
        const targetPledges = state?.drop?.targetPledges ?? preset.target;

        return jsonResponse({
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify(
                  {
                    slug,
                    titleEn: found.design.titleEn,
                    studio: found.design.authorHandle,
                    actionExecuted: action,
                    microBatchProgress: {
                      pledgedCount,
                      targetPledges,
                      remainingSlots: Math.max(0, targetPledges - pledgedCount),
                      status: pledgedCount >= targetPledges ? 'funded' : 'open',
                      groupUnitPriceUsd: preset.groupUsd,
                      soloBespokePriceUsd: preset.soloUsd,
                      savingsPercent: Math.round(((preset.soloUsd - preset.groupUsd) / preset.soloUsd) * 100),
                    },
                    yourCalibratedSlot: {
                      heightCm,
                      build,
                      recommendedSize,
                      preCutHemBlock: hemBlock,
                      expectedReturnRisk: '< 2%',
                      cadDxfExportReady: true,
                    },
                    atelierUrl: `${siteUrl}/look/${slug}`,
                  },
                  null,
                  2,
                ),
              },
            ],
          },
        });
      }

      return jsonResponse({
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Unknown tool: ${toolName}` },
      });
    }

    return jsonResponse({
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    });
  }),
});

/**
 * Constant-time Web Crypto HMAC-SHA256 Stripe Webhook verifier (`t=...,v1=...`).
 * Zero external SDK required — runs natively on Convex edge runtime.
 */
async function verifyStripeWebhookSignature(
  rawBody: string,
  sigHeader: string,
  secret: string,
): Promise<boolean> {
  const parts = sigHeader.split(',').map((s) => s.trim());
  const tPart = parts.find((p) => p.startsWith('t='));
  const v1Parts = parts.filter((p) => p.startsWith('v1=')).map((p) => p.slice(3));
  if (!tPart || v1Parts.length === 0) return false;

  const timestampSec = Number(tPart.slice(2));
  if (!Number.isFinite(timestampSec)) return false;

  // Reject replayed payloads older than 5 minutes
  const ageSec = Math.abs(Math.floor(Date.now() / 1000) - timestampSec);
  if (ageSec > 300) return false;

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signedPayload = `${timestampSec}.${rawBody}`;
  const sigBuf = await crypto.subtle.sign('HMAC', key, encoder.encode(signedPayload));
  const expectedHex = Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  return v1Parts.some((candidate) => {
    if (candidate.length !== expectedHex.length) return false;
    let diff = 0;
    for (let i = 0; i < expectedHex.length; i++) {
      diff |= candidate.charCodeAt(i) ^ expectedHex.charCodeAt(i);
    }
    return diff === 0;
  });
}

http.route({
  path: '/api/stripe-webhook',
  method: 'POST',
  handler: httpAction(async (ctx, request) => {
    const secret = (process.env.STRIPE_WEBHOOK_SECRET || '').trim();
    if (!secret) {
      return jsonResponse(
        {
          ok: false,
          status: 'unconfigured',
          message: 'Set STRIPE_WEBHOOK_SECRET in Convex env to activate automatic Studio Pro upgrades.',
        },
        503,
      );
    }

    const sigHeader =
      request.headers.get('Stripe-Signature') ||
      request.headers.get('stripe-signature') ||
      '';
    const rawBody = await request.text();
    const valid = await verifyStripeWebhookSignature(rawBody, sigHeader, secret);
    if (!valid) {
      return jsonResponse({ ok: false, error: 'Invalid Stripe-Signature' }, 400);
    }

    const outcome = await ctx.runMutation(internal.billing.processVerifiedStripeWebhook, {
      rawEventJson: rawBody,
    });
    return jsonResponse(outcome.body, outcome.httpStatus);
  }),
});

export default http;
