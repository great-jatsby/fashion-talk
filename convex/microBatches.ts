import { v } from 'convex/values';
import { mutation, query } from './_generated/server';

const MAX_PLEDGES_PER_DROP = 60;
const MAX_PLEDGES_PER_HOUR_PER_DROP = 20;

export const getDropStateForDesign = query({
  args: { designSlug: v.string() },
  handler: async (ctx, args) => {
    const cleanSlug = args.designSlug.trim().toLowerCase().slice(0, 80);
    if (!cleanSlug) return null;

    const drop = await ctx.db
      .query('microBatchDrops')
      .withIndex('by_design_slug', (q) => q.eq('designSlug', cleanSlug))
      .first();

    const dropSlug = drop?.dropSlug ?? `mb-${cleanSlug}`;
    const pledges = await ctx.db
      .query('microBatchPledges')
      .withIndex('by_drop_slug', (q) => q.eq('dropSlug', dropSlug))
      .order('desc')
      .take(MAX_PLEDGES_PER_DROP);

    return {
      drop: drop ?? null,
      pledges: pledges.map((p) => ({
        id: String(p._id),
        dropSlug: p.dropSlug,
        designSlug: p.designSlug,
        backerHandle: p.backerHandle,
        heightCm: p.heightCm,
        build: p.build,
        recommendedSize: p.recommendedSize,
        hemBlock: p.hemBlock,
        note: p.note,
        createdAt: p.createdAt,
      })),
    };
  },
});

export const listActiveDrops = query({
  args: {},
  handler: async (ctx) => {
    const open = await ctx.db
      .query('microBatchDrops')
      .withIndex('by_status_created', (q) => q.eq('status', 'open'))
      .order('desc')
      .take(20);
    const funded = await ctx.db
      .query('microBatchDrops')
      .withIndex('by_status_created', (q) => q.eq('status', 'funded'))
      .order('desc')
      .take(10);
    return [...open, ...funded];
  },
});

export const pledgeMicroBatchSlot = mutation({
  args: {
    designSlug: v.string(),
    studioHandle: v.string(),
    titleEn: v.string(),
    titleZh: v.string(),
    targetPledges: v.number(),
    baselineCount: v.number(),
    unitPriceUsd: v.number(),
    bespokeSoloPriceUsd: v.number(),
    sampleRoomId: v.string(),
    backerHandle: v.string(),
    backerEmail: v.optional(v.string()),
    heightCm: v.number(),
    build: v.string(),
    recommendedSize: v.string(),
    hemBlock: v.union(
      v.literal('petite_-6cm'),
      v.literal('standard_0cm'),
      v.literal('tall_+6cm'),
    ),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const cleanDesignSlug = args.designSlug.trim().toLowerCase().slice(0, 80);
    const dropSlug = `mb-${cleanDesignSlug}`;
    const now = Date.now();
    const oneHourAgo = now - 60 * 60 * 1000;

    // Anti-spam & storage cap guard
    const existingPledges = await ctx.db
      .query('microBatchPledges')
      .withIndex('by_drop_slug', (q) => q.eq('dropSlug', dropSlug))
      .take(MAX_PLEDGES_PER_DROP + 1);

    if (existingPledges.length >= MAX_PLEDGES_PER_DROP) {
      throw new Error('MICROBATCH_FULL: This micro-batch run has reached its maximum backer capacity.');
    }

    const recentHourCount = existingPledges.filter((p) => p.createdAt >= oneHourAgo).length;
    if (recentHourCount >= MAX_PLEDGES_PER_HOUR_PER_DROP) {
      throw new Error('MICROBATCH_RATE_LIMIT: Too many reservations in the last hour. Try again shortly.');
    }

    let drop = await ctx.db
      .query('microBatchDrops')
      .withIndex('by_drop_slug', (q) => q.eq('dropSlug', dropSlug))
      .first();

    const targetPledges = Math.min(30, Math.max(5, Math.round(args.targetPledges)));
    const rawBacker = args.backerHandle.trim().slice(0, 28) || '@guest_backer';
    const backerHandle = rawBacker.startsWith('@') ? rawBacker : `@${rawBacker}`;

    const pledgeId = await ctx.db.insert('microBatchPledges', {
      dropSlug,
      designSlug: cleanDesignSlug,
      backerHandle,
      backerEmail: args.backerEmail?.trim().slice(0, 120) || undefined,
      heightCm: Math.min(210, Math.max(140, Math.round(args.heightCm))),
      build: args.build.slice(0, 24),
      recommendedSize: args.recommendedSize.slice(0, 6),
      hemBlock: args.hemBlock,
      note: args.note?.trim().slice(0, 160) || undefined,
      createdAt: now,
    });

    const nextCount = Math.min(
      MAX_PLEDGES_PER_DROP,
      (drop ? drop.pledgedCount : Math.max(0, Math.round(args.baselineCount))) + 1,
    );
    const nextStatus = nextCount >= targetPledges ? ('funded' as const) : ('open' as const);

    if (drop) {
      await ctx.db.patch(drop._id, {
        pledgedCount: nextCount,
        status: nextStatus,
      });
    } else {
      await ctx.db.insert('microBatchDrops', {
        dropSlug,
        designSlug: cleanDesignSlug,
        studioHandle: args.studioHandle.replace(/^@+/, '').toLowerCase().slice(0, 32) || 'atelier',
        titleEn: args.titleEn.trim().slice(0, 90),
        titleZh: args.titleZh.trim().slice(0, 90),
        storyNoteEn: 'Pre-validated height & hem micro-batch run — zero unsold inventory, <2% return risk.',
        storyNoteZh: '按每位参与者真实身高锁定衣长分档后统一开剪，零库存浪费、退货率低于 2%。',
        targetPledges,
        pledgedCount: nextCount,
        unitPriceUsd: Math.max(35, Math.round(args.unitPriceUsd)),
        bespokeSoloPriceUsd: Math.max(60, Math.round(args.bespokeSoloPriceUsd)),
        sampleRoomId: args.sampleRoomId.slice(0, 48),
        status: nextStatus,
        closesAt: now + 14 * 24 * 60 * 60 * 1000,
        createdAt: now,
      });
    }

    return {
      ok: true as const,
      pledgeId: String(pledgeId),
      dropSlug,
      pledgedCount: nextCount,
      targetPledges,
      status: nextStatus,
    };
  },
});
