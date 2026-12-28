import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ArrowUpRight,
  Award,
  Check,
  CreditCard,
  Heart,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  Store,
  TrendingUp,
  X,
} from 'lucide-react';
import { CREATOR_CONFIG, ENV_CONFIG, IS_STAGING } from '../config/creator';
import { SUPPORT_CONFIG } from '../config/supportConfig';
import { pick } from '../data/i18n';
import {
  createStripeCheckoutBindingInConvex,
  createStudioProPortalSessionInConvex,
  fetchCommerceStatusFromConvex,
} from '../engine/convexBridge';
import { AuthSessionState, CommerceReadinessStatus, Locale } from '../types/fashion';

export type SupportModalFocus = 'patron' | 'studio_pro' | 'sponsor';

interface SupportProjectModalProps {
  open: boolean;
  locale: Locale;
  initialFocus?: SupportModalFocus;
  authSession?: AuthSessionState | null;
  sessionToken?: string | null;
  onRequireAuth?: () => void;
  onClose: () => void;
}

/**
 * Fashion Talk — Enterprise Multi-Business Isolated Commerce & Public-Good Patronage Modal:
 * 1. Core ToC exploration, iterations, fit checks, CAD .DXF export, and @handle calling card stay 100% FREE forever.
 * 2. Context-aware `initialFocus` highlights & scrolls directly to Patron, Studio Pro, or Sponsor on mobile & desktop.
 * 3. Interactive Monthly ($5/mo) <-> Annual ($49/yr, save $11) preview + clear merchant return-saved ROI proof.
 * 4. Server-issued single-owner `ftchk_<32hex>` `client_reference_id` bindings & isolated non-default Portal Sessions.
 */
