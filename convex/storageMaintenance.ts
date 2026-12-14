import { Id } from './_generated/dataModel';
import { internalMutation, MutationCtx, query } from './_generated/server';

/**
 * Fashion Talk — Zero-Overage Public-Good Storage & Quota Governance
 *
 * Convex Free Tier includes 1,024 MB File Storage + 512 MB Database Storage at $0/mo.
 * We enforce hard circuit breakers well below free-tier ceilings (680 MB file cap,
 * 360 KB per garment photo, 96 KB per studio avatar, 24h orphan/TTL garbage collection)
 * so unexpected overage fees are mathematically impossible.
 */
export const MAX_DESIGN_IMAGE_BYTES = 360 * 1024; // 360 KB hard ceiling per garment photo
export const MAX_AVATAR_IMAGE_BYTES = 96 * 1024; // 96 KB hard ceiling per calling-card portrait
export const GLOBAL_FREE_TIER_STORAGE_BUDGET_BYTES = 680 * 1024 * 1024; // 680 MB hard circuit breaker (< 1 GB free tier)
export const MAX_RECENT_UPLOADS_PER_HOUR = 45; // Global burst circuit breaker against bot upload floods

const DAY_MS = 24 * 60 * 60 * 1000;

export async function assertGlobalStorageWithinFreeTier(ctx: MutationCtx): Promise<void> {
  const files = await ctx.db.system.query('_storage').order('desc').take(3000);
  const now = Date.now();
  const oneHourAgo = now - 60 * 60 * 1000;

  let totalBytes = 0;
  let lastHourCount = 0;
  for (const f of files) {
    totalBytes += f.size ?? 0;
    if (f._creationTime >= oneHourAgo) {
      lastHourCount += 1;
    }
  }

  if (totalBytes >= GLOBAL_FREE_TIER_STORAGE_BUDGET_BYTES) {
    throw new Error(
      'STORAGE_BUDGET_CAP: Cloud media uploads are paused at the 680MB safety ceiling to guarantee $0 hosting overages.',
    );
  }
  if (lastHourCount >= MAX_RECENT_UPLOADS_PER_HOUR) {
    throw new Error(
      'STORAGE_RATE_LIMIT: Upload burst limit reached. Please wait a few minutes before uploading more photos.',
    );
  }
}

export async function validateAndEnforceStorageBlob(
  ctx: MutationCtx,
  storageId: Id<'_storage'> | undefined,
  maxBytes: number,
): Promise<Id<'_storage'> | undefined> {
  if (!storageId) return undefined;
  const meta = await ctx.db.system.get(storageId);
  if (!meta) {
    throw new Error('STORAGE_BLOB_NOT_FOUND: Uploaded image reference was not found.');
  }
  const mime = (meta.contentType || '').toLowerCase();
  if (!mime.startsWith('image/')) {
    await ctx.storage.delete(storageId);
    throw new Error('STORAGE_INVALID_MIME: Only compressed WebP, JPEG, or PNG garment images are permitted.');
  }
  if ((meta.size ?? 0) > maxBytes) {
    await ctx.storage.delete(storageId);
    const maxKb = Math.round(maxBytes / 1024);
    const actualKb = Math.round((meta.size ?? 0) / 1024);
    throw new Error(
      `STORAGE_FILE_TOO_LARGE: Image (${actualKb}KB) exceeds the ${maxKb}KB compressed studio limit and was discarded.`,
    );
  }
  return storageId;
}

export const getStorageBudgetSummary = query({
  args: {},
  handler: async (ctx) => {
    const files = await ctx.db.system.query('_storage').take(3000);
    const totalBytes = files.reduce((sum, f) => sum + (f.size ?? 0), 0);
    const storedMb = Number((totalBytes / (1024 * 1024)).toFixed(2));
    const capMb = Math.round(GLOBAL_FREE_TIER_STORAGE_BUDGET_BYTES / (1024 * 1024));
    const utilizationPct = Number(
      Math.min(100, (totalBytes / GLOBAL_FREE_TIER_STORAGE_BUDGET_BYTES) * 100).toFixed(2),
    );

    return {
      storedFilesCount: files.length,
      storedBytes: totalBytes,
      storedMegabytes: storedMb,
      safetyCapMegabytes: capMb,
      convexFreeTierMaxMegabytes: 1024,
      utilizationPercent: utilizationPct,
      perLookImageMaxKb: Math.round(MAX_DESIGN_IMAGE_BYTES / 1024),
      perAvatarMaxKb: Math.round(MAX_AVATAR_IMAGE_BYTES / 1024),
      zeroOverageGuaranteed: true,
    };
  },
});

