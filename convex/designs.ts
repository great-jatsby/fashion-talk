import { v, Infer } from 'convex/values';
import { internalMutation, mutation, MutationCtx, query } from './_generated/server';
import { resolveCanonicalStudioHandle, resolveSession } from './auth';
import { garmentDnaValidator } from './schema';
import {
  assertGlobalStorageWithinFreeTier,
  MAX_DESIGN_IMAGE_BYTES,
  validateAndEnforceStorageBlob,
} from './storageMaintenance';

const FREE_MAX_LOOKS_PER_STUDIO = 12;
const PRO_FAIR_USE_MAX_LOOKS = 120;
const GUEST_GLOBAL_MAX_PUBLISH_PER_HOUR = 20;
const COMMENT_MAX_PER_HOUR_PER_LOOK = 30;
const INQUIRY_MAX_PER_HOUR_PER_STUDIO = 8;

function makeSlug(issueCode: string): string {
  const base = issueCode.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const rand = Math.random().toString(36).slice(2, 6);
  return `${base}-${rand}`;
}

export const listPublic = query({
  args: {
    sort: v.optional(v.union(v.literal('newest'), v.literal('popular'))),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const limit = Math.min(Math.max(args.limit ?? 48, 1), 100);
    const docs =
      args.sort === 'popular'
        ? await ctx.db.query('designs').withIndex('by_likes').order('desc').take(limit)
        : await ctx.db.query('designs').withIndex('by_created').order('desc').take(limit);

    return Promise.all(
      docs.map(async (doc) => {
        const [storageUrl, backStorageUrl, detailStorageUrl] = await Promise.all([
          doc.customImageStorageId ? ctx.storage.getUrl(doc.customImageStorageId) : null,
          doc.backImageStorageId ? ctx.storage.getUrl(doc.backImageStorageId) : null,
          doc.detailImageStorageId ? ctx.storage.getUrl(doc.detailImageStorageId) : null,
        ]);
        return {
          ...doc,
          customImageUrl: storageUrl ?? doc.customImageUrl,
          backImageUrl: backStorageUrl ?? doc.backImageUrl,
          detailImageUrl: detailStorageUrl ?? doc.detailImageUrl,
        };
      }),
    );
  },
});

export const getBySlug = query({
  args: { slug: v.string() },
  handler: async (ctx, args) => {
    const doc = await ctx.db
      .query('designs')
      .withIndex('by_slug', (q) => q.eq('slug', args.slug))
      .first();
    if (!doc) return null;

    const [storageUrl, backStorageUrl, detailStorageUrl] = await Promise.all([
      doc.customImageStorageId ? ctx.storage.getUrl(doc.customImageStorageId) : null,
      doc.backImageStorageId ? ctx.storage.getUrl(doc.backImageStorageId) : null,
      doc.detailImageStorageId ? ctx.storage.getUrl(doc.detailImageStorageId) : null,
    ]);

    const children = await ctx.db
      .query('designs')
      .withIndex('by_remixed_from_slug', (q) => q.eq('remixedFromSlug', args.slug))
      .order('desc')
      .take(12);

    return {
      design: {
        ...doc,
        customImageUrl: storageUrl ?? doc.customImageUrl,
        backImageUrl: backStorageUrl ?? doc.backImageUrl,
        detailImageUrl: detailStorageUrl ?? doc.detailImageUrl,
      },
      remixes: children.map((c) => ({
        _id: c._id,
        slug: c.slug,
        title: c.title,
        titleEn: c.titleEn,
        authorHandle: c.authorHandle,
        issueCode: c.issueCode,
        primaryHex: c.dna.palette[0]?.hex ?? '#1E3A3A',
      })),
    };
  },
});

export const getActiveTheme = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query('runwayThemes')
      .withIndex('by_active', (q) => q.eq('active', true))
      .first();
  },
});

export const generateUploadUrl = mutation({
  args: {
    sessionToken: v.optional(v.string()),
    purpose: v.optional(v.union(v.literal('design'), v.literal('avatar'))),
  },
  handler: async (ctx, args) => {
    // 1. Require a valid authenticated studio session before issuing cloud `_storage` upload URLs
    if (!args.sessionToken) {
      throw new Error('AUTH_REQUIRED_FOR_UPLOAD: Sign in to upload studio photography to cloud storage.');
    }
    const resolved = await resolveSession(ctx, args.sessionToken);
    if (!resolved) {
      throw new Error('AUTH_REQUIRED_FOR_UPLOAD: Studio session expired. Please sign in again.');
    }

    // 2. Hard 680MB free-tier safety ceiling + hourly upload burst circuit breaker
    await assertGlobalStorageWithinFreeTier(ctx);

    // 3. Check studio look quota BEFORE issuing a design upload URL
    if (args.purpose !== 'avatar') {
      const cap =
        resolved.user.plan === 'pro' ? PRO_FAIR_USE_MAX_LOOKS : FREE_MAX_LOOKS_PER_STUDIO;
      const owned = await ctx.db
        .query('designs')
        .withIndex('by_author_handle', (q) =>
          q.eq('authorHandle', `@${resolved.user.handle}`),
        )
        .take(cap + 1);
      if (owned.length >= cap) {
        throw new Error(
          `STUDIO_LOOK_QUOTA: Studio @${resolved.user.handle} has reached its ${cap}-look cloud storage limit.`,
        );
      }
    }

    return await ctx.storage.generateUploadUrl();
  },
});

