import { sanitizeStripePaymentLinkForEnv } from '../../convex/billingRules';

/**
 * Environment & Public-Good Creator Configuration
 * Strictly separates staging (staging.fashiontalk.app) and production (fashiontalk.app).
 */
export type AppEnvironment = 'development' | 'staging' | 'production';

const rawEnv = (import.meta.env.VITE_APP_ENV || '').toLowerCase();

export const ENV_CONFIG = {
  appEnv: (
    rawEnv === 'staging'
      ? 'staging'
      : rawEnv === 'production'
        ? 'production'
        : import.meta.env.MODE === 'staging'
          ? 'staging'
          : import.meta.env.PROD
            ? 'production'
            : 'development'
  ) as AppEnvironment,
  siteUrl: (import.meta.env.VITE_SITE_URL || 'https://fashiontalk.app').replace(/\/+$/, ''),
  convexUrl: (import.meta.env.VITE_CONVEX_URL || '').trim(),
  convexSiteUrl: (import.meta.env.VITE_CONVEX_SITE_URL || '').trim(),
};

export const IS_STAGING = ENV_CONFIG.appEnv === 'staging';

export interface CreatorLink {
  id: 'tiktok' | 'x' | 'facebook' | 'instagram' | 'github';
  label: string;
  labelEn: string;
  labelEs: string;
  handle: string;
  url: string;
  accent?: boolean;
}

export const CREATOR_CONFIG = {
  projectName: 'FASHION TALK',
  projectNameZh: 'Fashion Talk',
  taglineZh: '零算力成本身形试穿物理 · 独立工作室名片与开源时尚网络',
  taglineEn: 'Fit Physics, Studio Calling Cards & Bring-Your-Own AI for Indie Fashion',
  siteUrl: ENV_CONFIG.siteUrl.replace(/^https?:\/\//, ''),
  canonicalOrigin: ENV_CONFIG.siteUrl,
  currentIssue: 'ISSUE 01 · FIT PHYSICS & VOICE ATELIER',
  weeklyThemeZh: '开放主题：雨夜都市 × 建筑剪裁',
  weeklyThemeEn: 'OPEN RUNWAY THEME: RAINY METROPOLIS × ARCHITECTURAL TAILORING',
  creatorName: 'Jayson Zhou',
  creatorHandle: '@jayson_de_mars',
  creatorRoleZh: '独立创作者 · Built with Web Coding',
  creatorRoleEn: 'Indie Builder · Built with Web Coding',
  creatorBioZh:
    'Fashion Talk 是由 Jayson Zhou 通过 Web Coding 打造的开源公益项目。核心身形试穿与比例换算 100% 在本地确定性运行（零平台 AI Token 成本），帮助全球普通消费者买前看清真实衣长与面料物理，并让独立工作室免费获得专属名片与一行代码退货率拦截组件。',
  creatorBioEn:
    'Built with Web Coding by Jayson Zhou as an open-source public-good project. Fit Physics and proportion calibration run deterministically at $0 platform AI token cost — helping global shoppers avoid bad fits and helping independent studios slash 25–40% return rates.',
  creatorBioEs:
    'Creado con Web Coding por Jayson Zhou como proyecto abierto de bien público. La física de ajuste funciona con $0 en tokens de IA: ayuda a compradores globales a elegir talla sin errores y a estudios independientes a reducir devoluciones.',
  links: [
    {
      id: 'tiktok',
      label: 'TikTok · 构建与时尚幕后',
      labelEn: 'TikTok · Build Log',
      labelEs: 'TikTok · Proceso',
      handle: '@jayson_de_mars',
      url: 'https://www.tiktok.com/@jayson_de_mars',
      accent: true,
    },
    {
      id: 'x',
      label: 'X · 每日迭代进展',
      labelEn: 'X · Daily Updates',
      labelEs: 'X · Avances',
      handle: '@jayson_de_mars',
      url: 'https://x.com/jayson_de_mars',
    },
    {
      id: 'instagram',
      label: 'Instagram · 视觉与设计',
      labelEn: 'Instagram · Visuals',
      labelEs: 'Instagram · Visuales',
      handle: '@jayson_de_mars',
      url: 'https://www.instagram.com/jayson_de_mars',
    },
    {
      id: 'facebook',
      label: 'Facebook · 社区动态',
      labelEn: 'Facebook · Community',
      labelEs: 'Facebook · Comunidad',
      handle: '@jayson_de_mars',
      url: 'https://www.facebook.com/jayson_de_mars',
    },
    {
      id: 'github',
      label: 'GitHub · 开源代码',
      labelEn: 'GitHub · Open Source',
      labelEs: 'GitHub · Código Abierto',
      handle: 'great-jatsby/fashion-talk',
      url: 'https://github.com/great-jatsby/fashion-talk',
    },
  ] as CreatorLink[],
};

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

/**
 * V2.5 Object Storage (Cloudflare R2) & Zero-Initial-Bandwidth Media Delivery Config:
 * - Never store marketing/demo MP4s in Convex DB file storage (protects the 1 GB free bandwidth quota).
 * - Set `VITE_DEMO_VIDEO_URL=https://media.fashiontalk.app/demo/fashion-talk-demo.mp4` once uploaded via
 *   `npm run media:r2` for $0-egress Cloudflare R2 CDN streaming; falls back seamlessly to `/demo/fashion-talk-demo.mp4`.
 */
export const MEDIA_CONFIG = {
  demoVideoUrl:
    (import.meta.env.VITE_DEMO_VIDEO_URL || '').trim() || '/demo/fashion-talk-demo.mp4',
  demoPosterUrl:
    (import.meta.env.VITE_DEMO_POSTER_URL || '').trim() || '/demo/fashion-talk-poster.jpg',
  isExternalObjectStorage: Boolean(
    (import.meta.env.VITE_DEMO_VIDEO_URL || '').trim().startsWith('http'),
  ),
};

/**
 * Safely appends `client_reference_id` (@handle) and `prefilled_email` onto live
 * `buy.stripe.com` Payment Links so Convex's Stripe webhook upgrades the exact studio automatically!
 */
export function decorateStripeCheckoutUrl(
  baseUrl: string,
  opts?: { referenceId?: string | null; handle?: string | null; email?: string | null },
): string {
  if (!baseUrl || !opts) return baseUrl;
  try {
    const parsed = new URL(baseUrl);
    if (!parsed.hostname.endsWith('stripe.com')) return baseUrl;
    const explicitRef = (opts.referenceId || '').trim();
    const cleanHandle = (opts.handle || '').replace(/^@+/, '').trim().toLowerCase();
    if (explicitRef) {
      parsed.searchParams.set('client_reference_id', explicitRef);
    } else if (cleanHandle) {
      parsed.searchParams.set('client_reference_id', cleanHandle);
    }
    if (opts.email?.trim()) parsed.searchParams.set('prefilled_email', opts.email.trim());
    return parsed.toString();
  } catch {
    return baseUrl;
  }
}
