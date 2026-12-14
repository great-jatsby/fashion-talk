/**
 * Fashion Talk — Strict Environment-Isolated Stripe Commerce Rules & Multi-Business Webhook Adjudicator
 *
 * Designed for multi-product Stripe accounts with strict cross-service isolation:
 * 1. Strict staging (Sandbox test_... only, ZERO fallback to live) vs production (Live only) isolation.
 * 2. Exact allowlist matching on Payment Link IDs, Product IDs, and Monthly/Yearly Price IDs.
 * 3. Server-issued `ftchk_<32hex>` `client_reference_id` ownership verification (never grants Pro from
 *    self-typed @handle, email, or return URL query parameters alone).
 * 4. Out-of-order timestamp protection, `2026-04-22.dahlia` cancel-at-period-end support, and
 *    zero-payload-storage 2xx ignore for unrelated events from sibling businesses on the same Stripe account.
 */

export type CommerceEnv = 'staging' | 'production';
export type CheckoutBindingTier = 'studio_pro' | 'patron';

export interface EnvCommerceCatalog {
  env: CommerceEnv;
  livemode: boolean;
  accountId: string;
  siteUrl: string;
  portalConfigurationId: string;
  portalReturnUrl: string;
  patron: {
    productId: string;
    priceId: string;
    paymentLinkId: string;
    checkoutUrl: string;
  };
  studioPro: {
    productId: string;
    monthlyPriceId: string;
    yearlyPriceId: string;
    paymentLinkId: string;
    checkoutUrl: string;
  };
  sponsor: {
    productId: string;
    priceId: string;
    paymentLinkId: string;
    checkoutUrl: string;
  };
}

export const STRIPE_COMMERCE_CATALOG: Record<CommerceEnv, EnvCommerceCatalog> = {
  staging: {
    env: 'staging',
    livemode: false,
    accountId: 'acct_1TWbdJRu3Ze2yenx',
    siteUrl: 'https://staging.fashiontalk.app',
    portalConfigurationId: 'bpc_1UmD6ORu3Ze2yenx5dp3nQPM',
    portalReturnUrl: 'https://staging.fashiontalk.app',
    patron: {
      productId: 'prod_VnfAYkU1TLAWz2',
      priceId: 'price_1Um3qVRu3Ze2yenxqdIO571I',
      paymentLinkId: 'plink_1Um3qVRu3Ze2yenxICSMfFMH',
      checkoutUrl: 'https://buy.stripe.com/test_aFaeVf8co9z195EdpCgIo05',
    },
    studioPro: {
      productId: 'prod_Vnf8R3bsI5Welh',
      monthlyPriceId: 'price_1Um3oURu3Ze2yenxbGsZ1niG',
      yearlyPriceId: 'price_1Um3oURu3Ze2yenxhU0YSfzf',
      paymentLinkId: 'plink_1Um3qERu3Ze2yenx0fb3sACv',
      checkoutUrl: 'https://buy.stripe.com/test_7sYfZjakweTl1DcfxKgIo04',
    },
    sponsor: {
      productId: 'prod_Vnf9EXQs3PDjcm',
      priceId: 'price_1Um3otRu3Ze2yenxCVD0tvUv',
      paymentLinkId: 'plink_1Um3pWRu3Ze2yenxlapi0U2P',
      checkoutUrl: 'https://buy.stripe.com/test_cNidRbeAM5iL4Po99mgIo03',
    },
  },
  production: {
    env: 'production',
    livemode: true,
    accountId: 'acct_1TWbd1Rw2Vo72sFj',
    siteUrl: 'https://fashiontalk.app',
    portalConfigurationId: 'bpc_1UmD8wRw2Vo72sFjajHUoZoQ',
    portalReturnUrl: 'https://fashiontalk.app',
    patron: {
      productId: 'prod_Vnf1fGnmtWUQE6',
      priceId: 'price_1Um3hhRw2Vo72sFjNM4IakSt',
      paymentLinkId: 'plink_1Um3hiRw2Vo72sFjBq0LA3f8',
      checkoutUrl: 'https://buy.stripe.com/eVqdRb2St4SZ0oP5SF18c02',
    },
    studioPro: {
      productId: 'prod_Vnexq5sNGS7TUK',
      monthlyPriceId: 'price_1Um3dPRw2Vo72sFjg6Kx8kE2',
      yearlyPriceId: 'price_1Um3dPRw2Vo72sFjsl7iBFLb',
      paymentLinkId: 'plink_1Um3h4Rw2Vo72sFjCYvjnc4R',
      checkoutUrl: 'https://buy.stripe.com/bJe8wR1Opclr9Zpch318c01',
    },
    sponsor: {
      productId: 'prod_VnexW7LZ1JyDvS',
      priceId: 'price_1Um3dsRw2Vo72sFjA6aj6zEn',
      paymentLinkId: 'plink_1Um3gVRw2Vo72sFjONi3mXMb',
      checkoutUrl: 'https://buy.stripe.com/eVqbJ3ct3gBHc7xch318c00',
    },
  },
};

