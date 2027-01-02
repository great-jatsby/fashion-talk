import { sanitizeStripePaymentLinkForEnv } from '../../convex/billingRules';
import { ENV_CONFIG } from './creator';

/**
 * Isolated Stripe Payment Link Catalog (`SUPPORT_CONFIG`)
 * Kept out of `src/config/creator.ts` so `convex/billingRules.ts` (23 KB server webhook/portal rules)
 * is ONLY loaded on-demand with `SupportProjectModal`, never in the critical first-paint `index.js` bundle.
 */
export const SUPPORT_CONFIG = {
  // Environment-isolated Stripe Payment Links (`test_...` ONLY on staging; Live ONLY on production; zero cross-fallback)
  patronDonationUrl: sanitizeStripePaymentLinkForEnv(
    import.meta.env.VITE_PATRON_DONATION_URL,
    ENV_CONFIG.appEnv,
  ),
  studioProCheckoutUrl: sanitizeStripePaymentLinkForEnv(
    import.meta.env.VITE_STUDIO_PRO_CHECKOUT_URL,
    ENV_CONFIG.appEnv,
  ),
  sponsorInquiryUrl: sanitizeStripePaymentLinkForEnv(
    import.meta.env.VITE_ISSUE_SPONSOR_URL,
    ENV_CONFIG.appEnv,
  ),
  // Intentionally disabled when empty: short-lived authenticated Billing Portal sessions are minted by Convex!
  stripeBillingPortalUrl: '',
  githubRepoUrl: 'https://github.com/great-jatsby/fashion-talk',
};
