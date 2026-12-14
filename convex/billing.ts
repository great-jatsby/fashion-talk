import { v } from 'convex/values';
import {
  internalMutation,
  internalQuery,
  mutation,
  MutationCtx,
  query,
  QueryCtx,
} from './_generated/server';
import { randomHex, sha256Hex } from './authCrypto';
import {
  buildBoundStripeCheckoutUrl,
  CommerceEnv,
  evaluateStripeWebhookDecision,
  resolveCommerceEnv,
  STRIPE_COMMERCE_CATALOG,
  StripeWebhookEventPayload,
  validatePortalConfigurationForEnv,
} from './billingRules';

const BINDING_TTL_MS = 24 * 60 * 60 * 1000; // 24h validity for checkout reference token
const MAX_BINDINGS_PER_USER_PER_HOUR = 15;

export function getServerCommerceEnv(): CommerceEnv {
  return resolveCommerceEnv(process.env.FASHION_TALK_ENV, process.env.SITE_URL);
}

function isWebhookSecretConfigured(): boolean {
  const secret = (process.env.STRIPE_WEBHOOK_SECRET || '').trim();
  return secret.startsWith('whsec_') && secret.length > 16;
}

function isPortalKeyConfiguredForEnv(env: CommerceEnv): boolean {
  const key = (
    process.env.STRIPE_RESTRICTED_KEY ||
    process.env.STRIPE_BILLING_PORTAL_KEY ||
    ''
  ).trim();
  if (!key || key.startsWith('whsec_')) return false;
  const keyValid = env === 'staging' ? /^(rk|sk)_test_/.test(key) : /^(rk|sk)_live_/.test(key);
  if (!keyValid) return false;
  return validatePortalConfigurationForEnv(env, process.env.STRIPE_PORTAL_CONFIGURATION_ID).valid;
}

async function resolveAuthenticatedUser(ctx: QueryCtx | MutationCtx, rawToken: string) {
  const clean = rawToken.trim();
  if (!clean.startsWith('ft_sess_')) return null;
  const tokenHash = await sha256Hex(clean);
  const session = await ctx.db
    .query('authSessions')
    .withIndex('by_token_hash', (q) => q.eq('tokenHash', tokenHash))
    .first();
  if (!session || session.revokedAt || session.expiresAt <= Date.now()) {
    return null;
  }
  const user = await ctx.db.get(session.userId);
  return user ?? null;
}

/**
 * Public zero-secret readiness query:
 * Enforces "先接通回调，再开放正式收款入口" — the frontend reads `webhookConfigured` in real time so
 * live checkout activates the instant `STRIPE_WEBHOOK_SECRET` is injected into Convex env.
 */
export const getCommerceStatus = query({
  args: {},
  handler: async () => {
    const env = getServerCommerceEnv();
    const catalog = STRIPE_COMMERCE_CATALOG[env];
    return {
      env,
      livemode: catalog.livemode,
      webhookConfigured: isWebhookSecretConfigured(),
      portalConfigured: isPortalKeyConfiguredForEnv(env),
      studioProMonthlyUsd: 5,
      studioProYearlyUsd: 49,
      annualSavingsUsd: 11,
      issueSponsorUsd: 199,
    };
  },
});

/**
 * Mints a cryptographically random, single-owner `client_reference_id` (`ftchk_<32hex>`)
 * tied to the authenticated user's Convex ID before opening Stripe Checkout.
 * Prevents handle/email spoofing on public Payment Links.
 */
export const createCheckoutBinding = mutation({
  args: {
    sessionToken: v.string(),
    tier: v.union(v.literal('studio_pro'), v.literal('patron')),
  },
  handler: async (ctx, args) => {
    const env = getServerCommerceEnv();
    const webhookReady = isWebhookSecretConfigured();

    // Enforce "先接通回调，再开放正式收款入口" before taking Studio Pro subscriptions or live payments
    if (!webhookReady && (args.tier === 'studio_pro' || env === 'production')) {
      return {
        ok: false as const,
        error: 'WEBHOOK_NOT_READY' as const,
      };
    }

    const user = await resolveAuthenticatedUser(ctx, args.sessionToken);
    if (!user) {
      return {
        ok: false as const,
        error: 'AUTH_REQUIRED' as const,
      };
    }

    if (args.tier === 'studio_pro' && user.plan === 'pro' && !user.stripeCancelAtPeriodEnd) {
      return {
        ok: false as const,
        error: 'ALREADY_STUDIO_PRO' as const,
      };
    }

    const now = Date.now();
    const oneHourAgo = now - 60 * 60 * 1000;
    const recent = await ctx.db
      .query('stripeCheckoutBindings')
      .withIndex('by_user_created', (q) => q.eq('userId', user._id))
      .order('desc')
      .take(MAX_BINDINGS_PER_USER_PER_HOUR + 1);
    const recentHourCount = recent.filter((r) => r.createdAt >= oneHourAgo).length;
    if (recentHourCount >= MAX_BINDINGS_PER_USER_PER_HOUR) {
      return {
        ok: false as const,
        error: 'RATE_LIMITED' as const,
      };
    }

    const referenceId = `ftchk_${randomHex(16)}`;
    await ctx.db.insert('stripeCheckoutBindings', {
      referenceId,
      userId: user._id,
      env,
      tier: args.tier,
      createdAt: now,
      expiresAt: now + BINDING_TTL_MS,
    });

    const catalog = STRIPE_COMMERCE_CATALOG[env];
    const baseUrl =
      args.tier === 'studio_pro'
        ? catalog.studioPro.checkoutUrl
        : catalog.patron.checkoutUrl;

    const checkoutUrl = buildBoundStripeCheckoutUrl(baseUrl, {
      referenceId,
      email: user.email ?? null,
    });

    return {
      ok: true as const,
      env,
      referenceId,
      checkoutUrl,
    };
  },
});