export function resolveCommerceEnv(
  rawEnv?: string | null,
  rawSiteUrl?: string | null,
): CommerceEnv {
  const clean = (rawEnv || '').trim().toLowerCase();
  if (clean === 'production' || clean === 'prod') return 'production';
  if (clean === 'staging' || clean === 'development' || clean === 'dev') return 'staging';
  if ((rawSiteUrl || '').toLowerCase().includes('staging.')) return 'staging';
  return 'production';
}

/**
 * Enforces zero cross-environment link leakage:
 * - Staging / Development ONLY permits `https://buy.stripe.com/test_...` (NEVER falls back to live links).
 * - Production ONLY permits live `https://buy.stripe.com/<non-test>` links (NEVER permits `/test_`).
 */
export function sanitizeStripePaymentLinkForEnv(
  rawUrl: string | undefined | null,
  appEnv: 'development' | 'staging' | 'production',
): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'buy.stripe.com') {
      return '';
    }
    const isTestLink = parsed.pathname.startsWith('/test_');
    if (appEnv === 'production') {
      return isTestLink ? '' : parsed.toString();
    }
    return isTestLink ? parsed.toString() : '';
  } catch {
    return '';
  }
}

export function buildBoundStripeCheckoutUrl(
  baseUrl: string,
  opts: { referenceId?: string | null; email?: string | null },
): string {
  if (!baseUrl) return '';
  try {
    const parsed = new URL(baseUrl);
    if (parsed.hostname !== 'buy.stripe.com') return baseUrl;
    const ref = (opts.referenceId || '').trim();
    if (ref) {
      parsed.searchParams.set('client_reference_id', ref);
    }
    const email = (opts.email || '').trim();
    if (email) {
      parsed.searchParams.set('prefilled_email', email);
    }
    return parsed.toString();
  } catch {
    return baseUrl;
  }
}

export interface StripeCustomFieldPayload {
  key?: string;
  label?: { custom?: string | null };
  text?: { value?: string | null };
}

export interface StripeSubscriptionItemPayload {
  current_period_end?: number | null;
  price?: {
    id?: string;
    product?: string | { id?: string };
  } | null;
}

export interface StripeWebhookEventPayload {
  id?: string;
  type?: string;
  livemode?: boolean;
  created?: number;
  data?: {
    object?: {
      id?: string;
      object?: string;
      mode?: string;
      status?: string;
      payment_status?: string;
      payment_link?: string | { id?: string } | null;
      client_reference_id?: string | null;
      customer?: string | { id?: string } | null;
      subscription?: string | { id?: string } | null;
      cancel_at_period_end?: boolean;
      cancel_at?: number | null;
      current_period_end?: number | null;
      custom_fields?: StripeCustomFieldPayload[];
      items?: {
        data?: StripeSubscriptionItemPayload[];
      };
    };
  };
}

export interface VerifiedCheckoutBindingLookup {
  referenceId: string;
  userId: string;
  env: CommerceEnv;
  tier: CheckoutBindingTier;
  expired: boolean;
}

export interface BoundSubscriptionOwnerLookup {
  userId: string;
  stripeCustomerId?: string;
  stripeSubscriptionId: string;
  stripeSubscriptionStatus?: string;
  stripeLastEventCreated?: number;
}