const publishDesignBaseArgs = {
  issueCode: v.string(),
  title: v.string(),
  titleEn: v.string(),
  voiceQuote: v.string(),
  authorHandle: v.string(),
  moodNote: v.optional(v.string()),
  backdropMood: v.optional(v.string()),
  remixedFromId: v.optional(v.string()),
  remixedFromSlug: v.optional(v.string()),
  remixedFromTitle: v.optional(v.string()),
  remixedFromHandle: v.optional(v.string()),
  dna: garmentDnaValidator,
  customImageUrl: v.optional(v.string()),
  customImageStorageId: v.optional(v.id('_storage')),
  backImageUrl: v.optional(v.string()),
  backImageStorageId: v.optional(v.id('_storage')),
  detailImageUrl: v.optional(v.string()),
  detailImageStorageId: v.optional(v.id('_storage')),
  editorialIssue: v.optional(v.string()),
  cutoutApplied: v.optional(v.boolean()),
};

const publishDesignPayloadValidator = v.object(publishDesignBaseArgs);

async function insertValidatedDesign(
  ctx: MutationCtx,
  args: Infer<typeof publishDesignPayloadValidator>,
  verifiedAuthorHandle: string,
  authorPlan: 'free' | 'pro',
) {
  const normalizedAuthor = verifiedAuthorHandle.startsWith('@')
    ? verifiedAuthorHandle
    : `@${verifiedAuthorHandle}`;
  const cleanTitle = args.title.trim().slice(0, 64) || 'Voice Couture Piece';
  const cleanQuote = args.voiceQuote.trim().slice(0, 420);

  const maxAllowedLooks =
    authorPlan === 'pro' ? PRO_FAIR_USE_MAX_LOOKS : FREE_MAX_LOOKS_PER_STUDIO;
  const existingByAuthor = await ctx.db
    .query('designs')
    .withIndex('by_author_handle', (q) => q.eq('authorHandle', normalizedAuthor))
    .take(maxAllowedLooks + 1);
  if (existingByAuthor.length >= maxAllowedLooks) {
    throw new Error(
      `FREE_TIER_LOOK_LIMIT: Studios on the ${authorPlan} tier include up to ${maxAllowedLooks} published looks to keep hosting $0-overage.`,
    );
  }

  // Hard server-side byte & MIME validation (<= 360KB/image; auto-deletes oversized uploads!)
  await Promise.all([
    validateAndEnforceStorageBlob(ctx, args.customImageStorageId, MAX_DESIGN_IMAGE_BYTES),
    validateAndEnforceStorageBlob(ctx, args.backImageStorageId, MAX_DESIGN_IMAGE_BYTES),
    validateAndEnforceStorageBlob(ctx, args.detailImageStorageId, MAX_DESIGN_IMAGE_BYTES),
  ]);

  const allCount = (await ctx.db.query('designs').take(500)).length;
  const nextCode = `FT-${String(allCount + 1).padStart(3, '0')}`;
  const slug = makeSlug(nextCode);

  if (args.remixedFromSlug) {
    const parent = await ctx.db
      .query('designs')
      .withIndex('by_slug', (q) => q.eq('slug', args.remixedFromSlug!))
      .first();
    if (parent) {
      await ctx.db.patch(parent._id, { remixes: parent.remixes + 1 });
    }
  }

  const sanitizeHttpUrl = (u?: string) =>
    u && !u.startsWith('data:') && u.length < 2048 ? u : undefined;

  const id = await ctx.db.insert('designs', {
    slug,
    issueCode: nextCode,
    title: cleanTitle,
    titleEn: args.titleEn.trim().slice(0, 80) || cleanTitle,
    voiceQuote: cleanQuote,
    authorHandle: normalizedAuthor,
    moodNote: args.moodNote?.trim().slice(0, 180) || undefined,
    backdropMood: args.backdropMood ?? 'paper',
    remixedFromId: args.remixedFromId,
    remixedFromSlug: args.remixedFromSlug,
    remixedFromTitle: args.remixedFromTitle,
    remixedFromHandle: args.remixedFromHandle,
    dna: args.dna,
    customImageUrl: sanitizeHttpUrl(args.customImageUrl),
    customImageStorageId: args.customImageStorageId,
    backImageUrl: sanitizeHttpUrl(args.backImageUrl),
    backImageStorageId: args.backImageStorageId,
    detailImageUrl: sanitizeHttpUrl(args.detailImageUrl),
    detailImageStorageId: args.detailImageStorageId,
    editorialIssue: args.editorialIssue?.trim().slice(0, 32) || undefined,
    cutoutApplied: args.cutoutApplied,
    likes: 1,
    remixes: 0,
    featured: false,
    createdAt: Date.now(),
  });

  return { id, slug, issueCode: nextCode };
}

