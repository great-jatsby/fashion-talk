import { v } from 'convex/values';
import { internalMutation, mutation, query, QueryCtx, MutationCtx } from './_generated/server';
import {
  buildCandidateHandleSuggestions,
  constantTimeEqual,
  normalizeEmail,
  normalizeHandle,
  randomHex,
  sha256Hex,
  validateHandle,
} from './authCrypto';
import {
  MAX_AVATAR_IMAGE_BYTES,
  validateAndEnforceStorageBlob,
} from './storageMaintenance';

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const OTP_COOLDOWN_MS = 45 * 1000; // 45s between resends
const OTP_MAX_PER_HOUR = 6;
const OTP_GLOBAL_MAX_PER_HOUR = 60; // Platform-wide hourly circuit breaker against random-email Resend spray
const OTP_MAX_ATTEMPTS = 5;
const DEFAULT_SESSION_DAYS = 14;
const HANDLE_ALIAS_TTL_MS = 90 * 24 * 60 * 60 * 1000; // 90-day old-handle anti-squat exclusivity lock (redirects remain forward-compatible permanently while unclaimed!)
const HANDLE_CHANGE_COOLDOWN_MS = 14 * 24 * 60 * 60 * 1000; // 14-day cooldown after initial 2 renames
const MAX_STUDIO_BIO_CHARS = 600;
const AVATAR_SWATCHES = ['#1F3A3D', '#8F2429', '#4B5257', '#233554', '#563D57', '#555E4A', '#3B2F28'];

function sanitizeReadableBio(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, MAX_STUDIO_BIO_CHARS);
}

/**
 * Forward-compatible canonical studio resolver:
 * 1. Direct match on `users.by_handle`
 * 2. Historical alias match on `handleAliases.by_handle` — resolves permanently (even past 90 days)
 *    as long as no other studio has newly claimed that old handle, ensuring old QR codes, tweets,
 *    deployed Shopify `<script data-studio="...">` tags, and bookmarks NEVER break!
 */
export async function resolveCanonicalStudioHandle(
  ctx: QueryCtx | MutationCtx,
  rawHandle: string,
) {
  const normalized = normalizeHandle(rawHandle);
  if (!normalized) {
    return { normalized: '', canonicalHandle: '', user: null, redirectedFrom: undefined };
  }
  const directUser = await ctx.db
    .query('users')
    .withIndex('by_handle', (q) => q.eq('handle', normalized))
    .first();
  if (directUser) {
    return {
      normalized,
      canonicalHandle: directUser.handle,
      user: directUser,
      redirectedFrom: undefined,
    };
  }

  const alias = await ctx.db
    .query('handleAliases')
    .withIndex('by_handle', (q) => q.eq('handle', normalized))
    .first();
  if (alias) {
    const targetUser = await ctx.db.get(alias.userId);
    if (targetUser) {
      return {
        normalized,
        canonicalHandle: targetUser.handle,
        user: targetUser,
        redirectedFrom: targetUser.handle !== normalized ? normalized : undefined,
      };
    }
  }

  return {
    normalized,
    canonicalHandle: normalized,
    user: null,
    redirectedFrom: undefined,
  };
}

async function findAvailableHandleSuggestions(
  ctx: QueryCtx | MutationCtx,
  rawHandle: string,
  now: number,
  maxSuggestions = 3,
): Promise<string[]> {
  const candidates = buildCandidateHandleSuggestions(rawHandle);
  const available: string[] = [];
  for (const cand of candidates) {
    if (available.length >= maxSuggestions) break;
    const u = await ctx.db
      .query('users')
      .withIndex('by_handle', (q) => q.eq('handle', cand))
      .first();
    if (u) continue;
    const al = await ctx.db
      .query('handleAliases')
      .withIndex('by_handle', (q) => q.eq('handle', cand))
      .first();
    if (al && al.expiresAt > now) continue;
    available.push(cand);
  }
  return available;
}

export async function resolveSession(ctx: QueryCtx | MutationCtx, sessionToken: string) {
  const clean = sessionToken.trim();
  if (!clean) return null;
  const tokenHash = await sha256Hex(clean);
  const session = await ctx.db
    .query('authSessions')
    .withIndex('by_token_hash', (q) => q.eq('tokenHash', tokenHash))
    .first();
  if (!session) return null;
  if (session.revokedAt) return null;
  if (session.expiresAt <= Date.now()) return null;

  const user = await ctx.db.get(session.userId);
  if (!user) return null;
  return { session, user };
}