export type StripeWebhookDecision =
  | { kind: 'reject_invalid_event'; reason: string }
  | { kind: 'reject_env_mismatch'; reason: string }
  | { kind: 'duplicate' }
  | { kind: 'ignore_unrelated'; reason: string }
  | {
      kind: 'grant_studio_pro';
      eventId: string;
      eventCreated: number;
      userId: string;
      referenceId: string;
      customerId: string;
      subscriptionId: string;
    }
  | {
      kind: 'record_patron';
      eventId: string;
      eventCreated: number;
      userId?: string;
      referenceId?: string;
    }
  | {
      kind: 'record_sponsor_pending';
      eventId: string;
      eventCreated: number;
      checkoutSessionId: string;
      brandName: string;
      targetUrl: string;
    }
  | {
      kind: 'update_studio_pro_subscription';
      eventId: string;
      eventCreated: number;
      userId: string;
      subscriptionId: string;
      nextPlan: 'pro' | 'free';
      status: string;
      priceId: string;
      billingInterval: 'month' | 'year';
      cancelAtPeriodEnd: boolean;
      currentPeriodEndMs?: number;
    };

function extractStripeId(val?: string | { id?: string } | null): string {
  if (!val) return '';
  if (typeof val === 'string') return val.trim();
  return (val.id || '').trim();
}

function sanitizeSponsorTargetUrl(raw: string): string {
  const trimmed = raw.trim().slice(0, 200);
  if (!trimmed) return '';
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) return '';
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProto);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.toString().slice(0, 200);
  } catch {
    return '';
  }
}