export const getAuthenticatedBillingContext = internalQuery({
  args: { sessionToken: v.string() },
  handler: async (ctx, args) => {
    const user = await resolveAuthenticatedUser(ctx, args.sessionToken);
    if (!user) return null;
    const env = getServerCommerceEnv();
    const catalog = STRIPE_COMMERCE_CATALOG[env];

    return {
      env,
      siteUrl: catalog.siteUrl,
      userId: String(user._id),
      handle: user.handle,
      plan: user.plan,
      stripeCustomerId: user.stripeCustomerId ?? null,
      stripeSubscriptionId: user.stripeSubscriptionId ?? null,
    };
  },
});

/**
 * Processes an HMAC-verified Stripe webhook payload with strict multi-business account isolation,
 * event.id idempotency, authenticated `ftchk_` checkout binding verification, out-of-order protection,
 * and zero raw payload persistence.
 */
export const processVerifiedStripeWebhook = internalMutation({
  args: { rawEventJson: v.string() },
  handler: async (ctx, args) => {
    let event: StripeWebhookEventPayload;
    try {
      event = JSON.parse(args.rawEventJson) as StripeWebhookEventPayload;
    } catch {
      return {
        httpStatus: 400,
        body: { ok: false, error: 'Invalid JSON payload' },
      };
    }

    const env = getServerCommerceEnv();
    const now = Date.now();
    const eventId = (event.id || '').trim();
    const eventType = (event.type || '').trim();

    const existingReceipt = eventId
      ? await ctx.db
          .query('stripeWebhookEvents')
          .withIndex('by_event_id', (q) => q.eq('eventId', eventId))
          .first()
      : null;

    const obj = event.data?.object;
    const rawRef = (obj?.client_reference_id || '').trim();
    const bindingDoc =
      rawRef.startsWith('ftchk_')
        ? await ctx.db
            .query('stripeCheckoutBindings')
            .withIndex('by_reference_id', (q) => q.eq('referenceId', rawRef))
            .first()
        : null;

    const subLookupId =
      (eventType === 'customer.subscription.updated' ||
        eventType === 'customer.subscription.deleted') &&
      obj?.id
        ? obj.id.trim()
        : '';
    const subOwnerDoc = subLookupId
      ? await ctx.db
          .query('users')
          .withIndex('by_stripe_subscription_id', (q) =>
            q.eq('stripeSubscriptionId', subLookupId),
          )
          .first()
      : null;

    const decision = evaluateStripeWebhookDecision(env, event, {
      alreadyProcessed: Boolean(existingReceipt),
      checkoutBinding: bindingDoc
        ? {
            referenceId: bindingDoc.referenceId,
            userId: String(bindingDoc._id ? bindingDoc.userId : ''),
            env: bindingDoc.env,
            tier: bindingDoc.tier,
            expired: bindingDoc.expiresAt <= now,
          }
        : null,
      boundSubscriptionOwner:
        subOwnerDoc && subOwnerDoc.stripeSubscriptionId
          ? {
              userId: String(subOwnerDoc._id),
              stripeCustomerId: subOwnerDoc.stripeCustomerId,
              stripeSubscriptionId: subOwnerDoc.stripeSubscriptionId,
              stripeSubscriptionStatus: subOwnerDoc.stripeSubscriptionStatus,
              stripeLastEventCreated: subOwnerDoc.stripeLastEventCreated,
            }
          : null,
    });

    if (decision.kind === 'reject_invalid_event' || decision.kind === 'reject_env_mismatch') {
      return {
        httpStatus: 400,
        body: { ok: false, error: decision.reason },
      };
    }

    if (decision.kind === 'duplicate') {
      return {
        httpStatus: 200,
        body: { ok: true, duplicate: true },
      };
    }

    if (decision.kind === 'ignore_unrelated') {
      // Write ZERO rows and store ZERO payload for foreign/unbound events on shared Stripe account
      return {
        httpStatus: 200,
        body: { ok: true, ignored: true, reason: decision.reason },
      };
    }

    if (decision.kind === 'grant_studio_pro') {
      const normalizedUserId = ctx.db.normalizeId('users', decision.userId);
      const user = normalizedUserId ? await ctx.db.get(normalizedUserId) : null;
      if (!user) {
        return {
          httpStatus: 200,
          body: { ok: true, ignored: true, reason: 'binding_user_deleted' },
        };
      }

      // Guard against older checkout webhook clobbering newer subscription state
      const shouldApply =
        !user.stripeLastEventCreated || decision.eventCreated >= user.stripeLastEventCreated;
      if (shouldApply) {
        await ctx.db.patch(user._id, {
          plan: 'pro',
          stripeCustomerId: decision.customerId,
          stripeSubscriptionId: decision.subscriptionId,
          stripeSubscriptionStatus: 'active',
          stripeCancelAtPeriodEnd: false,
          stripeLastEventCreated: decision.eventCreated,
          proActivatedAt: user.proActivatedAt ?? now,
        });
      }

      if (bindingDoc && !bindingDoc.consumedAt) {
        await ctx.db.patch(bindingDoc._id, { consumedAt: now });
      }

      await ctx.db.insert('stripeWebhookEvents', {
        eventId: decision.eventId,
        eventType,
        env,
        stripeCreated: decision.eventCreated,
        outcome: 'studio_pro_granted',
        processedAt: now,
      });

      return {
        httpStatus: 200,
        body: { ok: true, outcome: 'studio_pro_granted', handle: user.handle },
      };
    }

    if (decision.kind === 'record_patron') {
      if (decision.userId) {
        const normalizedUserId = ctx.db.normalizeId('users', decision.userId);
        const user = normalizedUserId ? await ctx.db.get(normalizedUserId) : null;
        if (user) {
          await ctx.db.patch(user._id, { isFoundingPatron: true });
        }
        if (bindingDoc && !bindingDoc.consumedAt) {
          await ctx.db.patch(bindingDoc._id, { consumedAt: now });
        }
      }

      await ctx.db.insert('stripeWebhookEvents', {
        eventId: decision.eventId,
        eventType,
        env,
        stripeCreated: decision.eventCreated,
        outcome: 'patron_recorded',
        processedAt: now,
      });

      return {
        httpStatus: 200,
        body: { ok: true, outcome: 'patron_recorded', proGranted: false },
      };
    }

    if (decision.kind === 'record_sponsor_pending') {
      const existingSponsor = await ctx.db
        .query('issueSponsorships')
        .withIndex('by_session_id', (q) =>
          q.eq('checkoutSessionId', decision.checkoutSessionId),
        )
        .first();
      if (!existingSponsor) {
        await ctx.db.insert('issueSponsorships', {
          env,
          checkoutSessionId: decision.checkoutSessionId,
          brandName: decision.brandName,
          targetUrl: decision.targetUrl,
          status: 'pending_review',
          createdAt: now,
        });
      }

      await ctx.db.insert('stripeWebhookEvents', {
        eventId: decision.eventId,
        eventType,
        env,
        stripeCreated: decision.eventCreated,
        outcome: 'sponsor_pending_review',
        processedAt: now,
      });

      return {
        httpStatus: 200,
        body: { ok: true, outcome: 'sponsor_pending_review', proGranted: false },
      };
    }

    // update_studio_pro_subscription
    const normalizedUserId = ctx.db.normalizeId('users', decision.userId);
    const user = normalizedUserId ? await ctx.db.get(normalizedUserId) : null;
    if (!user) {
      return {
        httpStatus: 200,
        body: { ok: true, ignored: true, reason: 'subscription_user_deleted' },
      };
    }

    await ctx.db.patch(user._id, {
      plan: decision.nextPlan,
      stripeSubscriptionStatus: decision.status,
      stripePriceId: decision.priceId,
      stripeBillingInterval: decision.billingInterval,
      stripeCancelAtPeriodEnd: decision.cancelAtPeriodEnd,
      stripeCurrentPeriodEnd: decision.currentPeriodEndMs,
      stripeLastEventCreated: decision.eventCreated,
    });

    await ctx.db.insert('stripeWebhookEvents', {
      eventId: decision.eventId,
      eventType,
      env,
      stripeCreated: decision.eventCreated,
      outcome: `subscription_${decision.nextPlan}`,
      processedAt: now,
    });

    return {
      httpStatus: 200,
      body: {
        ok: true,
        outcome: 'subscription_synced',
        plan: decision.nextPlan,
        billingInterval: decision.billingInterval,
        cancelAtPeriodEnd: decision.cancelAtPeriodEnd,
      },
    };
  },
});