export const createOtpChallenge = internalMutation({
  args: {
    email: v.string(),
    code: v.string(),
  },
  handler: async (ctx, args) => {
    const email = normalizeEmail(args.email);
    const now = Date.now();
    const oneHourAgo = now - 60 * 60 * 1000;

    const recent = await ctx.db
      .query('authChallenges')
      .withIndex('by_email', (q) => q.eq('email', email).gte('createdAt', oneHourAgo))
      .order('desc')
      .take(10);

    if (recent.length > 0 && now - recent[0].createdAt < OTP_COOLDOWN_MS) {
      const waitSec = Math.ceil((OTP_COOLDOWN_MS - (now - recent[0].createdAt)) / 1000);
      throw new Error(`RATE_LIMIT_COOLDOWN:${waitSec}`);
    }

    if (recent.length >= OTP_MAX_PER_HOUR) {
      throw new Error('RATE_LIMIT_HOURLY');
    }

    const globalRecent = await ctx.db
      .query('authChallenges')
      .withIndex('by_created', (q) => q.gte('createdAt', oneHourAgo))
      .take(OTP_GLOBAL_MAX_PER_HOUR + 1);
    if (globalRecent.length >= OTP_GLOBAL_MAX_PER_HOUR) {
      throw new Error('RATE_LIMIT_GLOBAL_HOURLY');
    }

    const challengeId = randomHex(20);
    const salt = randomHex(16);
    const codeHash = await sha256Hex(`${args.code}:${salt}`);
    const expiresAt = now + OTP_TTL_MS;

    await ctx.db.insert('authChallenges', {
      challengeId,
      email,
      codeHash,
      salt,
      attempts: 0,
      expiresAt,
      createdAt: now,
    });

    return { challengeId, expiresAt };
  },
});