export function evaluateStripeWebhookDecision(
  env: CommerceEnv,
  event: StripeWebhookEventPayload,
  lookup: {
    alreadyProcessed: boolean;
    checkoutBinding: VerifiedCheckoutBindingLookup | null;
    boundSubscriptionOwner: BoundSubscriptionOwnerLookup | null;
  },
): StripeWebhookDecision {
  const catalog = STRIPE_COMMERCE_CATALOG[env];
  const eventId = (event.id || '').trim();
  const eventType = (event.type || '').trim();
  const eventCreated = typeof event.created === 'number' && Number.isFinite(event.created)
    ? event.created
    : Math.floor(Date.now() / 1000);

  if (!eventId || !eventType) {
    return { kind: 'reject_invalid_event', reason: 'Missing event.id or event.type' };
  }

  if (typeof event.livemode !== 'boolean' || event.livemode !== catalog.livemode) {
    return {
      kind: 'reject_env_mismatch',
      reason: `Expected livemode=${String(catalog.livemode)} for ${env}, received ${String(event.livemode)}`,
    };
  }

  if (lookup.alreadyProcessed) {
    return { kind: 'duplicate' };
  }

  const obj = event.data?.object;
  if (!obj) {
    return { kind: 'ignore_unrelated', reason: 'missing_event_object' };
  }

  // 1. Checkout Session Completed
  if (eventType === 'checkout.session.completed') {
    const paymentLinkId = extractStripeId(obj.payment_link);
    const paymentStatus = (obj.payment_status || '').toLowerCase();
    const isPaid = paymentStatus === 'paid' || paymentStatus === 'no_payment_required';

    // Tier B: Studio Pro Recurring Subscription
    if (paymentLinkId === catalog.studioPro.paymentLinkId) {
      if (obj.mode !== 'subscription') {
        return { kind: 'ignore_unrelated', reason: 'studio_pro_wrong_checkout_mode' };
      }
      if (!isPaid) {
        return { kind: 'ignore_unrelated', reason: 'studio_pro_payment_not_settled' };
      }

      const refId = (obj.client_reference_id || '').trim();
      const binding = lookup.checkoutBinding;
      if (
        !refId.startsWith('ftchk_') ||
        !binding ||
        binding.referenceId !== refId ||
        binding.expired ||
        binding.env !== env ||
        binding.tier !== 'studio_pro'
      ) {
        // Never grant Studio Pro from self-typed custom fields, email, or return URLs alone!
        return { kind: 'ignore_unrelated', reason: 'unbound_or_expired_checkout_reference' };
      }

      const customerId = extractStripeId(obj.customer);
      const subscriptionId = extractStripeId(obj.subscription);
      if (!customerId || !subscriptionId) {
        return { kind: 'ignore_unrelated', reason: 'missing_customer_or_subscription_id' };
      }

      return {
        kind: 'grant_studio_pro',
        eventId,
        eventCreated,
        userId: binding.userId,
        referenceId: binding.referenceId,
        customerId,
        subscriptionId,
      };
    }

    // Tier A: Community Patron (One-Time Donation — NEVER grants Studio Pro!)
    if (paymentLinkId === catalog.patron.paymentLinkId) {
      if (obj.mode !== 'payment' || !isPaid) {
        return { kind: 'ignore_unrelated', reason: 'patron_unsettled_or_invalid_mode' };
      }
      const refId = (obj.client_reference_id || '').trim();
      const binding = lookup.checkoutBinding;
      const verifiedPatronUserId =
        refId.startsWith('ftchk_') &&
        binding &&
        binding.referenceId === refId &&
        !binding.expired &&
        binding.env === env &&
        binding.tier === 'patron'
          ? binding.userId
          : undefined;

      return {
        kind: 'record_patron',
        eventId,
        eventCreated,
        userId: verifiedPatronUserId,
        referenceId: verifiedPatronUserId ? refId : undefined,
      };
    }

    // Tier C: Weekly Issue Sponsor ($199 One-Time — NEVER grants Studio Pro; held in pending_review!)
    if (paymentLinkId === catalog.sponsor.paymentLinkId) {
      if (obj.mode !== 'payment' || !isPaid) {
        return { kind: 'ignore_unrelated', reason: 'sponsor_unsettled_or_invalid_mode' };
      }
      let brandName = '';
      let rawUrl = '';
      for (const cf of obj.custom_fields ?? []) {
        const label = `${cf.key || ''} ${cf.label?.custom || ''}`.toLowerCase();
        const value = (cf.text?.value || '').trim();
        if (!value) continue;
        if (label.includes('url') || label.includes('website')) {
          rawUrl = value;
        } else if (label.includes('brand') || label.includes('mill') || label.includes('name')) {
          brandName = value.slice(0, 100);
        }
      }
      return {
        kind: 'record_sponsor_pending',
        eventId,
        eventCreated,
        checkoutSessionId: (obj.id || eventId).slice(0, 90),
        brandName: brandName || 'Pending Sponsor Review',
        targetUrl: sanitizeSponsorTargetUrl(rawUrl),
      };
    }

    // Any other payment_link on the Stripe account belongs to an external service -> 2xx ignore, store nothing
    return { kind: 'ignore_unrelated', reason: 'foreign_payment_link' };
  }

  // 2. Subscription Lifecycle (Plan Switch Monthly <-> Annual, Cancel-at-Period-End, Deletion)
  if (
    eventType === 'customer.subscription.updated' ||
    eventType === 'customer.subscription.deleted'
  ) {
    const subscriptionId = (obj.id || '').trim();
    const owner = lookup.boundSubscriptionOwner;

    if (!subscriptionId || !owner || owner.stripeSubscriptionId !== subscriptionId) {
      return { kind: 'ignore_unrelated', reason: 'unbound_subscription' };
    }

    const customerId = extractStripeId(obj.customer);
    if (customerId && owner.stripeCustomerId && customerId !== owner.stripeCustomerId) {
      return { kind: 'ignore_unrelated', reason: 'subscription_customer_mismatch' };
    }

    const items = obj.items?.data ?? [];
    if (items.length === 0) {
      return { kind: 'ignore_unrelated', reason: 'subscription_missing_items' };
    }

    const allowedPrices = new Set([
      catalog.studioPro.monthlyPriceId,
      catalog.studioPro.yearlyPriceId,
    ]);
    for (const item of items) {
      const priceId = (item.price?.id || '').trim();
      const prodId = extractStripeId(item.price?.product);
      if (!allowedPrices.has(priceId)) {
        return { kind: 'ignore_unrelated', reason: 'non_studio_pro_price' };
      }
      if (prodId && prodId !== catalog.studioPro.productId) {
        return { kind: 'ignore_unrelated', reason: 'non_studio_pro_product' };
      }
    }

    // Out-of-order protection
    const priorCreated = owner.stripeLastEventCreated ?? 0;
    if (eventCreated < priorCreated) {
      return { kind: 'ignore_unrelated', reason: 'stale_out_of_order_event' };
    }
    if (
      eventCreated === priorCreated &&
      owner.stripeSubscriptionStatus === 'canceled' &&
      eventType === 'customer.subscription.updated'
    ) {
      return { kind: 'ignore_unrelated', reason: 'stale_post_cancel_update' };
    }

    const primaryPriceId = (items[0].price?.id || catalog.studioPro.monthlyPriceId).trim();
    const billingInterval: 'month' | 'year' =
      primaryPriceId === catalog.studioPro.yearlyPriceId ? 'year' : 'month';

    // Compatible with Stripe API 2026-04-22.dahlia (`items.data[0].current_period_end` & `cancel_at`)
    const periodEndSec =
      obj.current_period_end ?? items[0].current_period_end ?? obj.cancel_at ?? undefined;
    const currentPeriodEndMs =
      typeof periodEndSec === 'number' && Number.isFinite(periodEndSec)
        ? periodEndSec * 1000
        : undefined;

    if (eventType === 'customer.subscription.deleted') {
      return {
        kind: 'update_studio_pro_subscription',
        eventId,
        eventCreated,
        userId: owner.userId,
        subscriptionId,
        nextPlan: 'free',
        status: 'canceled',
        priceId: primaryPriceId,
        billingInterval,
        cancelAtPeriodEnd: false,
        currentPeriodEndMs,
      };
    }

    const rawStatus = (obj.status || 'active').toLowerCase();
    const cancelAtPeriodEnd = Boolean(
      obj.cancel_at_period_end ||
        (typeof obj.cancel_at === 'number' && obj.cancel_at > eventCreated),
    );
    const shouldRevokeNow =
      rawStatus === 'canceled' ||
      rawStatus === 'unpaid' ||
      rawStatus === 'incomplete_expired' ||
      rawStatus === 'paused';

    return {
      kind: 'update_studio_pro_subscription',
      eventId,
      eventCreated,
      userId: owner.userId,
      subscriptionId,
      nextPlan: shouldRevokeNow ? 'free' : 'pro',
      status: rawStatus,
      priceId: primaryPriceId,
      billingInterval,
      cancelAtPeriodEnd: shouldRevokeNow ? false : cancelAtPeriodEnd,
      currentPeriodEndMs,
    };
  }

  return { kind: 'ignore_unrelated', reason: 'unhandled_event_type' };
}