export const publishDesignInternal = internalMutation({
  args: publishDesignBaseArgs,
  handler: async (ctx, args) => {
    const cleanHandle = args.authorHandle.trim().replace(/^@+/, '').toLowerCase() || 'atelier_guest';
    const owner = await ctx.db
      .query('users')
      .withIndex('by_handle', (q) => q.eq('handle', cleanHandle))
      .first();
    return await insertValidatedDesign(ctx, args, `@${cleanHandle}`, owner?.plan ?? 'free');
  },
});

export const publishDesign = mutation({
  args: {
    ...publishDesignBaseArgs,
    sessionToken: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const resolved = args.sessionToken ? await resolveSession(ctx, args.sessionToken) : null;

    if (resolved) {
      // Authenticated studio: always attribute cleanly to the verified session owner's handle
      const { sessionToken: _ignored, ...payload } = args;
      return await insertValidatedDesign(
        ctx,
        payload,
        `@${resolved.user.handle}`,
        resolved.user.plan,
      );
    }

    // Unauthenticated guest publish: prevent registered studio handle impersonation & enforce hourly cap
    const rawRequested = args.authorHandle.trim().slice(0, 32) || '@atelier_guest';
    const resolvedStudio = await resolveCanonicalStudioHandle(ctx, rawRequested);
    if (resolvedStudio.user) {
      throw new Error(
        `HANDLE_OWNERSHIP_REQUIRED: Sign in as @${resolvedStudio.user.handle} to publish under this registered studio handle.`,
      );
    }

    const oneHourAgo = Date.now() - 60 * 60 * 1000;
    const recentDesigns = await ctx.db
      .query('designs')
      .withIndex('by_created', (q) => q.gte('createdAt', oneHourAgo))
      .take(GUEST_GLOBAL_MAX_PUBLISH_PER_HOUR + 1);
    if (recentDesigns.length >= GUEST_GLOBAL_MAX_PUBLISH_PER_HOUR) {
      throw new Error('RATE_LIMIT_GUEST_PUBLISH: Hourly community guest publish cap reached. Sign in to publish directly.');
    }

    const safeGuestHandle =
      resolvedStudio.normalized && resolvedStudio.normalized !== 'atelier_guest'
        ? `@${resolvedStudio.normalized}`
        : '@atelier_guest';

    const { sessionToken: _ignored, ...payload } = args;
    return await insertValidatedDesign(ctx, payload, safeGuestHandle, 'free');
  },
});

export const deleteDesign = mutation({
  args: {
    sessionToken: v.string(),
    slug: v.string(),
  },
  handler: async (ctx, args) => {
    const resolved = await resolveSession(ctx, args.sessionToken);
    if (!resolved) {
      return { ok: false as const, error: 'SESSION_EXPIRED' as const };
    }
    const doc = await ctx.db
      .query('designs')
      .withIndex('by_slug', (q) => q.eq('slug', args.slug))
      .first();
    if (!doc) {
      return { ok: false as const, error: 'NOT_FOUND' as const };
    }
    const docOwner = doc.authorHandle.replace(/^@+/, '').toLowerCase();
    if (docOwner !== resolved.user.handle) {
      return { ok: false as const, error: 'FORBIDDEN' as const };
    }

    // Reclaim all associated `_storage` blobs immediately so zero orphaned files remain
    if (doc.customImageStorageId) await ctx.storage.delete(doc.customImageStorageId);
    if (doc.backImageStorageId) await ctx.storage.delete(doc.backImageStorageId);
    if (doc.detailImageStorageId) await ctx.storage.delete(doc.detailImageStorageId);
    await ctx.db.delete(doc._id);

    return { ok: true as const, deletedSlug: args.slug };
  },
});

export const toggleLike = mutation({
  args: {
    slug: v.string(),
    delta: v.union(v.literal(1), v.literal(-1)),
  },
  handler: async (ctx, args) => {
    const doc = await ctx.db
      .query('designs')
      .withIndex('by_slug', (q) => q.eq('slug', args.slug))
      .first();
    if (!doc) return null;
    const nextLikes = Math.max(0, doc.likes + args.delta);
    await ctx.db.patch(doc._id, { likes: nextLikes });
    return { slug: doc.slug, likes: nextLikes };
  },
});

