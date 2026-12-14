import { v } from 'convex/values';
import { internal } from './_generated/api';
import { action } from './_generated/server';
import {
  inspectCustomerCrossBusinessIsolation,
  validatePortalConfigurationForEnv,
  verifyBoundStudioProSubscriptionOnStripe,
} from './billingRules';

const STRIPE_API_BASE = 'https://api.stripe.com/v1';

async function stripeGetJson<T>(
  path: string,
  apiKey: string,
): Promise<{ ok: boolean; status: number; data?: T }> {
  const res = await fetch(`${STRIPE_API_BASE}${path}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
  });
  if (!res.ok) {
    return { ok: false, status: res.status };
  }
  const data = (await res.json()) as T;
  return { ok: true, status: res.status, data };
}

async function stripePostForm<T>(
  path: string,
  apiKey: string,
  params: Record<string, string>,
): Promise<{ ok: boolean; status: number; data?: T; errorMessage?: string }> {
  const body = new URLSearchParams(params);
  const res = await fetch(`${STRIPE_API_BASE}${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  });
  const payload = (await res.json()) as T & { error?: { message?: string } };
  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      errorMessage: payload?.error?.message || `Stripe HTTP ${res.status}`,
    };
  }
  return { ok: true, status: res.status, data: payload };
}

/**
 * Mints a short-lived, authenticated Stripe Customer Portal Session for the logged-in Studio Pro user:
 * 1. Resolves Customer ID & Subscription ID strictly from authenticated Fashion Talk binding (rejects external Customer IDs).
 * 2. Requires `STRIPE_PORTAL_CONFIGURATION_ID` to strictly match the environment's dedicated non-default `bpc_...`
 *    configuration (`bpc_1UmD6ORu3Ze2yenx5dp3nQPM` on Staging, `bpc_1UmD8wRw2Vo72sFjajHUoZoQ` on Production).
 *    Intercepts missing or mismatched IDs BEFORE calling Stripe so Stripe can NEVER fall back to the default portal.
 * 3. Verifies bound Studio Pro subscription ownership, product/price match, and cross-business Customer isolation
 *    (preventing exposure of unrelated subscriptions or invoices on shared Stripe accounts).
 * 4. Passes explicit `{ customer, configuration, return_url }` and NEVER caches, persists, or logs `session.url`.
 */
export const createStudioProPortalSession = action({
  args: {
    sessionToken: v.string(),
    returnPath: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<{
    ok: boolean;
    url?: string;
    error?:
      | 'AUTH_REQUIRED'
      | 'NO_BOUND_SUBSCRIPTION'
      | 'PORTAL_KEY_UNCONFIGURED'
      | 'PORTAL_CONFIG_INVALID_OR_MISSING'
      | 'CROSS_BUSINESS_ISOLATION_REQUIRED'
      | 'STRIPE_PORTAL_ERROR';
    message?: string;
  }> => {
    const billingCtx = await ctx.runQuery(internal.billing.getAuthenticatedBillingContext, {
      sessionToken: args.sessionToken,
    });
    if (!billingCtx) {
      return { ok: false, error: 'AUTH_REQUIRED' };
    }
    if (!billingCtx.stripeCustomerId || !billingCtx.stripeSubscriptionId) {
      return { ok: false, error: 'NO_BOUND_SUBSCRIPTION' };
    }

    // Intercept missing or wrong STRIPE_PORTAL_CONFIGURATION_ID before calling Stripe!
    const portalConfigCheck = validatePortalConfigurationForEnv(
      billingCtx.env,
      process.env.STRIPE_PORTAL_CONFIGURATION_ID,
    );
    if (!portalConfigCheck.valid) {
      return {
        ok: false,
        error: 'PORTAL_CONFIG_INVALID_OR_MISSING',
        message: portalConfigCheck.reason,
      };
    }

    const apiKey = (
      process.env.STRIPE_RESTRICTED_KEY ||
      process.env.STRIPE_BILLING_PORTAL_KEY ||
      ''
    ).trim();
    const expectedKeyPattern =
      billingCtx.env === 'staging' ? /^(rk|sk)_test_/ : /^(rk|sk)_live_/;
    if (!apiKey || apiKey.startsWith('whsec_') || !expectedKeyPattern.test(apiKey)) {
      return {
        ok: false,
        error: 'PORTAL_KEY_UNCONFIGURED',
        message:
          'Set least-privilege STRIPE_RESTRICTED_KEY in Convex env to enable self-serve Billing Portal.',
      };
    }

    // Verify bound Studio Pro subscription ownership + cross-service Customer isolation
    const [subsRes, invRes] = await Promise.all([
      stripeGetJson<{ data?: Array<Record<string, unknown>> }>(
        `/subscriptions?customer=${encodeURIComponent(billingCtx.stripeCustomerId)}&status=all&limit=20`,
        apiKey,
      ),
      stripeGetJson<{ data?: Array<Record<string, unknown>> }>(
        `/invoices?customer=${encodeURIComponent(billingCtx.stripeCustomerId)}&limit=20`,
        apiKey,
      ),
    ]);

    if (!subsRes.ok || !invRes.ok) {
      return {
        ok: false,
        error: 'STRIPE_PORTAL_ERROR',
        message: 'Unable to verify customer subscription ownership and isolation with Stripe API.',
      };
    }

    const subscriptionsList = (subsRes.data?.data ?? []) as Parameters<
      typeof verifyBoundStudioProSubscriptionOnStripe
    >[2];
    const invoicesList = (invRes.data?.data ?? []) as Parameters<
      typeof inspectCustomerCrossBusinessIsolation
    >[3];

    const ownership = verifyBoundStudioProSubscriptionOnStripe(
      billingCtx.env,
      billingCtx.stripeSubscriptionId,
      subscriptionsList,
    );
    if (!ownership.verified) {
      return {
        ok: false,
        error: 'NO_BOUND_SUBSCRIPTION',
        message: ownership.reason,
      };
    }

    const isolation = inspectCustomerCrossBusinessIsolation(
      billingCtx.env,
      billingCtx.stripeSubscriptionId,
      subscriptionsList,
      invoicesList,
    );
    if (!isolation.isolated) {
      return {
        ok: false,
        error: 'CROSS_BUSINESS_ISOLATION_REQUIRED',
        message: isolation.reason,
      };
    }

    // Explicitly submit customer, configuration, and environment return_url; never log or persist session.url
    const sessionRes = await stripePostForm<{ url?: string }>(
      '/billing_portal/sessions',
      apiKey,
      {
        customer: billingCtx.stripeCustomerId,
        configuration: portalConfigCheck.configurationId,
        return_url: portalConfigCheck.returnUrl,
      },
    );

    if (!sessionRes.ok || !sessionRes.data?.url) {
      return {
        ok: false,
        error: 'STRIPE_PORTAL_ERROR',
        message: sessionRes.errorMessage || 'Failed to create Stripe Billing Portal session.',
      };
    }

    return {
      ok: true,
      url: sessionRes.data.url,
    };
  },
});