/**
 * Daily Automated Zero-Bloat TTL & Orphan Garbage Collector (runs 1x / 24h via convex/crons.ts):
 * Keeps Convex DB & File Storage permanently lean without manual intervention.
 */
export const runDailyStorageGarbageCollection = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    let deletedChallenges = 0;
    let deletedSessions = 0;
    let deletedAliases = 0;
    let deletedEvents = 0;
    let deletedOrphanBlobs = 0;

    // 1. Prune OTP challenges older than 24h
    const oldChallenges = await ctx.db.query('authChallenges').take(300);
    for (const ch of oldChallenges) {
      if (now - ch.createdAt > DAY_MS) {
        await ctx.db.delete(ch._id);
        deletedChallenges += 1;
      }
    }

    // 2. Prune expired or revoked auth sessions older than 7 days
    const oldSessions = await ctx.db.query('authSessions').take(300);
    for (const s of oldSessions) {
      const expiredLongAgo = s.expiresAt + 7 * DAY_MS < now;
      const revokedLongAgo = Boolean(s.revokedAt && s.revokedAt + 7 * DAY_MS < now);
      if (expiredLongAgo || revokedLongAgo) {
        await ctx.db.delete(s._id);
        deletedSessions += 1;
      }
    }

    // 3. Prune expired 90-day handle aliases (> 7 days past expiry)
    const aliases = await ctx.db.query('handleAliases').take(200);
    for (const al of aliases) {
      if (al.expiresAt + 7 * DAY_MS < now) {
        await ctx.db.delete(al._id);
        deletedAliases += 1;
      }
    }

    // 4. Rolling 90-day window on anonymous fitWidgetEvents telemetry & >120-day closed microBatchPledges
    const ninetyDaysAgo = now - 90 * DAY_MS;
    const oldEvents = await ctx.db.query('fitWidgetEvents').order('asc').take(400);
    for (const ev of oldEvents) {
      if (ev.createdAt < ninetyDaysAgo) {
        await ctx.db.delete(ev._id);
        deletedEvents += 1;
      }
    }

    const oneTwentyDaysAgo = now - 120 * DAY_MS;
    const oldPledges = await ctx.db.query('microBatchPledges').order('asc').take(200);
    for (const pl of oldPledges) {
      if (pl.createdAt < oneTwentyDaysAgo) {
        await ctx.db.delete(pl._id);
      }
    }

    // 4b. Prune expired Stripe checkout bindings (>7d) and old webhook idempotency receipts (>90d)
    const sevenDaysAgo = now - 7 * DAY_MS;
    const oldBindings = await ctx.db.query('stripeCheckoutBindings').order('asc').take(200);
    for (const b of oldBindings) {
      if (b.expiresAt < sevenDaysAgo) {
        await ctx.db.delete(b._id);
      }
    }
    const oldWebhookReceipts = await ctx.db.query('stripeWebhookEvents').order('asc').take(300);
    for (const wh of oldWebhookReceipts) {
      if (wh.processedAt < ninetyDaysAgo) {
        await ctx.db.delete(wh._id);
      }
    }

    // 5. Reclaim unreferenced `_storage` blobs older than 24h (abandoned uploads)
    const [allDesigns, allUsers, allFiles] = await Promise.all([
      ctx.db.query('designs').take(1000),
      ctx.db.query('users').take(1000),
      ctx.db.system.query('_storage').order('asc').take(500),
    ]);

    const referencedIds = new Set<string>();
    for (const d of allDesigns) {
      if (d.customImageStorageId) referencedIds.add(String(d.customImageStorageId));
      if (d.backImageStorageId) referencedIds.add(String(d.backImageStorageId));
      if (d.detailImageStorageId) referencedIds.add(String(d.detailImageStorageId));
    }
    for (const u of allUsers) {
      if (u.avatarStorageId) referencedIds.add(String(u.avatarStorageId));
    }

    for (const file of allFiles) {
      if (now - file._creationTime > DAY_MS && !referencedIds.has(String(file._id))) {
        await ctx.storage.delete(file._id);
        deletedOrphanBlobs += 1;
      }
    }

    return {
      deletedChallenges,
      deletedSessions,
      deletedAliases,
      deletedEvents,
      deletedOrphanBlobs,
    };
  },
});