export const verifyOtpAndCreateSession = mutation({
  args: {
    challengeId: v.string(),
    email: v.string(),
    code: v.string(),
    rememberDays: v.optional(v.number()),
    deviceLabel: v.optional(v.string()),
    claimDraft: v.optional(
      v.object({
        handle: v.optional(v.string()),
        displayName: v.optional(v.string()),
        bio: v.optional(v.string()),
        specialty: v.optional(v.string()),
        location: v.optional(v.string()),
        cardTheme: v.optional(
          v.union(
            v.literal('ivory'),
            v.literal('noir'),
            v.literal('linen'),
            v.literal('sakura'),
            v.literal('emerald'),
          ),
        ),
        cardMotif: v.optional(
          v.union(
            v.literal('ribbon'),
            v.literal('shears'),
            v.literal('sparkle'),
            v.literal('monogram'),
          ),
        ),
        whatsapp: v.optional(v.string()),
        avatarHex: v.optional(v.string()),
        instagram: v.optional(v.string()),
        website: v.optional(v.string()),
      }),
    ),
  },
  handler: async (ctx, args) => {
    const email = normalizeEmail(args.email);
    const cleanCode = args.code.replace(/\s+/g, '').trim();
    const now = Date.now();

    const challenge = await ctx.db
      .query('authChallenges')
      .withIndex('by_challenge_id', (q) => q.eq('challengeId', args.challengeId))
      .first();

    if (!challenge || challenge.email !== email) {
      return { ok: false as const, error: 'INVALID_CHALLENGE' as const };
    }
    if (challenge.consumedAt) {
      return { ok: false as const, error: 'CHALLENGE_USED' as const };
    }
    if (challenge.expiresAt <= now) {
      return { ok: false as const, error: 'CODE_EXPIRED' as const };
    }
    if (challenge.attempts >= OTP_MAX_ATTEMPTS) {
      return { ok: false as const, error: 'TOO_MANY_ATTEMPTS' as const };
    }

    const candidateHash = await sha256Hex(`${cleanCode}:${challenge.salt}`);
    if (!constantTimeEqual(candidateHash, challenge.codeHash)) {
      await ctx.db.patch(challenge._id, { attempts: challenge.attempts + 1 });
      return {
        ok: false as const,
        error: 'INVALID_CODE' as const,
        attemptsRemaining: Math.max(0, OTP_MAX_ATTEMPTS - (challenge.attempts + 1)),
      };
    }

    // Mark single-use challenge consumed immediately
    await ctx.db.patch(challenge._id, { consumedAt: now });

    // Look up or create user account + unique designer handle
    let user = await ctx.db
      .query('users')
      .withIndex('by_email', (q) => q.eq('email', email))
      .first();

    let isNewUser = false;
    if (!user) {
      isNewUser = true;
      const prefix = email.split('@')[0] || 'atelier';
      const requestedDraftHandle = args.claimDraft?.handle
        ? normalizeHandle(args.claimDraft.handle)
        : '';
      let baseHandle =
        requestedDraftHandle && validateHandle(requestedDraftHandle).valid
          ? requestedDraftHandle
          : normalizeHandle(prefix);
      if (!validateHandle(baseHandle).valid) {
        baseHandle = `atelier_${randomHex(2)}`;
      }
      let finalHandle = baseHandle;
      for (let attempt = 0; attempt < 12; attempt++) {
        const collision = await ctx.db
          .query('users')
          .withIndex('by_handle', (q) => q.eq('handle', finalHandle))
          .first();
        const aliasCollision = await ctx.db
          .query('handleAliases')
          .withIndex('by_handle', (q) => q.eq('handle', finalHandle))
          .first();
        if (!collision && (!aliasCollision || aliasCollision.expiresAt <= now)) break;
        finalHandle = `${baseHandle.slice(0, 18)}_${randomHex(2)}`;
      }

      const defaultDisplayName = prefix
        .replace(/[._-]+/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase())
        .slice(0, 36);
      const draftName = args.claimDraft?.displayName?.trim().slice(0, 48);
      const draftBio = args.claimDraft?.bio ? sanitizeReadableBio(args.claimDraft.bio) : '';
      const draftLocation = args.claimDraft?.location?.trim().slice(0, 48);
      const draftSpecialty = args.claimDraft?.specialty?.trim().slice(0, 64);
      const draftHex =
        args.claimDraft?.avatarHex && /^#[0-9a-fA-F]{6}$/.test(args.claimDraft.avatarHex)
          ? args.claimDraft.avatarHex.toUpperCase()
          : AVATAR_SWATCHES[Math.floor(Math.random() * AVATAR_SWATCHES.length)];

      const userId = await ctx.db.insert('users', {
        email,
        handle: finalHandle,
        displayName: draftName || defaultDisplayName || finalHandle,
        bio: draftBio || 'Independent voice-first fashion creator on Fashion Talk.',
        ...(draftBio
          ? {}
          : {
              bioEs: 'Creador independiente de moda por voz en Fashion Talk.',
              bioZh: 'Fashion Talk 独立语音时尚创作者。',
            }),
        location: draftLocation || 'Global Atelier',
        specialty: draftSpecialty || 'Voice Couture & AI Direction',
        avatarHex: draftHex,
        cardTheme: args.claimDraft?.cardTheme || 'linen',
        cardMotif: args.claimDraft?.cardMotif,
        whatsapp: args.claimDraft?.whatsapp?.trim().slice(0, 32) || undefined,
        instagram: args.claimDraft?.instagram?.trim().slice(0, 64) || undefined,
        website: args.claimDraft?.website?.trim().slice(0, 160) || undefined,
        availableForWork: true,
        mcpConnected: false,
        plan: 'free',
        createdAt: now,
        lastLoginAt: now,
      });
      user = (await ctx.db.get(userId))!;
    } else {
      await ctx.db.patch(user._id, { lastLoginAt: now });
    }

    const rememberDays = Math.min(30, Math.max(7, Math.round(args.rememberDays ?? DEFAULT_SESSION_DAYS)));
    const rawSessionToken = `ft_sess_${randomHex(32)}`;
    const tokenHash = await sha256Hex(rawSessionToken);
    const expiresAt = now + rememberDays * 24 * 60 * 60 * 1000;
    const deviceLabel = (args.deviceLabel || 'Web Browser').trim().slice(0, 64);

    const sessionId = await ctx.db.insert('authSessions', {
      userId: user._id,
      tokenHash,
      deviceLabel,
      rememberDays,
      createdAt: now,
      lastActiveAt: now,
      expiresAt,
    });

    const avatarStorageUrl = user.avatarStorageId
      ? await ctx.storage.getUrl(user.avatarStorageId)
      : null;

    return {
      ok: true as const,
      isNewUser,
      sessionToken: rawSessionToken,
      session: {
        id: String(sessionId),
        deviceLabel,
        rememberDays,
        createdAt: now,
        expiresAt,
      },
      user: {
        id: String(user._id),
        email: user.email || '',
        handle: user.handle,
        displayName: user.displayName,
        bio: user.bio,
        bioEs: user.bioEs,
        bioZh: user.bioZh,
        location: user.location,
        specialty: user.specialty,
        avatarHex: user.avatarHex,
        avatarImageUrl: avatarStorageUrl ?? user.avatarImageUrl,
        cardTheme: user.cardTheme,
        cardMotif: user.cardMotif,
        whatsapp: user.whatsapp,
        website: user.website,
        instagram: user.instagram,
        tiktok: user.tiktok,
        facebook: user.facebook,
        xHandle: user.xHandle,
        xiaohongshu: user.xiaohongshu,
        availableForWork: user.availableForWork,
        mcpConnected: user.mcpConnected,
        plan: user.plan,
        isFoundingPatron: Boolean(user.isFoundingPatron),
        hasStripePortal: Boolean(user.stripeCustomerId && user.stripeSubscriptionId),
        stripeBillingInterval: user.stripeBillingInterval,
        stripeCancelAtPeriodEnd: Boolean(user.stripeCancelAtPeriodEnd),
        stripeCurrentPeriodEnd: user.stripeCurrentPeriodEnd,
      },
    };
  },
});

