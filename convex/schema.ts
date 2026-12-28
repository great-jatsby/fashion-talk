import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

export const colorSwatchValidator = v.object({
  name: v.string(),
  nameEn: v.string(),
  hex: v.string(),
  role: v.union(v.literal('primary'), v.literal('secondary'), v.literal('accent')),
});

export const fabricSpecValidator = v.object({
  name: v.string(),
  nameEn: v.string(),
  percentage: v.number(),
  texture: v.string(),
  weightGsm: v.number(),
});

export const garmentDnaValidator = v.object({
  category: v.string(),
  silhouette: v.string(),
  collar: v.string(),
  sleeves: v.string(),
  length: v.string(),
  primaryTexture: v.string(),
  palette: v.array(colorSwatchValidator),
  fabrics: v.array(fabricSpecValidator),
  details: v.array(v.string()),
  styleTags: v.array(v.string()),
  season: v.string(),
  occasion: v.string(),
  constructionNotes: v.array(v.string()),
  stylingNotes: v.string(),
  imagePrompt: v.string(),
});

export default defineSchema({
  designs: defineTable({
    slug: v.string(),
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
    likes: v.number(),
    remixes: v.number(),
    featured: v.boolean(),
    createdAt: v.number(),
  })
    .index('by_slug', ['slug'])
    .index('by_created', ['createdAt'])
    .index('by_likes', ['likes'])
    .index('by_author_handle', ['authorHandle', 'createdAt'])
    .index('by_remixed_from_slug', ['remixedFromSlug']),

  runwayThemes: defineTable({
    issueCode: v.string(),
    titleZh: v.string(),
    titleEn: v.string(),
    promptHintZh: v.string(),
    promptHintEn: v.string(),
    active: v.boolean(),
    createdAt: v.number(),
  }).index('by_active', ['active']),

  comments: defineTable({
    designSlug: v.string(),
    authorHandle: v.string(),
    body: v.string(),
    createdAt: v.number(),
  }).index('by_design_slug', ['designSlug', 'createdAt']),

  // Designer identities & <handle>.fashiontalk.app digital calling cards
  users: defineTable({
    email: v.optional(v.string()),
    handle: v.string(), // lowercase without leading '@', e.g. 'lin_atelier'
    displayName: v.string(),
    bio: v.string(),
    bioEs: v.optional(v.string()),
    bioZh: v.optional(v.string()),
    location: v.string(),
    specialty: v.string(),
    avatarHex: v.string(),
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
    availableForWork: v.boolean(),
    mcpConnected: v.boolean(),
    plan: v.union(v.literal('free'), v.literal('pro')),
    isFoundingPatron: v.optional(v.boolean()),
    stripeCustomerId: v.optional(v.string()),
    stripeSubscriptionId: v.optional(v.string()),
    stripeSubscriptionStatus: v.optional(v.string()),
    stripePriceId: v.optional(v.string()),
    stripeBillingInterval: v.optional(v.union(v.literal('month'), v.literal('year'))),
    stripeCancelAtPeriodEnd: v.optional(v.boolean()),
    stripeCurrentPeriodEnd: v.optional(v.number()),
    stripeLastEventCreated: v.optional(v.number()),
    proActivatedAt: v.optional(v.number()),
    isCuratedSeed: v.optional(v.boolean()),
    lastHandleChangedAt: v.optional(v.number()),
    handleChangeCount: v.optional(v.number()),
    createdAt: v.number(),
    lastLoginAt: v.optional(v.number()),
  })
    .index('by_email', ['email'])
    .index('by_handle', ['handle'])
    .index('by_created', ['createdAt'])
    .index('by_stripe_subscription_id', ['stripeSubscriptionId'])
    .index('by_stripe_customer_id', ['stripeCustomerId']),

  // Protected previous studio handles (90-day redirect & anti-squatting reserve)
  handleAliases: defineTable({
    handle: v.string(),
    userId: v.id('users'),
    createdAt: v.number(),
    expiresAt: v.number(),
  })
    .index('by_handle', ['handle'])
    .index('by_user', ['userId', 'createdAt']),

  // Passwordless Email 2FA / OTP verification challenges (hashed at rest, single-use)
  authChallenges: defineTable({
    challengeId: v.string(),
    email: v.string(),
    codeHash: v.string(),
    salt: v.string(),
    attempts: v.number(),
    expiresAt: v.number(),
    consumedAt: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index('by_challenge_id', ['challengeId'])
    .index('by_email', ['email', 'createdAt'])
    .index('by_created', ['createdAt']),

  // Hashed bearer sessions with explicit multi-day expiration & device revocation
  authSessions: defineTable({
    userId: v.id('users'),
    tokenHash: v.string(),
    deviceLabel: v.string(),
    rememberDays: v.number(),
    createdAt: v.number(),
    lastActiveAt: v.number(),
    expiresAt: v.number(),
    revokedAt: v.optional(v.number()),
  })
    .index('by_token_hash', ['tokenHash'])
    .index('by_user', ['userId', 'createdAt']),

  // Personal Open MCP / Long-Lived Agent Access Tokens (hashed at rest)
  agentTokens: defineTable({
    userId: v.id('users'),
    label: v.string(),
    tokenPrefix: v.string(),
    tokenHash: v.string(),
    scopes: v.array(v.string()),
    createdAt: v.number(),
    lastUsedAt: v.optional(v.number()),
    expiresAt: v.optional(v.number()),
    revokedAt: v.optional(v.number()),
  })
    .index('by_token_hash', ['tokenHash'])
    .index('by_user', ['userId', 'createdAt']),

  // High-intent bespoke alteration & fit-check requests sent to indie studios
  studioInquiries: defineTable({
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
    createdAt: v.number(),
  })
    .index('by_studio', ['studioHandle', 'createdAt'])
    .index('by_slug', ['designSlug', 'createdAt']),

  // V2.5 Anonymous Store Fit-Widget Telemetry & Return-Rate Saved ROI Counter
  fitWidgetEvents: defineTable({
    studioHandle: v.string(),
    designSlug: v.string(),
    eventType: v.union(
      v.literal('widget_view'),
      v.literal('fit_check'),
      v.literal('high_risk_intercepted'),
      v.literal('bespoke_converted'),
    ),
    heightCm: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index('by_studio_handle', ['studioHandle', 'createdAt'])
    .index('by_design_slug', ['designSlug', 'createdAt']),

  // V3.0 Niche-Sizing & Subculture Group-Bespoke Micro-Batch Drops (Zero-Inventory 10-25 pc Co-Runs)
  microBatchDrops: defineTable({
    dropSlug: v.string(),
    designSlug: v.string(),
    studioHandle: v.string(),
    titleEn: v.string(),
    titleZh: v.string(),
    storyNoteEn: v.string(),
    storyNoteZh: v.string(),
    targetPledges: v.number(),
    pledgedCount: v.number(),
    unitPriceUsd: v.number(),
    bespokeSoloPriceUsd: v.number(),
    sampleRoomId: v.string(),
    status: v.union(
      v.literal('open'),
      v.literal('funded'),
      v.literal('cutting'),
      v.literal('closed'),
    ),
    closesAt: v.number(),
    createdAt: v.number(),
  })
    .index('by_drop_slug', ['dropSlug'])
    .index('by_design_slug', ['designSlug'])
    .index('by_status_created', ['status', 'createdAt']),

  microBatchPledges: defineTable({
    dropSlug: v.string(),
    designSlug: v.string(),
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
    createdAt: v.number(),
  }).index('by_drop_slug', ['dropSlug', 'createdAt']),

  // Authenticated single-owner Stripe Checkout `client_reference_id` bindings (`ftchk_<32hex>`)
  stripeCheckoutBindings: defineTable({
    referenceId: v.string(),
    userId: v.id('users'),
    env: v.union(v.literal('staging'), v.literal('production')),
    tier: v.union(v.literal('studio_pro'), v.literal('patron')),
    createdAt: v.number(),
    expiresAt: v.number(),
    consumedAt: v.optional(v.number()),
  })
    .index('by_reference_id', ['referenceId'])
    .index('by_user_created', ['userId', 'createdAt'])
    .index('by_created', ['createdAt']),

  // Minimal zero-payload webhook idempotency receipts (stores NO raw foreign business payloads)
  stripeWebhookEvents: defineTable({
    eventId: v.string(),
    eventType: v.string(),
    env: v.union(v.literal('staging'), v.literal('production')),
    stripeCreated: v.number(),
    outcome: v.string(),
    processedAt: v.number(),
  })
    .index('by_event_id', ['eventId'])
    .index('by_processed_at', ['processedAt']),

  // Ethical Weekly Issue Sponsorship review queue (reviewed before any public display)
  issueSponsorships: defineTable({
    env: v.union(v.literal('staging'), v.literal('production')),
    checkoutSessionId: v.string(),
    brandName: v.string(),
    targetUrl: v.string(),
    status: v.union(
      v.literal('pending_review'),
      v.literal('approved'),
      v.literal('rejected'),
    ),
    createdAt: v.number(),
  })
    .index('by_session_id', ['checkoutSessionId'])
    .index('by_status_created', ['status', 'createdAt']),

  // Cached isolated non-default Stripe Billing Portal configuration ID (`bpc_...`) per environment
  billingConfigCache: defineTable({
    env: v.union(v.literal('staging'), v.literal('production')),
    portalConfigurationId: v.string(),
    updatedAt: v.number(),
  }).index('by_env', ['env']),
});