export const listComments = query({
  args: { designSlug: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query('comments')
      .withIndex('by_design_slug', (q) => q.eq('designSlug', args.designSlug))
      .order('desc')
      .take(40);
  },
});

export const addComment = mutation({
  args: {
    designSlug: v.string(),
    authorHandle: v.string(),
    body: v.string(),
    sessionToken: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const cleanBody = args.body.trim().slice(0, 220);
    if (!cleanBody) return null;

    const now = Date.now();
    const oneHourAgo = now - 60 * 60 * 1000;
    const recent = await ctx.db
      .query('comments')
      .withIndex('by_design_slug', (q) =>
        q.eq('designSlug', args.designSlug).gte('createdAt', oneHourAgo),
      )
      .take(COMMENT_MAX_PER_HOUR_PER_LOOK + 1);
    if (recent.length >= COMMENT_MAX_PER_HOUR_PER_LOOK) {
      throw new Error('RATE_LIMIT_COMMENT: Too many comments on this look in the last hour.');
    }

    let handle = '@atelier_guest';
    const resolved = args.sessionToken ? await resolveSession(ctx, args.sessionToken) : null;
    if (resolved) {
      handle = `@${resolved.user.handle}`;
    } else {
      const rawHandle = args.authorHandle.trim().slice(0, 28) || '@atelier_guest';
      const resolvedStudio = await resolveCanonicalStudioHandle(ctx, rawHandle);
      // Prevent unauthenticated comment spoofing of registered studios
      if (!resolvedStudio.user && resolvedStudio.normalized) {
        handle = `@${resolvedStudio.normalized}`;
      }
    }

    const id = await ctx.db.insert('comments', {
      designSlug: args.designSlug,
      authorHandle: handle,
      body: cleanBody,
      createdAt: now,
    });
    return { id };
  },
});

export const submitStudioInquiry = mutation({
  args: {
    studioHandle: v.string(),
    designSlug: v.string(),
    designTitle: v.string(),
    buyerName: v.string(),
    buyerEmail: v.optional(v.string()),
    heightCm: v.number(),
    build: v.string(),
    recommendedSize: v.string(),
    alterationSummary: v.string(),
    fitScoreBefore: v.number(),
  },
  handler: async (ctx, args) => {
    const resolvedStudio = await resolveCanonicalStudioHandle(ctx, args.studioHandle);
    const cleanStudio = resolvedStudio.canonicalHandle || 'atelier';
    const now = Date.now();
    const oneHourAgo = now - 60 * 60 * 1000;
    const recent = await ctx.db
      .query('studioInquiries')
      .withIndex('by_studio', (q) => q.eq('studioHandle', cleanStudio).gte('createdAt', oneHourAgo))
      .take(INQUIRY_MAX_PER_HOUR_PER_STUDIO + 1);
    if (recent.length >= INQUIRY_MAX_PER_HOUR_PER_STUDIO) {
      throw new Error('RATE_LIMIT_INQUIRY: Too many bespoke tickets sent to this studio in the last hour.');
    }

    const id = await ctx.db.insert('studioInquiries', {
      studioHandle: cleanStudio,
      designSlug: args.designSlug.slice(0, 80),
      designTitle: args.designTitle.trim().slice(0, 80),
      buyerName: args.buyerName.trim().slice(0, 48) || 'Guest Buyer',
      buyerEmail: args.buyerEmail?.trim().slice(0, 120) || undefined,
      heightCm: Math.min(210, Math.max(140, Math.round(args.heightCm))),
      build: args.build.slice(0, 24),
      recommendedSize: args.recommendedSize.slice(0, 8),
      alterationSummary: args.alterationSummary.trim().slice(0, 420),
      fitScoreBefore: Math.min(100, Math.max(0, Math.round(args.fitScoreBefore))),
      createdAt: now,
    });
    return { id: String(id), studioHandle: cleanStudio };
  },
});

export const listStudioInquiries = query({
  args: {
    studioHandle: v.string(),
    sessionToken: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // Buyer email & bespoke fit tickets contain PII — strictly require studio owner authentication!
    if (!args.sessionToken) return [];
    const resolved = await resolveSession(ctx, args.sessionToken);
    if (!resolved) return [];

    const resolvedStudio = await resolveCanonicalStudioHandle(ctx, args.studioHandle);
    const cleanStudio = resolvedStudio.canonicalHandle;
    if (!cleanStudio || resolved.user.handle !== cleanStudio) {
      return [];
    }

    return await ctx.db
      .query('studioInquiries')
      .withIndex('by_studio', (q) => q.eq('studioHandle', cleanStudio))
      .order('desc')
      .take(30);
  },
});