export const getSession = query({
  args: { sessionToken: v.string() },
  handler: async (ctx, args) => {
    const resolved = await resolveSession(ctx, args.sessionToken);
    if (!resolved) return null;
    const { session, user } = resolved;
    const now = Date.now();

    const allSessions = await ctx.db
      .query('authSessions')
      .withIndex('by_user', (q) => q.eq('userId', user._id))
      .order('desc')
      .take(20);
    const activeSessions = allSessions
      .filter((s) => !s.revokedAt && s.expiresAt > now)
      .map((s) => ({
        id: String(s._id),
        deviceLabel: s.deviceLabel,
        rememberDays: s.rememberDays,
        createdAt: s.createdAt,
        expiresAt: s.expiresAt,
        isCurrent: s._id === session._id,
      }));

    const tokens = await ctx.db
      .query('agentTokens')
      .withIndex('by_user', (q) => q.eq('userId', user._id))
      .order('desc')
      .take(12);
    const activeAgentTokens = tokens
      .filter((t) => !t.revokedAt)
      .map((t) => ({
        id: String(t._id),
        label: t.label,
        tokenPrefix: t.tokenPrefix,
        scopes: t.scopes,
        createdAt: t.createdAt,
        lastUsedAt: t.lastUsedAt,
      }));

    const avatarStorageUrl = user.avatarStorageId
      ? await ctx.storage.getUrl(user.avatarStorageId)
      : null;

    return {
      session: {
        id: String(session._id),
        deviceLabel: session.deviceLabel,
        rememberDays: session.rememberDays,
        createdAt: session.createdAt,
        expiresAt: session.expiresAt,
      },
      activeSessions,
      agentTokens: activeAgentTokens,
      user: {
        id: String(user._id),
        email: user.email || '',
        handle: user.handle,
        displayName: user.displayName,
        bio: user.bio,
        bioEs: user.bioEs,
        bioZh: user.bioZh,
        location: user.location,
        specialty: user.specialty,
        avatarHex: user.avatarHex,
        avatarImageUrl: avatarStorageUrl ?? user.avatarImageUrl,
        cardTheme: user.cardTheme,
        cardMotif: user.cardMotif,
        whatsapp: user.whatsapp,
        website: user.website,
        instagram: user.instagram,
        tiktok: user.tiktok,
        facebook: user.facebook,
        xHandle: user.xHandle,
        xiaohongshu: user.xiaohongshu,
        availableForWork: user.availableForWork,
        mcpConnected: user.mcpConnected,
        plan: user.plan,
        isFoundingPatron: Boolean(user.isFoundingPatron),
        hasStripePortal: Boolean(user.stripeCustomerId && user.stripeSubscriptionId),
        stripeBillingInterval: user.stripeBillingInterval,
        stripeCancelAtPeriodEnd: Boolean(user.stripeCancelAtPeriodEnd),
        stripeCurrentPeriodEnd: user.stripeCurrentPeriodEnd,
      },
    };
  },
});

export const checkHandleAvailability = query({
  args: {
    handle: v.string(),
    sessionToken: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const normalized = normalizeHandle(args.handle);
    const check = validateHandle(normalized);
    const now = Date.now();
    if (!check.valid) {
      const suggestions = await findAvailableHandleSuggestions(ctx, args.handle, now);
      return {
        available: false as const,
        status: 'invalid' as const,
        normalized,
        reason: check.reason || 'Invalid studio handle.',
        suggestions,
      };
    }

    const resolved = args.sessionToken ? await resolveSession(ctx, args.sessionToken) : null;
    const currentUserId = resolved?.user._id;

    const existingUser = await ctx.db
      .query('users')
      .withIndex('by_handle', (q) => q.eq('handle', normalized))
      .first();

    if (existingUser) {
      if (currentUserId && existingUser._id === currentUserId) {
        return {
          available: true as const,
          status: 'current' as const,
          normalized,
          suggestions: [] as string[],
        };
      }
      const suggestions = await findAvailableHandleSuggestions(ctx, normalized, now);
      return {
        available: false as const,
        status: 'taken' as const,
        normalized,
        ownerDisplayName: existingUser.displayName,
        reason: 'This studio link is already claimed by another designer.',
        suggestions,
      };
    }

    const existingAlias = await ctx.db
      .query('handleAliases')
      .withIndex('by_handle', (q) => q.eq('handle', normalized))
      .first();

    if (existingAlias && existingAlias.expiresAt > now) {
      if (currentUserId && existingAlias.userId === currentUserId) {
        return {
          available: true as const,
          status: 'reclaimable' as const,
          normalized,
          suggestions: [] as string[],
        };
      }
      const suggestions = await findAvailableHandleSuggestions(ctx, normalized, now);
      return {
        available: false as const,
        status: 'protected_alias' as const,
        normalized,
        expiresAt: existingAlias.expiresAt,
        reason: 'Reserved under another studio’s 90-day rename protection.',
        suggestions,
      };
    }

    return {
      available: true as const,
      status: 'available' as const,
      normalized,
      suggestions: [] as string[],
    };
  },
});

export const logoutSession = mutation({
  args: { sessionToken: v.string() },
  handler: async (ctx, args) => {
    const resolved = await resolveSession(ctx, args.sessionToken);
    if (!resolved) return { ok: true };
    await ctx.db.patch(resolved.session._id, { revokedAt: Date.now() });
    return { ok: true };
  },
});

export const revokeAllSessions = mutation({
  args: { sessionToken: v.string() },
  handler: async (ctx, args) => {
    const resolved = await resolveSession(ctx, args.sessionToken);
    if (!resolved) return { ok: false, count: 0 };
    const now = Date.now();
    const sessions = await ctx.db
      .query('authSessions')
      .withIndex('by_user', (q) => q.eq('userId', resolved.user._id))
      .take(50);
    let count = 0;
    for (const s of sessions) {
      if (!s.revokedAt) {
        await ctx.db.patch(s._id, { revokedAt: now });
        count++;
      }
    }
    return { ok: true, count };
  },
});