/**
 * Verifies that a Stripe Customer on a shared Stripe account holds ONLY Fashion Talk
 * subscriptions and invoices before minting a Customer Billing Portal session, preventing any
 * cross-business subscription or invoice exposure.
 */
export function inspectCustomerCrossBusinessIsolation(
  env: CommerceEnv,
  boundSubscriptionId: string,
  subscriptions: Array<{
    id?: string;
    items?: { data?: Array<{ price?: { id?: string; product?: string | { id?: string } } }> };
  }>,
  invoices: Array<{
    subscription?: string | { id?: string } | null;
    parent?: { subscription_details?: { subscription?: string | { id?: string } | null } } | null;
    lines?: {
      data?: Array<{
        price?: { id?: string; product?: string | { id?: string } } | null;
        pricing?: { price_details?: { price?: string; product?: string } } | null;
      }>;
    };
  }>,
): { isolated: boolean; reason?: string } {
  const catalog = STRIPE_COMMERCE_CATALOG[env];
  const allowedProducts = new Set([
    catalog.studioPro.productId,
    catalog.patron.productId,
    catalog.sponsor.productId,
  ]);
  const allowedPrices = new Set([
    catalog.studioPro.monthlyPriceId,
    catalog.studioPro.yearlyPriceId,
    catalog.patron.priceId,
    catalog.sponsor.priceId,
  ]);

  for (const sub of subscriptions) {
    if (sub.id && sub.id !== boundSubscriptionId) {
      const items = sub.items?.data ?? [];
      const allFashionTalk =
        items.length > 0 &&
        items.every((it) => {
          const pId = (it.price?.id || '').trim();
          const prodId = extractStripeId(it.price?.product);
          return allowedPrices.has(pId) || (prodId !== '' && allowedProducts.has(prodId));
        });
      if (!allFashionTalk) {
        return {
          isolated: false,
          reason: 'Customer carries a subscription from another business on this Stripe account.',
        };
      }
    }
  }

  for (const inv of invoices) {
    const invSubId =
      extractStripeId(inv.subscription) ||
      extractStripeId(inv.parent?.subscription_details?.subscription);
    if (invSubId === boundSubscriptionId) continue;

    const lines = inv.lines?.data ?? [];
    if (lines.length === 0 && invSubId && invSubId !== boundSubscriptionId) {
      return {
        isolated: false,
        reason: 'Customer carries an invoice linked to a non-Fashion-Talk subscription.',
      };
    }
    for (const ln of lines) {
      const pId = (ln.price?.id || ln.pricing?.price_details?.price || '').trim();
      const prodId =
        extractStripeId(ln.price?.product) || (ln.pricing?.price_details?.product || '').trim();
      if (pId && !allowedPrices.has(pId) && (!prodId || !allowedProducts.has(prodId))) {
        return {
          isolated: false,
          reason: 'Customer carries invoice line items from another business on this Stripe account.',
        };
      }
    }
  }

  return { isolated: true };
}