export const SupportProjectModal: React.FC<SupportProjectModalProps> = ({
  open,
  locale,
  initialFocus = 'patron',
  authSession,
  sessionToken,
  onRequireAuth,
  onClose,
}) => {
  const [commerceStatus, setCommerceStatus] = useState<CommerceReadinessStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [busyAction, setBusyAction] = useState<'patron' | 'studio_pro' | 'portal' | null>(null);
  const [commerceNotice, setCommerceNotice] = useState<string | null>(null);
  const [billingCyclePreview, setBillingCyclePreview] = useState<'annual' | 'monthly'>('annual');

  const proCardRef = useRef<HTMLDivElement | null>(null);
  const sponsorCardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setCommerceNotice(null);
    setStatusLoading(true);
    void fetchCommerceStatusFromConvex().then((res) => {
      if (!cancelled) {
        setCommerceStatus(res);
        setStatusLoading(false);
      }
    });

    // Smoothly bring focused tier into view on mobile bottom sheets
    const timer = window.setTimeout(() => {
      if (initialFocus === 'studio_pro' && proCardRef.current) {
        proCardRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      } else if (initialFocus === 'sponsor' && sponsorCardRef.current) {
        sponsorCardRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }, 120);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, initialFocus]);

  if (!open) return null;

  const isPro = authSession?.user.plan === 'pro';
  const hasBoundPortal = Boolean(authSession?.user.hasStripePortal || isPro);
  const webhookReady = Boolean(commerceStatus?.webhookConfigured);
  const canOpenOneTimeCheckout = IS_STAGING
    ? Boolean(SUPPORT_CONFIG.patronDonationUrl)
    : webhookReady && Boolean(SUPPORT_CONFIG.patronDonationUrl);
  const canOpenSponsorCheckout = IS_STAGING
    ? Boolean(SUPPORT_CONFIG.sponsorInquiryUrl)
    : webhookReady && Boolean(SUPPORT_CONFIG.sponsorInquiryUrl);

  const periodEndDateStr = authSession?.user.stripeCurrentPeriodEnd
    ? new Date(authSession.user.stripeCurrentPeriodEnd).toISOString().slice(0, 10)
    : null;

  const handleLaunchPatronCheckout = async () => {
    setCommerceNotice(null);
    if (!SUPPORT_CONFIG.patronDonationUrl) {
      setCommerceNotice(
        pick(locale, {
          en: 'Stripe checkout link is not configured for this environment.',
          es: 'El enlace de pago no está configurado en este entorno.',
          zh: '当前环境尚未配置有效的 Stripe 赞助收银台链接。',
        }),
      );
      return;
    }
    if (!canOpenOneTimeCheckout) {
      setCommerceNotice(
        pick(locale, {
          en: 'Live checkout unlocks automatically once STRIPE_WEBHOOK_SECRET is set in Convex env.',
          es: 'El pago en vivo se activa automáticamente al configurar STRIPE_WEBHOOK_SECRET.',
          zh: '遵循「先接通回调，再开放正式收款入口」：在 Convex 注入 STRIPE_WEBHOOK_SECRET 后将自动解锁收款。',
        }),
      );
      return;
    }

    if (sessionToken && authSession && webhookReady) {
      setBusyAction('patron');
      const bound = await createStripeCheckoutBindingInConvex(sessionToken, 'patron');
      setBusyAction(null);
      if (bound.ok && bound.checkoutUrl) {
        window.open(bound.checkoutUrl, '_blank', 'noopener,noreferrer');
        return;
      }
    }

    window.open(SUPPORT_CONFIG.patronDonationUrl, '_blank', 'noopener,noreferrer');
  };

  const handleLaunchStudioProCheckout = async () => {
    setCommerceNotice(null);

    if (!authSession || !sessionToken) {
      onClose();
      onRequireAuth?.();
      return;
    }

    if (!webhookReady) {
      setCommerceNotice(
        pick(locale, {
          en: 'Studio Pro subscription checkout unlocks automatically the moment STRIPE_WEBHOOK_SECRET is configured in Convex.',
          es: 'La suscripción Studio Pro se activa al configurar STRIPE_WEBHOOK_SECRET en Convex.',
          zh: '为确保付款后 100% 自动发放权益，请在 Convex 注入 STRIPE_WEBHOOK_SECRET 后开启 Studio Pro 订阅（注入后无需重新部署即刻生效）。',
        }),
      );
      return;
    }

    setBusyAction('studio_pro');
    const bound = await createStripeCheckoutBindingInConvex(sessionToken, 'studio_pro');
    setBusyAction(null);

    if (!bound.ok) {
      if (bound.error === 'ALREADY_STUDIO_PRO') {
        setCommerceNotice(
          pick(locale, {
            en: 'Your studio already holds an active Studio Pro subscription. Use Manage Subscription below to switch to Annual ($49/yr) or view invoices.',
            es: 'Tu estudio ya tiene Studio Pro activo. Usa Gestionar Suscripción abajo.',
            zh: '你的工作室已处于 Studio Pro 生效状态，请点击下方「管理订阅与发票」切换年付或查看账单。',
          }),
        );
        return;
      }
      if (bound.error === 'AUTH_REQUIRED') {
        onClose();
        onRequireAuth?.();
        return;
      }
      setCommerceNotice(
        pick(locale, {
          en: 'Could not prepare verified checkout session. Please verify webhook secret readiness or try again.',
          es: 'No se pudo preparar la sesión verificada de pago.',
          zh: '暂时无法生成已验证的工作室结账绑定，请确认回调密钥已就绪后重试。',
        }),
      );
      return;
    }

    window.location.assign(bound.checkoutUrl);
  };

  const handleOpenAuthenticatedPortal = async () => {
    if (!sessionToken || !authSession) {
      onClose();
      onRequireAuth?.();
      return;
    }
    setCommerceNotice(null);
    setBusyAction('portal');
    const returnPath =
      typeof window !== 'undefined' ? window.location.pathname : `/@${authSession.user.handle}`;
    const res = await createStudioProPortalSessionInConvex(sessionToken, returnPath);
    setBusyAction(null);

    if (res.ok && res.url) {
      window.location.assign(res.url);
      return;
    }

    if (
      res.error === 'PORTAL_KEY_UNCONFIGURED' ||
      res.error === 'PORTAL_CONFIG_INVALID_OR_MISSING'
    ) {
      setCommerceNotice(
        pick(locale, {
          en: 'Self-serve Billing Portal requires STRIPE_RESTRICTED_KEY and verified STRIPE_PORTAL_CONFIGURATION_ID in Convex (or contact support@fashiontalk.app).',
          es: 'El portal de facturación requiere STRIPE_RESTRICTED_KEY y STRIPE_PORTAL_CONFIGURATION_ID en Convex (o escribe a support@fashiontalk.app).',
          zh: '自助订阅门户需在 Convex 配置 STRIPE_RESTRICTED_KEY 与本环境专属 STRIPE_PORTAL_CONFIGURATION_ID（亦可联系 support@fashiontalk.app 处理）。',
        }),
      );
      return;
    }

    if (res.error === 'CROSS_BUSINESS_ISOLATION_REQUIRED') {
      setCommerceNotice(
        pick(locale, {
          en: 'Account isolation guard: this Stripe Customer shares records with an external billing profile. Contact support@fashiontalk.app for isolated billing assistance.',
          es: 'Protección de aislamiento de cuenta: contacta a support@fashiontalk.app.',
          zh: '多业务客户隔离保护已触发：该客户包含外部订阅记录，请联系 support@fashiontalk.app 独立处理。',
        }),
      );
      return;
    }

    setCommerceNotice(
      pick(locale, {
        en: 'No bound Stripe subscription found on this studio account yet.',
        es: 'Aún no hay una suscripción vinculada a esta cuenta de estudio.',
        zh: '当前工作室账号尚未检测到已绑定的 Stripe Studio Pro 订阅记录。',
      }),
    );
  };

  const handleLaunchSponsorCheckout = () => {
    setCommerceNotice(null);
    if (!SUPPORT_CONFIG.sponsorInquiryUrl || !canOpenSponsorCheckout) {
      setCommerceNotice(
        pick(locale, {
          en: 'Weekly Sponsor checkout unlocks automatically once STRIPE_WEBHOOK_SECRET is active in Convex.',
          es: 'El patrocinio semanal se activa al configurar STRIPE_WEBHOOK_SECRET.',
          zh: '注入 STRIPE_WEBHOOK_SECRET 接通回调后，每周纯净专题赞助入口将自动开启。',
        }),
      );
      return;
    }
    window.open(SUPPORT_CONFIG.sponsorInquiryUrl, '_blank', 'noopener,noreferrer');
  };

  const patronFocused = initialFocus === 'patron';
  const proFocused = initialFocus === 'studio_pro';
  const sponsorFocused = initialFocus === 'sponsor';

  return createPortal(
    <div
      className="fixed inset-0 z-[84] bg-black/48 backdrop-blur-[7px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={pick(locale, {
          en: 'Support Fashion Talk Public-Good Project',
          es: 'Apoyar el Proyecto Fashion Talk',
          zh: '支持 Fashion Talk 公益项目与工作室商业计划',
        })}
        onClick={(e) => e.stopPropagation()}
        className="gallery-modal w-full sm:max-w-2xl max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-5 sm:p-8 pb-safe space-y-5 animate-sheet-up sm:animate-modal-pop"
      >
        {/* Mobile Drag Handle Pill */}
        <div className="sm:hidden w-10 h-1 rounded-full bg-[var(--ink)]/15 mx-auto -mt-1" />

        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            {IS_STAGING && (
              <span className="inline-block px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 text-[10px] font-mono-tech font-semibold">
                STRIPE SANDBOX (TEST ONLY)
              </span>
            )}
            <h2 className="font-couture text-2xl sm:text-3xl font-medium tracking-[-0.02em] leading-tight">
              {pick(locale, {
                en: 'Free for everyone. Sustained by patrons & studios.',
                es: 'Gratis para todos. Sostenido por mecenas y estudios.',
                zh: '大众永久免费，由赞助者与专业工作室共同支撑。',
              })}
            </h2>
            <p className="text-xs ft-secondary max-w-xl">
              {pick(locale, {
                en: `Built by ${CREATOR_CONFIG.creatorName} (${CREATOR_CONFIG.creatorHandle}) — 100% of contributions fund open domain & edge hosting.`,
                es: `Construido por ${CREATOR_CONFIG.creatorName} (${CREATOR_CONFIG.creatorHandle}) — cada aporte sostiene el dominio y servidores.`,
                zh: `由 ${CREATOR_CONFIG.creatorName}（${CREATOR_CONFIG.creatorHandle}）独立构建，100% 款项用于域名与边缘节点持续运维。`,
              })}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full ft-wash flex items-center justify-center shrink-0 ft-press cursor-pointer"
            aria-label="Close support modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Callback-First Readiness Banner */}
        {!statusLoading && commerceStatus && !commerceStatus.webhookConfigured && (
          <div className="rounded-2xl px-4 py-3 bg-amber-500/10 border border-amber-600/20 flex items-start gap-2.5 text-xs text-[var(--ink)]">
            <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-0.5 leading-relaxed">
              <p className="font-semibold">
                {pick(locale, {
                  en: 'Callback-First Protection Active (Webhook Secret Pending)',
                  es: 'Protección de Webhook Activa (Secreto Pendiente)',
                  zh: '「先接通回调，再开放正式收款入口」安全保护生效中',
                })}
              </p>
              <p className="text-[11.5px] ft-secondary">
                {pick(locale, {
                  en: `Environment (${ENV_CONFIG.appEnv}) Stripe links & /api/stripe-webhook are ready. Inject STRIPE_WEBHOOK_SECRET in Convex env to unlock paid checkouts automatically with zero redeploy.`,
                  es: `Configura STRIPE_WEBHOOK_SECRET en Convex (${ENV_CONFIG.appEnv}) para habilitar los pagos automáticamente.`,
                  zh: `当前环境（${ENV_CONFIG.appEnv}）收银台与 /api/stripe-webhook 已部署就绪；在 Convex 注入 STRIPE_WEBHOOK_SECRET 后将自动解锁正式收款，无需重新构建。`,
                })}
              </p>
            </div>
          </div>
        )}

        {commerceNotice && (
          <div className="rounded-2xl px-4 py-3 ft-wash flex items-start gap-2.5 text-xs text-[var(--ink)]">
            <AlertCircle className="w-4 h-4 text-[var(--signal-vermilion)] shrink-0 mt-0.5" />
            <span className="leading-relaxed">{commerceNotice}</span>
          </div>
        )}

        {/* Two Clean Cards: Community Patronage vs Studio Pro */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Card 1: Public-Good Donation */}
          <div
            className={`rounded-2xl ft-card p-5 flex flex-col justify-between space-y-4 transition-shadow ${
              patronFocused ? 'ring-1.5 ring-[var(--pill-active-ring)]' : ''
            }`}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded-full ft-wash text-[11px] font-medium">
                  {pick(locale, { en: 'Community Patron', es: 'Mecenas', zh: '公益打赏 / 赞助' })}
                </span>
                <span className="text-sm font-semibold">
                  $5 <span className="text-[11px] font-normal ft-muted">($3–$500)</span>
                </span>
              </div>

              <h3 className="font-couture text-xl font-medium">
                {pick(locale, {
                  en: 'Buy the Atelier a Roll of Linen',
                  es: 'Invita un Rollo de Lino al Atelier',
                  zh: '请工坊喝杯咖啡 / 添一卷亚麻布',
                })}
              </h3>

              <ul className="space-y-2 text-xs ft-secondary">
                <li className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-[var(--signal-sage)] shrink-0 mt-0.5" />
                  <span>
                    {pick(locale, {
                      en: 'Keeps garment exploration, fit checks, .DXF CAD & JSON backup 100% free and tracker-free',
                      es: 'Mantiene la exploración, cálculo de tallas, CAD .DXF y backup 100% gratis',
                      zh: '支持大众看设计点、身形测算、1:1 .DXF 纸样与本地备份永久免费、零追踪广告',
                    })}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-[var(--signal-sage)] shrink-0 mt-0.5" />
                  <span>
                    {pick(locale, {
                      en: 'Signed-in patrons earn the “✦ Founding Patron” emblem on their @handle card (one-time gift, separate from Studio Pro)',
                      es: 'Mecenas conectados reciben la insignia «✦ Mecenas Fundador» en su tarjeta @handle',
                      zh: '登录状态下赞助可自动点亮名片「✦ 创世赞助人」纪念徽章（一次性公益支持，不含商业版订阅）',
                    })}
                  </span>
                </li>
              </ul>
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => void handleLaunchPatronCheckout()}
                disabled={busyAction === 'patron'}
                className="w-full py-2.5 px-4 rounded-full ft-btn-primary text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {busyAction === 'patron' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Heart className="w-3.5 h-3.5" />
                )}
                <span>
                  {pick(locale, {
                    en: 'Become a Supporter ($5)',
                    es: 'Apoyar con una Donación ($5)',
                    zh: '前往赞助支持项目（默认 $5）',
                  })}
                </span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
              <a
                href={SUPPORT_CONFIG.githubRepoUrl}
                target="_blank"
                rel="noreferrer"
                className="w-full py-2 px-4 rounded-full ft-pill text-xs font-medium inline-flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {pick(locale, {
                    en: 'Or Star on GitHub (Free Support!)',
                    es: 'O deja una Estrella en GitHub',
                    zh: '或在 GitHub 点亮 Star（免费支持！）',
                  })}
                </span>
              </a>
            </div>
          </div>

          {/* Card 2: Studio Pro Micro-Subscription */}
          <div
            ref={proCardRef}
            className={`rounded-2xl ft-card p-5 flex flex-col justify-between space-y-4 transition-shadow ${
              proFocused
                ? 'ring-2 ring-[var(--signal-vermilion)]/60'
                : 'ring-1 ring-[var(--signal-vermilion)]/25'
            }`}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-[var(--signal-vermilion)]/12 text-[var(--signal-vermilion)] text-[11px] font-semibold inline-flex items-center gap-1">
                  <Award className="w-3 h-3" />
                  <span>Studio Pro</span>
                </span>

                {/* Interactive Monthly <-> Annual Savings Preview Toggle */}
                <div className="inline-flex items-center p-0.5 rounded-full ft-wash text-[10.5px]">
                  <button
                    type="button"
                    onClick={() => setBillingCyclePreview('monthly')}
                    className={`px-2 py-0.5 rounded-full cursor-pointer ${
                      billingCyclePreview === 'monthly' ? 'ft-pill-active' : 'ft-muted'
                    }`}
                  >
                    $5/mo
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillingCyclePreview('annual')}
                    className={`px-2 py-0.5 rounded-full cursor-pointer ${
                      billingCyclePreview === 'annual'
                        ? 'ft-pill-active text-[var(--signal-sage)]'
                        : 'ft-muted'
                    }`}
                  >
                    $49/yr (-$11)
                  </button>
                </div>
              </div>

              <div>
                <h3 className="font-couture text-xl font-medium">
                  {pick(locale, {
                    en: 'Verified Calling Card & Store Growth',
                    es: 'Tarjeta Verificada y Tienda Pro',
                    zh: '独立工作室认证名片与电商店铺版',
                  })}
                </h3>
                <p className="text-[11px] text-[var(--signal-sage)] font-medium mt-0.5 inline-flex items-center gap-1">
                  <TrendingUp className="w-3 h-3 shrink-0" />
                  <span>
                    {billingCyclePreview === 'annual'
                      ? pick(locale, {
                          en: '~$4.08/mo billed annually ($49/yr, 2 months free on Stripe)',
                          es: '~$4.08/mes facturado anual ($49/año, ahorra $11)',
                          zh: '折合 ~$4.08/月（Stripe 结账页一键切 $49/年，立省 2 个月）',
                        })
                      : pick(locale, {
                          en: '$5/mo flexible monthly — 1 prevented return (~$32) pays for 6+ months',
                          es: '$5/mes flexible — 1 devolución evitada (~$32) cubre 6+ meses',
                          zh: '$5/月灵活订阅——少退 1 单运费与整烫损耗（~$32）即回本半年',
                        })}
                  </span>
                </p>
              </div>

              <ul className="space-y-2 text-xs ft-secondary">
                <li className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-[var(--signal-sage)] shrink-0 mt-0.5" />
                  <span>
                    {pick(locale, {
                      en: 'Verified Atelier Seal + Priority spotlight in AI Agent MCP studio discovery',
                      es: 'Sello Verificado + prioridad cuando agentes IA recomienden estudios',
                      zh: '官方认证工作室徽章 + 外部 AI Agent（MCP 检索推荐）优先曝光权重',
                    })}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-[var(--signal-sage)] shrink-0 mt-0.5" />
                  <span>
                    {pick(locale, {
                      en: 'White-label 1-line Shopify Fit-Checker SDK (?wl=1) & vanity subdomain protection',
                      es: 'Widget de tallas marca blanca para Shopify (?wl=1) y subdominio protegido',
                      zh: '无水印白标版独立站一行代码防退货组件（?wl=1）+ 专属子域名长期保护',
                    })}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-[var(--signal-sage)] shrink-0 mt-0.5" />
                  <span>
                    {pick(locale, {
                      en: 'Applicable taxes calculated at checkout · Promo codes accepted · Cancel anytime',
                      es: 'Impuestos aplicables al pagar · Códigos promocionales · Cancela cuando quieras',
                      zh: '适用税费于结账页另计 · 支持优惠码 · 随时可在专属自助门户切换年付或期末取消',
                    })}
                  </span>
                </li>
              </ul>

              {isPro && (
                <div className="rounded-xl ft-wash px-3 py-2 text-[11px] space-y-0.5">
                  <p className="font-semibold text-[var(--signal-sage)]">
                    {pick(locale, {
                      en: `Active on @${authSession?.user.handle} (${authSession?.user.stripeBillingInterval === 'year' ? 'Annual $49/yr' : 'Monthly $5/mo'})`,
                      es: `Activo en @${authSession?.user.handle}`,
                      zh: `@${authSession?.user.handle} 当前已生效（${authSession?.user.stripeBillingInterval === 'year' ? '年付 $49/年' : '月付 $5/月'}）`,
                    })}
                  </p>
                  {authSession?.user.stripeCancelAtPeriodEnd && periodEndDateStr && (
                    <p className="ft-muted">
                      {pick(locale, {
                        en: `Scheduled to end on ${periodEndDateStr} (full Pro benefits remain active until then).`,
                        es: `Finaliza el ${periodEndDateStr} (beneficios activos hasta entonces).`,
                        zh: `已设置于 ${periodEndDateStr} 期末终止（到期前全部 Pro 权益继续有效）。`,
                      })}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-2 pt-1">
              {!isPro && (
                <button
                  type="button"
                  onClick={() => void handleLaunchStudioProCheckout()}
                  disabled={busyAction === 'studio_pro'}
                  className="w-full py-2.5 px-4 rounded-full ft-btn-primary text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {busyAction === 'studio_pro' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Store className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {!authSession
                      ? pick(locale, {
                          en: 'Sign In to Bind & Claim Studio Pro',
                          es: 'Inicia Sesión para Activar Studio Pro',
                          zh: '登录并绑定工作室以开通 Studio Pro',
                        })
                      : billingCyclePreview === 'annual'
                        ? pick(locale, {
                            en: 'Claim Studio Pro ($49/yr · Save $11)',
                            es: 'Activar Studio Pro ($49/año · Ahorra $11)',
                            zh: '前往开通 Studio Pro（年付 $49 省 $11）',
                          })
                        : pick(locale, {
                            en: 'Claim Studio Pro ($5/mo · Switchable)',
                            es: 'Activar Studio Pro ($5/mes)',
                            zh: '前往开通 Studio Pro（$5/月，可切年付）',
                          })}
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}

              {hasBoundPortal && authSession && (
                <button
                  type="button"
                  onClick={() => void handleOpenAuthenticatedPortal()}
                  disabled={busyAction === 'portal'}
                  className="w-full py-2 px-4 rounded-full ft-pill text-[11.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {busyAction === 'portal' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CreditCard className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {pick(locale, {
                      en: 'Manage Subscription, Annual Switch & Invoices',
                      es: 'Gestionar Suscripción, Cambio Anual y Facturas',
                      zh: '管理订阅 · 切换年付（省 $11）· 下载发票',
                    })}
                  </span>
                  <ArrowUpRight className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Ethical Issue Sponsorship Strip ($199 One-Time) */}
        <div
          ref={sponsorCardRef}
          className={`rounded-2xl ft-wash p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
            sponsorFocused ? 'ring-1.5 ring-[var(--pill-active-ring)]' : ''
          }`}
        >
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[var(--signal-sage)] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">
                {pick(locale, {
                  en: 'Sustainable Textile Mill or Fashion Tool? Sponsor One Weekly Issue ($199).',
                  es: '¿Textil sostenible o herramienta creativa? Patrocina una edición semanal ($199).',
                  zh: '可持续面料商 / 设计工具合作：单期纯净专题赞助（$199，零隐私追踪广告）',
                })}
              </p>
              <p className="text-[11.5px] ft-muted mt-0.5">
                {pick(locale, {
                  en: 'Applicable tax added at checkout. Target website URL is reviewed & issue week is confirmed after booking.',
                  es: 'Impuestos aplicables al pagar. La URL se revisa y la semana se confirma tras la reserva.',
                  zh: '适用税费另计；收款后经目标网址合规审核并与业务端确认具体排期周次后上线展示。',
                })}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLaunchSponsorCheckout}
            className="px-3.5 py-2 rounded-full ft-pill-active text-xs inline-flex items-center gap-1 shrink-0 self-start sm:self-center cursor-pointer"
          >
            <span>
              {pick(locale, {
                en: 'Sponsor Issue · $199',
                es: 'Patrocinar · $199',
                zh: '预订专题赞助 · $199',
              })}
            </span>
            <ArrowUpRight className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};