export const updateDesignerProfile = mutation({
  args: {
    sessionToken: v.string(),
    handle: v.optional(v.string()),
    displayName: v.optional(v.string()),
    bio: v.optional(v.string()),
    bioEs: v.optional(v.string()),
    bioZh: v.optional(v.string()),
    location: v.optional(v.string()),
    specialty: v.optional(v.string()),
    avatarHex: v.optional(v.string()),
    avatarImageUrl: v.optional(v.string()),
    avatarStorageId: v.optional(v.id('_storage')),
    cardTheme: v.optional(
      v.union(
        v.literal('ivory'),
        v.literal('noir'),
        v.literal('linen'),
        v.literal('sakura'),
        v.literal('emerald'),
      ),
    ),
    cardMotif: v.optional(
      v.union(
        v.literal('ribbon'),
        v.literal('shears'),
        v.literal('sparkle'),
        v.literal('monogram'),
      ),
    ),
    whatsapp: v.optional(v.string()),
    website: v.optional(v.string()),
    instagram: v.optional(v.string()),
    tiktok: v.optional(v.string()),
    facebook: v.optional(v.string()),
    xHandle: v.optional(v.string()),
    xiaohongshu: v.optional(v.string()),
    availableForWork: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const resolved = await resolveSession(ctx, args.sessionToken);
    if (!resolved) {
      return { ok: false as const, error: 'SESSION_EXPIRED' as const };
    }
    const { user } = resolved;
    const now = Date.now();

    const previousHandle = user.handle;
    let nextHandle = user.handle;
    let handleChanged = false;

    if (args.handle !== undefined) {
      const normalized = normalizeHandle(args.handle);
      const check = validateHandle(normalized);
      if (!check.valid) {
        return { ok: false as const, error: check.reason || 'INVALID_HANDLE' };
      }
      if (normalized !== user.handle) {
        const priorChanges = user.handleChangeCount ?? 0;
        if (
          priorChanges >= 2 &&
          user.lastHandleChangedAt &&
          now - user.lastHandleChangedAt < HANDLE_CHANGE_COOLDOWN_MS
        ) {
          return {
            ok: false as const,
            error: 'HANDLE_COOLDOWN' as const,
            nextAllowedAt: user.lastHandleChangedAt + HANDLE_CHANGE_COOLDOWN_MS,
          };
        }

        const collision = await ctx.db
          .query('users')
          .withIndex('by_handle', (q) => q.eq('handle', normalized))
          .first();
        if (collision && collision._id !== user._id) {
          return { ok: false as const, error: 'HANDLE_TAKEN' as const };
        }

        const aliasCollision = await ctx.db
          .query('handleAliases')
          .withIndex('by_handle', (q) => q.eq('handle', normalized))
          .first();
        if (aliasCollision && aliasCollision.expiresAt > now && aliasCollision.userId !== user._id) {
          return { ok: false as const, error: 'HANDLE_PROTECTED_ALIAS' as const };
        }

        if (aliasCollision) {
          await ctx.db.delete(aliasCollision._id);
        }

        nextHandle = normalized;
        handleChanged = true;
      }
    }

    const cleanUrl = (val?: string) => {
      const trimmed = val?.trim().slice(0, 160);
      return trimmed || undefined;
    };

    // Enforce <= 96KB avatar storage blob & immediately delete old avatar blob on replace/clear
    let nextAvatarStorageId = user.avatarStorageId;
    if (args.avatarStorageId) {
      await validateAndEnforceStorageBlob(ctx, args.avatarStorageId, MAX_AVATAR_IMAGE_BYTES);
      if (user.avatarStorageId && user.avatarStorageId !== args.avatarStorageId) {
        await ctx.storage.delete(user.avatarStorageId);
      }
      nextAvatarStorageId = args.avatarStorageId;
    } else if (args.avatarImageUrl !== undefined && args.avatarImageUrl.trim().length === 0) {
      if (user.avatarStorageId) {
        await ctx.storage.delete(user.avatarStorageId);
      }
      nextAvatarStorageId = undefined;
    }

    // Keep DB documents tiny (<2KB/user): never store bulky >48KB base64 images inside `users` rows!
    const nextAvatarImageUrl = args.avatarStorageId
      ? undefined
      : args.avatarImageUrl !== undefined
        ? args.avatarImageUrl.trim().length === 0
          ? undefined
          : /^(https?:\/\/|\/looks\/)/i.test(args.avatarImageUrl.trim()) &&
              args.avatarImageUrl.length <= 512
            ? args.avatarImageUrl.trim()
            : /^data:image\/(webp|jpeg|png);base64,/i.test(args.avatarImageUrl.trim()) &&
                args.avatarImageUrl.length <= 48_000
              ? args.avatarImageUrl.trim()
              : user.avatarImageUrl
        : user.avatarImageUrl;

    const bioUpdated = args.bio !== undefined;
    const nextBio = bioUpdated ? sanitizeReadableBio(args.bio!) : user.bio;
    const nextBioEs =
      args.bioEs !== undefined
        ? sanitizeReadableBio(args.bioEs) || undefined
        : bioUpdated
          ? undefined
          : user.bioEs;
    const nextBioZh =
      args.bioZh !== undefined
        ? sanitizeReadableBio(args.bioZh) || undefined
        : bioUpdated
          ? undefined
          : user.bioZh;

    await ctx.db.patch(user._id, {
      handle: nextHandle,
      displayName: args.displayName !== undefined ? args.displayName.trim().slice(0, 48) || nextHandle : user.displayName,
      bio: nextBio,
      bioEs: nextBioEs,
      bioZh: nextBioZh,
      location: args.location !== undefined ? args.location.trim().slice(0, 48) : user.location,
      specialty: args.specialty !== undefined ? args.specialty.trim().slice(0, 64) : user.specialty,
      avatarHex:
        args.avatarHex && /^#[0-9a-fA-F]{6}$/.test(args.avatarHex)
          ? args.avatarHex
          : user.avatarHex,
      avatarImageUrl: nextAvatarImageUrl,
      avatarStorageId: nextAvatarStorageId,
      cardTheme: args.cardTheme !== undefined ? args.cardTheme : user.cardTheme,
      cardMotif: args.cardMotif !== undefined ? args.cardMotif : user.cardMotif,
      whatsapp: args.whatsapp !== undefined ? cleanUrl(args.whatsapp) : user.whatsapp,
      website: args.website !== undefined ? cleanUrl(args.website) : user.website,
      instagram: args.instagram !== undefined ? cleanUrl(args.instagram) : user.instagram,
      tiktok: args.tiktok !== undefined ? cleanUrl(args.tiktok) : user.tiktok,
      facebook: args.facebook !== undefined ? cleanUrl(args.facebook) : user.facebook,
      xHandle: args.xHandle !== undefined ? cleanUrl(args.xHandle) : user.xHandle,
      xiaohongshu: args.xiaohongshu !== undefined ? cleanUrl(args.xiaohongshu) : user.xiaohongshu,
      availableForWork:
        args.availableForWork !== undefined ? args.availableForWork : user.availableForWork,
      ...(handleChanged
        ? {
            lastHandleChangedAt: now,
            handleChangeCount: (user.handleChangeCount ?? 0) + 1,
          }
        : {}),
    });

    if (handleChanged) {
      const existingOldAlias = await ctx.db
        .query('handleAliases')
        .withIndex('by_handle', (q) => q.eq('handle', previousHandle))
        .first();
      if (existingOldAlias) {
        await ctx.db.patch(existingOldAlias._id, {
          userId: user._id,
          expiresAt: now + HANDLE_ALIAS_TTL_MS,
        });
      } else {
        await ctx.db.insert('handleAliases', {
          handle: previousHandle,
          userId: user._id,
          createdAt: now,
          expiresAt: now + HANDLE_ALIAS_TTL_MS,
        });
      }

      const oldWithAt = `@${previousHandle}`;
      const newWithAt = `@${nextHandle}`;
      const ownedLooks = await ctx.db
        .query('designs')
        .withIndex('by_author_handle', (q) => q.eq('authorHandle', oldWithAt))
        .take(100);
      for (const look of ownedLooks) {
        await ctx.db.patch(look._id, { authorHandle: newWithAt });
      }

      const ownedInquiries = await ctx.db
        .query('studioInquiries')
        .withIndex('by_studio', (q) => q.eq('studioHandle', previousHandle))
        .take(100);
      for (const inq of ownedInquiries) {
        await ctx.db.patch(inq._id, { studioHandle: nextHandle });
      }

      const ownedFitEvents = await ctx.db
        .query('fitWidgetEvents')
        .withIndex('by_studio_handle', (q) => q.eq('studioHandle', previousHandle))
        .take(200);
      for (const ev of ownedFitEvents) {
        await ctx.db.patch(ev._id, { studioHandle: nextHandle });
      }
    }

    const updated = (await ctx.db.get(user._id))!;
    const updatedAvatarUrl = updated.avatarStorageId
      ? await ctx.storage.getUrl(updated.avatarStorageId)
      : null;
    const activeAliases = (
      await ctx.db
        .query('handleAliases')
        .withIndex('by_user', (q) => q.eq('userId', user._id))
        .take(10)
    ).map((a) => ({ handle: a.handle, expiresAt: a.expiresAt }));

    return {
      ok: true as const,
      handleChanged,
      previousHandle: handleChanged ? previousHandle : undefined,
      aliases: activeAliases,
      user: {
        id: String(updated._id),
        email: updated.email || '',
        handle: updated.handle,
        displayName: updated.displayName,
        bio: updated.bio,
        bioEs: updated.bioEs,
        bioZh: updated.bioZh,
        location: updated.location,
        specialty: updated.specialty,
        avatarHex: updated.avatarHex,
        avatarImageUrl: updatedAvatarUrl ?? updated.avatarImageUrl,
        cardTheme: updated.cardTheme,
        cardMotif: updated.cardMotif,
        whatsapp: updated.whatsapp,
        website: updated.website,
        instagram: updated.instagram,
        tiktok: updated.tiktok,
        facebook: updated.facebook,
        xHandle: updated.xHandle,
        xiaohongshu: updated.xiaohongshu,
        availableForWork: updated.availableForWork,
        mcpConnected: updated.mcpConnected,
        plan: updated.plan,
        isFoundingPatron: Boolean(updated.isFoundingPatron),
        hasStripePortal: Boolean(updated.stripeCustomerId && updated.stripeSubscriptionId),
        stripeBillingInterval: updated.stripeBillingInterval,
        stripeCancelAtPeriodEnd: Boolean(updated.stripeCancelAtPeriodEnd),
        stripeCurrentPeriodEnd: updated.stripeCurrentPeriodEnd,
        handleChangeCount: updated.handleChangeCount ?? 0,
        lastHandleChangedAt: updated.lastHandleChangedAt,
      },
    };
  },
});