/**
 * Validates `STRIPE_PORTAL_CONFIGURATION_ID` strictly against the environment's dedicated
 * non-default Studio Pro portal configuration (`bpc_...`), intercepting missing or wrong IDs
 * BEFORE calling Stripe so Stripe can NEVER fall back to the shared account default portal.
 */
export function validatePortalConfigurationForEnv(
  env: CommerceEnv,
  rawConfigId?: string | null,
): { valid: true; configurationId: string; returnUrl: string } | { valid: false; reason: string } {
  const catalog = STRIPE_COMMERCE_CATALOG[env];
  const clean = (rawConfigId || '').trim();
  if (!clean) {
    return {
      valid: false,
      reason: 'Missing STRIPE_PORTAL_CONFIGURATION_ID; refusing fallback to Stripe default portal.',
    };
  }
  if (clean !== catalog.portalConfigurationId) {
    return {
      valid: false,
      reason: `STRIPE_PORTAL_CONFIGURATION_ID mismatch for ${env}; refusing non-matching portal configuration.`,
    };
  }
  return {
    valid: true,
    configurationId: catalog.portalConfigurationId,
    returnUrl: catalog.portalReturnUrl,
  };
}

/**
 * Verifies that the user's bound `stripeSubscriptionId` actually exists under `stripeCustomerId`
 * in the live/sandbox Stripe response and carries this environment's exact Studio Pro product & price.
 */
export function verifyBoundStudioProSubscriptionOnStripe(
  env: CommerceEnv,
  boundSubscriptionId: string,
  subscriptions: Array<{
    id?: string;
    livemode?: boolean;
    items?: { data?: Array<{ price?: { id?: string; product?: string | { id?: string } } }> };
  }>,
): { verified: boolean; reason?: string } {
  const catalog = STRIPE_COMMERCE_CATALOG[env];
  const allowedPrices = new Set([
    catalog.studioPro.monthlyPriceId,
    catalog.studioPro.yearlyPriceId,
  ]);
  const match = subscriptions.find((s) => (s.id || '').trim() === boundSubscriptionId);
  if (!match) {
    return {
      verified: false,
      reason: 'Bound Studio Pro subscription was not found under this Stripe Customer.',
    };
  }
  if (typeof match.livemode === 'boolean' && match.livemode !== catalog.livemode) {
    return {
      verified: false,
      reason: 'Bound subscription livemode does not match current environment.',
    };
  }
  const items = match.items?.data ?? [];
  if (items.length === 0) {
    return { verified: false, reason: 'Bound subscription has no price items.' };
  }
  for (const item of items) {
    const priceId = (item.price?.id || '').trim();
    const prodId = extractStripeId(item.price?.product);
    if (!allowedPrices.has(priceId) || (prodId && prodId !== catalog.studioPro.productId)) {
      return {
        verified: false,
        reason: 'Bound subscription contains non-Studio-Pro product or price.',
      };
    }
  }
  return { verified: true };
}