export const createAgentToken = mutation({
  args: {
    sessionToken: v.string(),
    label: v.string(),
  },
  handler: async (ctx, args) => {
    const resolved = await resolveSession(ctx, args.sessionToken);
    if (!resolved) {
      return { ok: false as const, error: 'SESSION_EXPIRED' as const };
    }
    const { user } = resolved;
    const rawToken = `ft_live_${randomHex(24)}`;
    const tokenHash = await sha256Hex(rawToken);
    const tokenPrefix = `${rawToken.slice(0, 14)}…${rawToken.slice(-4)}`;
    const label = args.label.trim().slice(0, 48) || 'Personal AI Agent';
    const now = Date.now();

    const id = await ctx.db.insert('agentTokens', {
      userId: user._id,
      label,
      tokenPrefix,
      tokenHash,
      scopes: ['looks:read', 'looks:write', 'profile:read'],
      createdAt: now,
    });

    if (!user.mcpConnected) {
      await ctx.db.patch(user._id, { mcpConnected: true });
    }

    return {
      ok: true as const,
      id: String(id),
      rawToken,
      tokenPrefix,
      label,
      createdAt: now,
    };
  },
});

export const revokeAgentToken = mutation({
  args: {
    sessionToken: v.string(),
    tokenId: v.id('agentTokens'),
  },
  handler: async (ctx, args) => {
    const resolved = await resolveSession(ctx, args.sessionToken);
    if (!resolved) return { ok: false };
    const doc = await ctx.db.get(args.tokenId);
    if (!doc || doc.userId !== resolved.user._id) return { ok: false };
    await ctx.db.patch(doc._id, { revokedAt: Date.now() });
    return { ok: true };
  },
});

export const verifyAgentTokenInternal = internalMutation({
  args: { rawToken: v.string() },
  handler: async (ctx, args) => {
    const clean = args.rawToken.trim();
    if (!clean.startsWith('ft_live_')) return null;
    const tokenHash = await sha256Hex(clean);
    const rec = await ctx.db
      .query('agentTokens')
      .withIndex('by_token_hash', (q) => q.eq('tokenHash', tokenHash))
      .first();
    if (!rec || rec.revokedAt) return null;
    if (rec.expiresAt && rec.expiresAt <= Date.now()) return null;
    const user = await ctx.db.get(rec.userId);
    if (!user) return null;
    await ctx.db.patch(rec._id, { lastUsedAt: Date.now() });
    return {
      user: {
        id: String(user._id),
        handle: user.handle,
        displayName: user.displayName,
        bio: user.bio,
        bioEs: user.bioEs,
        bioZh: user.bioZh,
        location: user.location,
        specialty: user.specialty,
      },
      scopes: rec.scopes,
    };
  },
});

export const listDesigners = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const limit = Math.min(Math.max(args.limit ?? 24, 1), 60);
    const users = await ctx.db.query('users').withIndex('by_created').order('desc').take(limit);
    const allDesigns = await ctx.db.query('designs').withIndex('by_created').order('desc').take(120);

    // O(U + D) hash-map index instead of O(U * D) nested linear scans
    const designsByHandle = new Map<string, typeof allDesigns>();
    for (const d of allDesigns) {
      const key = d.authorHandle.toLowerCase();
      const bucket = designsByHandle.get(key);
      if (bucket) bucket.push(d);
      else designsByHandle.set(key, [d]);
    }

    const results = await Promise.all(
      users.map(async (u) => {
        const handleKey = `@${u.handle}`.toLowerCase();
        const owned = designsByHandle.get(handleKey) ?? [];
        const [avatarStorageUrl, previews] = await Promise.all([
          u.avatarStorageId ? ctx.storage.getUrl(u.avatarStorageId) : null,
          Promise.all(
            owned.slice(0, 3).map(async (d) => {
              const storageUrl = d.customImageStorageId
                ? await ctx.storage.getUrl(d.customImageStorageId)
                : null;
              return {
                slug: d.slug,
                title: d.title,
                titleEn: d.titleEn,
                issueCode: d.issueCode,
                imageUrl: storageUrl ?? d.customImageUrl ?? null,
                primaryHex: d.dna.palette[0]?.hex ?? '#1F3A3D',
              };
            }),
          ),
        ]);
        return {
          id: String(u._id),
          handle: u.handle,
          displayName: u.displayName,
          bio: u.bio,
          bioEs: u.bioEs,
          bioZh: u.bioZh,
          location: u.location,
          specialty: u.specialty,
          avatarHex: u.avatarHex,
          avatarImageUrl: avatarStorageUrl ?? u.avatarImageUrl ?? previews[0]?.imageUrl ?? undefined,
          cardTheme: u.cardTheme,
          cardMotif: u.cardMotif,
          whatsapp: u.whatsapp,
          website: u.website,
          instagram: u.instagram,
          tiktok: u.tiktok,
          facebook: u.facebook,
          xHandle: u.xHandle,
          xiaohongshu: u.xiaohongshu,
          availableForWork: u.availableForWork,
          mcpConnected: u.mcpConnected,
          plan: u.plan,
          isFoundingPatron: Boolean(u.isFoundingPatron),
          lookCount: owned.length,
          totalLikes: owned.reduce((sum, d) => sum + d.likes, 0),
          previews,
        };
      }),
    );

    // Prioritize studios with published editorial photography and Studio Pro verification
    return results.sort((a, b) => {
      if ((b.lookCount > 0 ? 1 : 0) !== (a.lookCount > 0 ? 1 : 0)) {
        return (b.lookCount > 0 ? 1 : 0) - (a.lookCount > 0 ? 1 : 0);
      }
      if ((b.plan === 'pro' ? 1 : 0) !== (a.plan === 'pro' ? 1 : 0)) {
        return (b.plan === 'pro' ? 1 : 0) - (a.plan === 'pro' ? 1 : 0);
      }
      return b.totalLikes - a.totalLikes;
    });
  },
});

export const getDesignerByHandle = query({
  args: { handle: v.string() },
  handler: async (ctx, args) => {
    const resolvedStudio = await resolveCanonicalStudioHandle(ctx, args.handle);
    if (!resolvedStudio.normalized) return null;

    const { normalized, user, redirectedFrom } = resolvedStudio;

    const activeHandle = user ? user.handle : normalized;
    const handleWithAt = `@${activeHandle}`;
    const looksRaw = await ctx.db
      .query('designs')
      .withIndex('by_author_handle', (q) => q.eq('authorHandle', handleWithAt))
      .order('desc')
      .take(40);

    const looks = await Promise.all(
      looksRaw.map(async (doc) => {
        const storageUrl = doc.customImageStorageId
          ? await ctx.storage.getUrl(doc.customImageStorageId)
          : null;
        return {
          ...doc,
          customImageUrl: storageUrl ?? doc.customImageUrl,
        };
      }),
    );

    if (!user && looks.length === 0) return null;

    const activeAliases = user
      ? (
          await ctx.db
            .query('handleAliases')
            .withIndex('by_user', (q) => q.eq('userId', user._id))
            .take(10)
        ).map((a) => ({
          handle: a.handle,
          expiresAt: a.expiresAt,
        }))
      : [];

    const userAvatarStorageUrl = user?.avatarStorageId
      ? await ctx.storage.getUrl(user.avatarStorageId)
      : null;

    return {
      redirectedFrom,
      aliases: activeAliases,
      profile: user
        ? {
            id: String(user._id),
            handle: user.handle,
            displayName: user.displayName,
            bio: user.bio,
            bioEs: user.bioEs,
            bioZh: user.bioZh,
            location: user.location,
            specialty: user.specialty,
            avatarHex: user.avatarHex,
            avatarImageUrl:
              userAvatarStorageUrl ?? user.avatarImageUrl ?? looks[0]?.customImageUrl ?? undefined,
            cardTheme: user.cardTheme,
            cardMotif: user.cardMotif,
            whatsapp: user.whatsapp,
            website: user.website,
            instagram: user.instagram,
            tiktok: user.tiktok,
            facebook: user.facebook,
            xHandle: user.xHandle,
            xiaohongshu: user.xiaohongshu,
            availableForWork: user.availableForWork,
            mcpConnected: user.mcpConnected,
            plan: user.plan,
            isFoundingPatron: Boolean(user.isFoundingPatron),
          }
        : {
            id: `guest-${normalized}`,
            handle: normalized,
            displayName: `@${normalized}`,
            bio: 'Independent voice-first fashion creator on Fashion Talk.',
            location: 'Global Atelier',
            specialty: 'Voice Couture',
            avatarHex: looks[0]?.dna.palette[0]?.hex ?? '#1F3A3D',
            avatarImageUrl: looks[0]?.customImageUrl ?? undefined,
            availableForWork: false,
            mcpConnected: false,
            plan: 'free' as const,
            isFoundingPatron: false,
          },
      looks,
    };
  },
});
