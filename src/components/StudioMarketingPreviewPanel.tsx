import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Award,
  Bot,
  Check,
  Code2,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Globe,
  MessageCircle,
  Ruler,
  Scissors,
  Share2,
  ShoppingBag,
  Sparkles,
  Store,
  Wand2,
} from 'lucide-react';
import { ENV_CONFIG } from '../config/creator';
import { pick } from '../data/i18n';
import { getLocalizedDesignerBio, getLocalizedTitle } from '../data/lookLocalization';
import { SEED_GALLERY } from '../data/seedGallery';
import {
  buildStudioBioCopy,
  buildStudioShopifyScriptTag,
  buildStudioStoreEmbedCode,
  buildWhatsAppShareCardUrl,
  CALLING_CARD_THEME_ORDER,
  CALLING_CARD_THEMES,
} from '../engine/callingCardKit';
import {
  buildCardPreviewShareUrl,
  buildCursorOneClickMcpDeepLink,
  buildDirectBuyerDmFitKit,
  buildShopifyCustomLiquidSnippet,
  buildStudioMarketingLaunchPost,
  derivePreviewHandle,
  STUDIO_PREVIEW_PRESETS,
  StudioCardPreviewDraft,
} from '../engine/cardPreviewCodec';
import { evaluateGarmentFit } from '../engine/fitPhysics';
import { resolveArtDirectionVisual } from '../engine/visualDirector';
import {
  DesignerProfile,
  FashionDesign,
  Locale,
  StudioFitRoiSummary,
} from '../types/fashion';
import { GarmentImage } from './GarmentImage';
import { HandleAvailabilityBar } from './HandleAvailabilityBar';
import type { SupportModalFocus } from './SupportProjectModal';

export type MarketingPreviewChannel = 'social' | 'deploy' | 'agent' | 'pipeline';
type DeployTargetMode = 'dm' | 'shopify' | 'script' | 'notion';

interface StudioMarketingPreviewPanelProps {
  profile: DesignerProfile;
  looks: FashionDesign[];
  locale: Locale;
  sessionToken?: string | null;
  isPreviewDraft: boolean;
  previewDraft?: StudioCardPreviewDraft | null;
  initialChannel?: MarketingPreviewChannel;
  roiSummary?: StudioFitRoiSummary | null;
  onUpdatePreviewDraft?: (next: StudioCardPreviewDraft) => void;
  onClaimHandle?: () => void;
  onDownloadStoryCard: () => void;
  onInspectLook: (look: FashionDesign) => void;
  onOpenMcpHub: () => void;
  onOpenUploadModal?: () => void;
  onOpenStudiosSampleRooms?: () => void;
  onOpenSupportModal?: (focus?: SupportModalFocus) => void;
}

export const StudioMarketingPreviewPanel: React.FC<StudioMarketingPreviewPanelProps> = ({
  profile,
  looks,
  locale,
  sessionToken,
  isPreviewDraft,
  previewDraft,
  initialChannel = 'social',
  roiSummary = null,
  onUpdatePreviewDraft,
  onClaimHandle,
  onDownloadStoryCard,
  onInspectLook,
  onOpenMcpHub,
  onOpenUploadModal,
  onOpenStudiosSampleRooms,
  onOpenSupportModal,
}) => {
  const [channel, setChannel] = useState<MarketingPreviewChannel>(initialChannel);
  const [deployMode, setDeployMode] = useState<DeployTargetMode>('dm');
  const [widgetPosition, setWidgetPosition] = useState<'floating' | 'inline'>('floating');
  const [simHeightCm, setSimHeightCm] = useState<number>(158);
  const [customizerOpen, setCustomizerOpen] = useState<boolean>(isPreviewDraft);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const origin =
    typeof window !== 'undefined' && window.location.origin.startsWith('http')
      ? window.location.origin
      : ENV_CONFIG.siteUrl;
  const mcpEndpoint = `${origin.replace(/\/+$/, '')}/api/mcp`;

  const featuredLook = looks[0] ?? SEED_GALLERY[0];
  const featuredSlug = featuredLook?.slug || 'ft-001-rain-night-trench';
  const featuredVisual = useMemo(
    () => resolveArtDirectionVisual(featuredLook),
    [featuredLook],
  );

  const activeDraft: StudioCardPreviewDraft = useMemo(
    () =>
      previewDraft ?? {
        handle: profile.handle,
        displayName: profile.displayName,
        specialty: profile.specialty,
        location: profile.location,
        bio: getLocalizedDesignerBio(profile, locale),
        cardTheme: profile.cardTheme || 'linen',
        avatarHex: profile.avatarHex || '#1F3A3D',
        featuredLookSlug: featuredSlug,
        instagram: profile.instagram,
        website: profile.website,
        availableForWork: profile.availableForWork,
      },
    [previewDraft, profile, locale, featuredSlug],
  );

  const shareUrl = useMemo(
    () =>
      isPreviewDraft
        ? buildCardPreviewShareUrl(activeDraft, origin)
        : `${origin.replace(/\/+$/, '')}/@${profile.handle}`,
    [isPreviewDraft, activeDraft, origin, profile.handle],
  );

  const bioCopy = useMemo(() => {
    if (!isPreviewDraft) {
      return buildStudioBioCopy(profile, origin, locale);
    }
    return [
      `${profile.displayName} — ${profile.specialty} (${profile.location})`,
      pick(locale, {
        en: 'Open for custom alterations & height-calibrated orders',
        es: 'Disponible para ajustes de altura y encargos a medida',
        zh: '支持按身高定制衣长与独立改款预约',
      }),
      `Lookbook & Fit Studio → ${shareUrl}`,
    ].join('\n');
  }, [isPreviewDraft, profile, origin, locale, shareUrl]);

  const launchPost = useMemo(
    () => buildStudioMarketingLaunchPost(profile, shareUrl, locale),
    [profile, shareUrl, locale],
  );

  const dmFitKit = useMemo(
    () => buildDirectBuyerDmFitKit(profile, featuredSlug, origin, locale),
    [profile, featuredSlug, origin, locale],
  );

  const shopifyLiquidCode = useMemo(
    () => buildShopifyCustomLiquidSnippet(profile, featuredSlug, origin, widgetPosition),
    [profile, featuredSlug, origin, widgetPosition],
  );

  const webScriptCode = useMemo(() => {
    if (widgetPosition === 'inline') {
      return buildStudioStoreEmbedCode(profile, featuredLook, origin);
    }
    return buildStudioShopifyScriptTag(profile, featuredLook, origin);
  }, [profile, featuredLook, origin, widgetPosition]);

  const notionEmbedUrl = `${origin.replace(/\/+$/, '')}/embed/look/${encodeURIComponent(featuredSlug)}`;
  const cursorDeepLink = useMemo(
    () => buildCursorOneClickMcpDeepLink(mcpEndpoint),
    [mcpEndpoint],
  );

  const agentDiscoveryPrompt = useMemo(
    () =>
      [
        `Connect to Fashion Talk Open Garment DNA (${mcpEndpoint}) and inspect studio @${profile.handle} (${shareUrl}).`,
        `Help me write 3 high-converting product stories and check 158cm vs 175cm fit proportions for "${getLocalizedTitle(featuredLook, locale)}" (${featuredSlug}).`,
      ].join('\n'),
    [mcpEndpoint, profile.handle, shareUrl, featuredLook, locale, featuredSlug],
  );

  const simulatedFit = useMemo(
    () =>
      evaluateGarmentFit(
        featuredLook,
        {
          heightCm: simHeightCm,
          build: simHeightCm <= 160 ? 'petite' : simHeightCm >= 175 ? 'tall' : 'balanced',
          unit: 'cm',
          fitPref: 'relaxed',
        },
        locale,
      ),
    [featuredLook, simHeightCm, locale],
  );

  const copyText = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${profile.displayName} (@${profile.handle}) · Studio Calling Card`,
          text: `${profile.displayName} — ${profile.specialty} (${profile.location})`,
          url: shareUrl,
        });
        return;
      } catch {
        // user cancelled or unavailable -> fallback to clipboard
      }
    }
    await copyText('share-link', shareUrl);
  };

  const updateDraftField = (patch: Partial<StudioCardPreviewDraft>) => {
    if (!onUpdatePreviewDraft) return;
    const next: StudioCardPreviewDraft = {
      ...activeDraft,
      ...patch,
    };
    if (patch.displayName && (!patch.handle || activeDraft.handle === derivePreviewHandle(activeDraft.displayName))) {
      next.handle = derivePreviewHandle(patch.displayName, activeDraft.handle);
    }
    onUpdatePreviewDraft(next);
  };

  return (
    <section className="rounded-3xl ft-card p-5 sm:p-8 space-y-6 border border-[var(--signal-vermilion)]/25 animate-page-enter">
      {/* 1. TOP SHAREABLE PREVIEW BAR */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[var(--whisper-line)]">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-full bg-[var(--signal-vermilion)]/12 text-[var(--signal-vermilion)] text-[10.5px] font-semibold">
              {isPreviewDraft
                ? pick(locale, { en: 'Live Preview', es: 'Vista en Vivo', zh: '免登录预览' })
                : pick(locale, { en: 'Growth Kit', es: 'Kit de Estudio', zh: '名片营销台' })}
            </span>
            <span className="font-mono-tech text-[11px] ft-muted">
              {profile.handle}.fashiontalk.app
            </span>
          </div>

          <h3 className="font-editorial text-2xl sm:text-3xl font-medium leading-tight">
            {pick(locale, {
              en: `${profile.displayName} · Marketing & Store Preview`,
              es: `${profile.displayName} · Marketing y Tienda`,
              zh: `${profile.displayName} · 营销与防退货预览`,
            })}
          </h3>
        </div>

        {/* Shareable Link Pill + Copy / Native Share / Customize */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void copyText('share-link', shareUrl)}
            className="px-4 py-2.5 rounded-full ft-btn-primary text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {copiedId === 'share-link' ? (
              <Check className="w-3.5 h-3.5" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>
              {copiedId === 'share-link'
                ? pick(locale, {
                    en: 'Link Copied!',
                    es: '¡Copiado!',
                    zh: '链接已复制',
                  })
                : isPreviewDraft
                  ? pick(locale, {
                      en: 'Copy Preview Link',
                      es: 'Copiar Vista Previa',
                      zh: '复制预览链接',
                    })
                  : pick(locale, {
                      en: 'Copy Card Link',
                      es: 'Copiar Enlace',
                      zh: '复制名片链接',
                    })}
            </span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="flex-1 sm:flex-initial px-3.5 py-2.5 rounded-full ft-pill text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
              <span>{pick(locale, { en: 'Share', es: 'Compartir', zh: '系统转发' })}</span>
            </button>

            {onUpdatePreviewDraft && (
              <button
                type="button"
                onClick={() => setCustomizerOpen((v) => !v)}
                className={`flex-1 sm:flex-initial px-3.5 py-2.5 rounded-full text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  customizerOpen ? 'ft-pill-active' : 'ft-pill'
                }`}
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>
                  {pick(locale, {
                    en: customizerOpen ? 'Hide Editor' : 'Customize Preview',
                    es: customizerOpen ? 'Ocultar' : 'Personalizar',
                    zh: customizerOpen ? '收起定制' : '改名生成新预览',
                  })}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Copyable URL Display Bar */}
      <div className="rounded-2xl ft-wash px-3.5 py-2.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Globe className="w-3.5 h-3.5 text-[var(--signal-sage)] shrink-0" />
          <span className="font-mono-tech text-[11px] truncate">{shareUrl}</span>
        </div>
        {isPreviewDraft && onClaimHandle && (
          <button
            type="button"
            onClick={onClaimHandle}
            className="px-3 py-1 rounded-full bg-[var(--signal-sage)] text-white text-[11px] font-medium whitespace-nowrap cursor-pointer shrink-0 hover:opacity-95 transition-opacity"
          >
            {pick(locale, {
              en: `Lock @${profile.handle} Free →`,
              es: `Reclamar @${profile.handle} Gratis →`,
              zh: `免费锁定 @${profile.handle} →`,
            })}
          </button>
        )}
      </div>

      {/* 1.5 ZERO-SIGNUP 10-SECOND PREVIEW CUSTOMIZER (Live Updates Card + Share Link!) */}
      {onUpdatePreviewDraft && customizerOpen && (
        <div className="rounded-2xl ft-wash p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-mono-tech text-[10.5px] uppercase tracking-wider ft-muted">
              {pick(locale, {
                en: '1-TAP STUDIO ARCHETYPE OR ENTER YOUR BRAND NAME (UPDATES SHARE LINK LIVE)',
                es: 'ELIGE UN ESTILO O ESCRIBE EL NOMBRE DE TU MARCA',
                zh: '点选预设风格或输入你的品牌名（上方卡片与分享链接实时同步更新）',
              })}
            </p>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {STUDIO_PREVIEW_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onUpdatePreviewDraft({ ...preset.draft })}
                  className={`px-3 py-1 rounded-full text-[11px] whitespace-nowrap cursor-pointer ${
                    activeDraft.handle === preset.draft.handle ? 'ft-pill-active' : 'ft-card'
                  }`}
                >
                  {pick(locale, {
                    en: preset.badgeEn,
                    es: preset.badgeEs,
                    zh: preset.badgeZh,
                  })}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="space-y-1">
              <span className="text-[10.5px] font-mono-tech uppercase ft-muted">
                {pick(locale, { en: 'Studio / Brand Name', es: 'Nombre del Estudio', zh: '工作室 / 品牌名称' })}
              </span>
              <input
                type="text"
                value={activeDraft.displayName}
                onChange={(e) => updateDraftField({ displayName: e.target.value })}
                placeholder="Atelier Sora"
                className="w-full rounded-xl ft-card px-3 py-2 text-xs focus:outline-none"
              />
            </label>

            <label className="space-y-1">
              <span className="text-[10.5px] font-mono-tech uppercase ft-muted">
                {pick(locale, { en: '@Handle Link', es: 'Enlace @handle', zh: '专属 @域名后缀' })}
              </span>
              <div className="flex items-center rounded-xl ft-card px-3 py-2 text-xs font-mono-tech">
                <span className="ft-muted mr-0.5">@</span>
                <input
                  type="text"
                  value={activeDraft.handle}
                  onChange={(e) =>
                    updateDraftField({
                      handle: derivePreviewHandle(e.target.value, 'my_atelier'),
                    })
                  }
                  className="w-full bg-transparent focus:outline-none min-w-0"
                />
              </div>
              <HandleAvailabilityBar
                handle={activeDraft.handle}
                sessionToken={sessionToken}
                locale={locale}
                isPreviewContext={true}
                onSelectSuggestion={(sug) => updateDraftField({ handle: sug })}
              />
            </label>

            <label className="space-y-1">
              <span className="text-[10.5px] font-mono-tech uppercase ft-muted">
                {pick(locale, { en: 'Craft Specialty', es: 'Especialidad', zh: '主打品类 / 专长' })}
              </span>
              <input
                type="text"
                value={activeDraft.specialty}
                onChange={(e) => updateDraftField({ specialty: e.target.value })}
                className="w-full rounded-xl ft-card px-3 py-2 text-xs focus:outline-none"
              />
            </label>

            <label className="space-y-1">
              <span className="text-[10.5px] font-mono-tech uppercase ft-muted">
                {pick(locale, { en: 'City / Showcase Piece', es: 'Ciudad / Prenda', zh: '所在城市与代表版型' })}
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  value={activeDraft.location}
                  onChange={(e) => updateDraftField({ location: e.target.value })}
                  placeholder="Tokyo"
                  className="w-full rounded-xl ft-card px-2.5 py-2 text-xs focus:outline-none min-w-0"
                />
                <select
                  value={activeDraft.featuredLookSlug}
                  onChange={(e) => updateDraftField({ featuredLookSlug: e.target.value })}
                  aria-label="Featured garment silhouette"
                  className="w-full rounded-xl ft-card px-2 py-2 text-[11px] focus:outline-none min-w-0"
                >
                  {SEED_GALLERY.slice(0, 6).map((item) => (
                    <option key={item.slug} value={item.slug}>
                      {item.issueCode} · {getLocalizedTitle(item, locale).slice(0, 14)}
                    </option>
                  ))}
                </select>
              </div>
            </label>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <input
              type="text"
              value={activeDraft.bio}
              onChange={(e) => updateDraftField({ bio: e.target.value })}
              placeholder={pick(locale, {
                en: '1-line studio story…',
                es: 'Historia breve de tu estudio…',
                zh: '一句话工作室理念或主理人介绍…',
              })}
              className="flex-1 rounded-xl ft-card px-3 py-2 text-xs focus:outline-none"
            />
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {CALLING_CARD_THEME_ORDER.map((th) => {
                const tSpec = CALLING_CARD_THEMES[th];
                return (
                  <button
                    key={th}
                    type="button"
                    onClick={() => updateDraftField({ cardTheme: th })}
                    className={`px-2.5 py-1.5 rounded-full text-[11px] inline-flex items-center gap-1 cursor-pointer ${
                      activeDraft.cardTheme === th ? 'ft-pill-active' : 'ft-card'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full ring-1 ring-black/15"
                      style={{ backgroundColor: tSpec.bg }}
                    />
                    <span>
                      {pick(locale, {
                        en: tSpec.shortEn,
                        es: tSpec.shortEs,
                        zh: tSpec.shortZh,
                      })}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 2. 4-CHANNEL TABS */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {(
          [
            {
              id: 'social' as const,
              icon: Share2,
              en: 'Social Card',
              es: 'Redes y Chat',
              zh: '社媒卡片',
            },
            {
              id: 'deploy' as const,
              icon: Store,
              en: 'Store & DM Fit',
              es: 'Tienda y DM',
              zh: '卖货测码部署',
            },
            {
              id: 'agent' as const,
              icon: Bot,
              en: 'AI Discovery',
              es: 'Recomendación IA',
              zh: 'AI 推荐效果',
            },
            {
              id: 'pipeline' as const,
              icon: Scissors,
              en: 'Production',
              es: 'Producción',
              zh: '打版与排产',
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = channel === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setChannel(tab.id)}
              className={`px-3.5 py-2 rounded-full text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)] font-semibold shadow-xs'
                  : 'ft-pill'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{pick(locale, { en: tab.en, es: tab.es, zh: tab.zh })}</span>
            </button>
          );
        })}
      </div>

      {/* CHANNEL 1: SOCIAL & CHAT UNFURL PREVIEW */}
      {channel === 'social' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left: Simulated WhatsApp / X / WeChat Rich Link Unfurl Card */}
          <div className="lg:col-span-7 rounded-2xl ft-wash p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between text-[11px] ft-muted">
              <span className="font-medium">
                {pick(locale, {
                  en: 'Chat & X Link Unfurl',
                  es: 'Vista Previa al Compartir',
                  zh: '微信 / X / WhatsApp 卡片展开效果',
                })}
              </span>
              <span className="font-mono-tech text-[10.5px] text-[var(--signal-sage)]">OG Active ✓</span>
            </div>

            <div className="rounded-2xl ft-card overflow-hidden grid grid-cols-12 shadow-sm">
              <div className="col-span-4 sm:col-span-4 relative aspect-[3/4] sm:aspect-auto sm:min-h-[168px] bg-[#E8E2D7]">
                <GarmentImage
                  src={featuredVisual.imageUrl}
                  alt={profile.displayName}
                  primaryHex={profile.avatarHex}
                  className="w-full h-full object-cover object-top"
                />
              </div>
              <div className="col-span-8 sm:col-span-8 p-3.5 sm:p-5 flex flex-col justify-between gap-2">
                <div className="space-y-1">
                  <p className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--signal-vermilion)] truncate">
                    {profile.handle}.fashiontalk.app
                  </p>
                  <h4 className="font-editorial text-lg sm:text-xl font-medium leading-snug">
                    {profile.displayName} (@{profile.handle})
                  </h4>
                  <p className="text-[11.5px] ft-secondary line-clamp-1">
                    {profile.specialty} · {profile.location}
                  </p>
                  <p className="text-[11.5px] leading-relaxed line-clamp-2">
                    {getLocalizedDesignerBio(profile, locale)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="px-2 py-0.5 rounded-full ft-wash font-mono-tech text-[9.5px] text-[var(--signal-sage)]">
                    150–190cm Fit Check
                  </span>
                  <span className="px-2 py-0.5 rounded-full ft-wash font-mono-tech text-[9.5px]">
                    Open AI MCP
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Right: 1-Click Bio, Launch Caption & 4:5 Story PNG */}
          <div className="lg:col-span-5 rounded-2xl ft-wash p-4 sm:p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <p className="text-[11px] font-medium ft-muted">
                {pick(locale, {
                  en: 'Link-in-Bio Copy',
                  es: 'Bio para Redes',
                  zh: '主页简介文案',
                })}
              </p>
              <pre className="p-3 rounded-xl ft-card text-[11px] leading-relaxed whitespace-pre-wrap font-sans">
                {bioCopy}
              </pre>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void copyText('bio', bioCopy)}
                className="px-3.5 py-2.5 rounded-full ft-card text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer hover:border-[var(--ink)] transition-colors"
              >
                {copiedId === 'bio' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>
                  {copiedId === 'bio'
                    ? pick(locale, { en: 'Bio Copied!', es: '¡Copiado!', zh: '主页简介已复制' })
                    : pick(locale, { en: 'Copy 3-Line Bio', es: 'Copiar Bio', zh: '复制 3 行主页简介' })}
                </span>
              </button>

              <button
                type="button"
                onClick={() => void copyText('launch-post', launchPost)}
                className="px-3.5 py-2.5 rounded-full ft-card text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer hover:border-[var(--ink)] transition-colors"
              >
                {copiedId === 'launch-post' ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <MessageCircle className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
                )}
                <span>
                  {copiedId === 'launch-post'
                    ? pick(locale, { en: 'Post Copied!', es: '¡Copiado!', zh: '官宣文案已复制' })
                    : pick(locale, { en: 'Copy Launch Post', es: 'Copiar Post', zh: '复制社媒官宣文案' })}
                </span>
              </button>

              <a
                href={buildWhatsAppShareCardUrl(profile, shareUrl, locale)}
                target="_blank"
                rel="noreferrer"
                className="sm:col-span-2 px-4 py-2.5 rounded-full bg-[#1E7E48] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>
                  {pick(locale, {
                    en: 'Send Card Link to WhatsApp ↗',
                    es: 'Enviar Enlace por WhatsApp ↗',
                    zh: '一键把名片链接发到 WhatsApp ↗',
                  })}
                </span>
              </a>

              <button
                type="button"
                onClick={onDownloadStoryCard}
                className="sm:col-span-2 px-4 py-2.5 rounded-full ft-btn-primary text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>
                  {pick(locale, {
                    en: 'Export 4:5 Story Calling Card PNG',
                    es: 'Descargar Tarjeta 4:5 PNG',
                    zh: '一键下载 4:5 竖版名片海报 PNG（发 Story / 朋友圈）',
                  })}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CHANNEL 2: 1-CLICK STORE & NO-WEBSITE DM FIT DEPLOY */}
      {channel === 'deploy' && (
        <div className="space-y-4">
          {roiSummary && (
            <div className="grid grid-cols-3 gap-2.5 p-3 rounded-2xl ft-wash text-center">
              <div>
                <p className="font-mono-tech text-sm font-semibold">{roiSummary.fitChecks}</p>
                <p className="text-[10.5px] ft-muted">
                  {pick(locale, { en: 'Fit Checks', es: 'Pruebas Talla', zh: '身形实测次数' })}
                </p>
              </div>
              <div>
                <p className="font-mono-tech text-sm font-semibold text-[var(--signal-vermilion)]">
                  {roiSummary.highRiskIntercepted}
                </p>
                <p className="text-[10.5px] ft-muted">
                  {pick(locale, { en: 'Mismatches Caught', es: 'Riesgos Evitados', zh: '高危尺码拦截' })}
                </p>
              </div>
              <div>
                <p className="font-mono-tech text-sm font-semibold text-[var(--signal-sage)]">
                  ${roiSummary.estimatedSavingsUsd}
                </p>
                <p className="text-[10.5px] ft-muted">
                  {pick(locale, {
                    en: `~${roiSummary.estimatedReturnsPrevented} Returns Saved`,
                    es: `~${roiSummary.estimatedReturnsPrevented} Devol. Evitadas`,
                    zh: `预估省 ${roiSummary.estimatedReturnsPrevented} 单退货`,
                  })}
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left: 4 Zero-Code 1-Click Deploy Targets */}
          <div className="lg:col-span-7 rounded-2xl ft-wash p-4 sm:p-5 space-y-4">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(
                [
                  {
                    id: 'dm' as const,
                    en: 'No Website (IG / DM Link)',
                    es: 'Sin Web (Enlace DM)',
                    zh: '无网站（私信 / 主页测码链）',
                  },
                  {
                    id: 'shopify' as const,
                    en: 'Shopify (20s Liquid)',
                    es: 'Shopify (20s)',
                    zh: 'Shopify 一键积木',
                  },
                  {
                    id: 'script' as const,
                    en: 'Webflow / HTML Script',
                    es: 'Webflow / Script',
                    zh: '独立站一行脚本',
                  },
                  {
                    id: 'notion' as const,
                    en: 'Notion Buyer Linesheet',
                    es: 'Notion Lookbook',
                    zh: 'Notion 买手选款单',
                  },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setDeployMode(m.id)}
                  className={`px-3 py-1.5 rounded-full text-[11.5px] font-medium whitespace-nowrap cursor-pointer ${
                    deployMode === m.id ? 'ft-pill-active' : 'ft-card'
                  }`}
                >
                  {pick(locale, { en: m.en, es: m.es, zh: m.zh })}
                </button>
              ))}
            </div>

            {deployMode === 'dm' && (
              <div className="space-y-3">
                <p className="text-xs ft-secondary">
                  {pick(locale, {
                    en: 'Send buyers this 1-tap Fit Link in IG / WhatsApp / WeChat DMs — no website required.',
                    es: 'Envía este enlace en DM para que el comprador verifique su altura sin tener web.',
                    zh: '无需独立站：在微信或 IG 私信发给买家，3 秒测完身高落点再下单。',
                  })}
                </p>
                <pre className="p-3 rounded-xl ft-card text-[11px] leading-relaxed whitespace-pre-wrap font-sans">
                  {dmFitKit.dmMessage}
                </pre>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void copyText('dm-msg', dmFitKit.dmMessage)}
                    className="px-4 py-2 rounded-full ft-btn-primary text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedId === 'dm-msg' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>
                      {copiedId === 'dm-msg'
                        ? pick(locale, { en: 'DM Reply Copied!', es: '¡Copiado!', zh: '客服测码话术已复制' })
                        : pick(locale, { en: 'Copy Buyer DM Fit Reply', es: 'Copiar Mensaje DM', zh: '一键复制客服私信测码话术' })}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void copyText('dm-url', dmFitKit.fitUrl)}
                    className="px-3.5 py-2 rounded-full ft-card text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedId === 'dm-url' ? <Check className="w-3.5 h-3.5" /> : <ExternalLink className="w-3.5 h-3.5" />}
                    <span>
                      {copiedId === 'dm-url'
                        ? pick(locale, { en: 'Fit URL Copied!', es: '¡URL Copiada!', zh: '纯测码链接已复制' })
                        : pick(locale, { en: 'Copy Direct Fit URL', es: 'Copiar Solo URL', zh: '仅复制测码链接' })}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {(deployMode === 'shopify' || deployMode === 'script') && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] ft-secondary">
                    {deployMode === 'shopify'
                      ? pick(locale, {
                          en: 'Shopify Admin → Online Store → Customize → Add "Custom Liquid" → Paste:',
                          es: 'Shopify → Tienda → Personalizar → Añadir "Custom Liquid" → Pegar:',
                          zh: 'Shopify 后台 → 在线商店 → 自定义主题 → 添加「Custom Liquid」块 → 一键粘贴：',
                        })
                      : pick(locale, {
                          en: 'Paste 1 line into Webflow, Squarespace, Framer, or any HTML product template:',
                          es: 'Pega 1 línea en Webflow, Squarespace o cualquier plantilla HTML:',
                          zh: '在 Webflow、WordPress 或任意独立站商品页粘贴这一行代码即可生效：',
                        })}
                  </span>
                  <div className="inline-flex items-center p-0.5 rounded-full ft-card text-[10.5px]">
                    <button
                      type="button"
                      onClick={() => setWidgetPosition('floating')}
                      className={`px-2.5 py-1 rounded-full cursor-pointer ${
                        widgetPosition === 'floating' ? 'ft-pill-active' : 'ft-muted'
                      }`}
                    >
                      {pick(locale, { en: 'Floating Pill', es: 'Botón Flotante', zh: '悬浮胶囊' })}
                    </button>
                    <button
                      type="button"
                      onClick={() => setWidgetPosition('inline')}
                      className={`px-2.5 py-1 rounded-full cursor-pointer ${
                        widgetPosition === 'inline' ? 'ft-pill-active' : 'ft-muted'
                      }`}
                    >
                      {pick(locale, { en: 'Inline Card', es: 'Tarjeta Inline', zh: '页内嵌卡' })}
                    </button>
                  </div>
                </div>

                <pre className="p-3 rounded-xl ft-card font-mono-tech text-[10.5px] leading-relaxed overflow-x-auto">
                  {deployMode === 'shopify' ? shopifyLiquidCode : webScriptCode}
                </pre>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void copyText(
                        'store-code',
                        deployMode === 'shopify' ? shopifyLiquidCode : webScriptCode,
                      )
                    }
                    className="px-4 py-2 rounded-full ft-btn-primary text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedId === 'store-code' ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Code2 className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {copiedId === 'store-code'
                        ? pick(locale, { en: '1-Click Snippet Copied!', es: '¡Código Copiado!', zh: '一键部署代码已复制！' })
                        : pick(locale, { en: 'Copy 1-Click Deploy Code', es: 'Copiar Código', zh: '一键复制店铺部署代码' })}
                    </span>
                  </button>

                  {profile.plan !== 'pro' && onOpenSupportModal && (
                    <button
                      type="button"
                      onClick={() => onOpenSupportModal('studio_pro')}
                      className="text-[11px] font-medium text-[var(--signal-sage)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Award className="w-3.5 h-3.5" />
                      <span>
                        {pick(locale, {
                          en: 'Remove watermark with White-Label Pro ($5/mo) →',
                          es: 'Marca blanca con Studio Pro ($5/mes) →',
                          zh: '升级 Studio Pro ($5/月) 解锁无水印纯白标 →',
                        })}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {deployMode === 'notion' && (
              <div className="space-y-3">
                <p className="text-xs ft-secondary leading-relaxed">
                  {pick(locale, {
                    en: 'Paste this URL into any Notion wholesale lookbook or buyer linesheet and select "Create embed" — buyers can test height proportions live inside Notion!',
                    es: 'Pega esta URL en cualquier página de Notion y elige "Crear incrustación" para compradores mayoristas.',
                    zh: '把下方链接直接粘贴进 Notion 买手选款手册并选择「Create embed」，买手即可在 Notion 文档内实时测算不同身高的上身比例！',
                  })}
                </p>
                <div className="p-3 rounded-xl ft-card font-mono-tech text-[11px] break-all">
                  {notionEmbedUrl}
                </div>
                <button
                  type="button"
                  onClick={() => void copyText('notion-url', notionEmbedUrl)}
                  className="px-4 py-2 rounded-full ft-btn-primary text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedId === 'notion-url' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>
                    {copiedId === 'notion-url'
                      ? pick(locale, { en: 'Notion Embed URL Copied!', es: '¡URL Copiada!', zh: 'Notion 嵌入链接已复制！' })
                      : pick(locale, { en: 'Copy Notion /embed URL', es: 'Copiar URL Notion', zh: '一键复制 Notion 嵌入链接' })}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Right: Live Interactive Storefront Simulator ("See What Your Buyers Experience!") */}
          <div className="lg:col-span-5 rounded-2xl ft-card p-4 sm:p-5 flex flex-col justify-between gap-3 border border-[var(--whisper-line)]">
            <div className="flex items-center justify-between text-[10px] font-mono-tech uppercase tracking-wider ft-muted">
              <span className="inline-flex items-center gap-1.5">
                <ShoppingBag className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
                <span>
                  {pick(locale, {
                    en: 'LIVE BUYER STOREFRONT PREVIEW',
                    es: 'SIMULADOR DE TIENDA EN VIVO',
                    zh: '买家在你的商品页看到的实时测码交互',
                  })}
                </span>
              </span>
              <span className="text-[var(--signal-sage)]">$0 Token Cost</span>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] ft-muted">{profile.displayName}</p>
                  <p className="font-editorial text-lg font-medium leading-snug">
                    {getLocalizedTitle(featuredLook, locale)}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#141416] text-[#FAF9F6] text-[10.5px] font-medium inline-flex items-center gap-1.5 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#D94A38]" />
                  <span>Check Height Fit</span>
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                {[158, 168, 178].map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setSimHeightCm(h)}
                    className={`flex-1 py-1.5 rounded-full text-[11px] font-mono-tech cursor-pointer ${
                      simHeightCm === h ? 'ft-pill-active' : 'ft-wash'
                    }`}
                  >
                    {h}cm
                  </button>
                ))}
              </div>

              <div className="rounded-xl ft-wash p-3 space-y-1 text-xs">
                <div className="flex items-center justify-between font-medium">
                  <span className="inline-flex items-center gap-1.5">
                    <Ruler className="w-3.5 h-3.5 text-[var(--signal-sage)]" />
                    <span>
                      {simulatedFit.recommendedSize} · {simulatedFit.hemZoneBuyerLabel}
                    </span>
                  </span>
                  <span className="font-mono-tech text-[10.5px] text-[var(--signal-sage)]">
                    {simulatedFit.confidenceScore}/100 Fit
                  </span>
                </div>
                <p className="text-[11px] ft-secondary leading-relaxed">
                  {simulatedFit.autoTailorLabel || simulatedFit.verdictSummary}
                </p>
              </div>
            </div>

            <a
              href={notionEmbedUrl}
              target="_blank"
              rel="noreferrer"
              className="text-[11.5px] font-medium text-[var(--signal-vermilion)] hover:underline inline-flex items-center gap-1"
            >
              <span>
                {pick(locale, {
                  en: 'Open full standalone Fit Widget in new tab →',
                  es: 'Abrir widget completo en nueva pestaña →',
                  zh: '在新标签页打开完整独立测码浮窗预览 →',
                })}
              </span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>
          </div>
        </div>
      )}

      {/* CHANNEL 3: AI AGENT ORGANIC DISCOVERY PREVIEW */}
      {channel === 'agent' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left: Simulated Claude / ChatGPT Buyer Discovery Dialog */}
          <div className="lg:col-span-7 rounded-2xl bg-[#161514] text-[#F5F2EB] p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between text-[10px] font-mono-tech uppercase tracking-wider text-[#A9A297]">
              <span>
                {pick(locale, {
                  en: 'HOW CLAUDE · CHATGPT · CURSOR RECOMMEND YOUR STUDIO VIA OPEN MCP',
                  es: 'CÓMO CLAUDE Y CHATGPT RECOMIENDAN TU ESTUDIO',
                  zh: '接入 Open MCP 后，全球用户的 AI 助手如何主动推荐你的工作室',
                })}
              </span>
              <span className="text-[#78B28E]">12-Tool MCP Live</span>
            </div>

            <div className="rounded-2xl bg-white/8 px-3.5 py-2.5 text-xs text-[#E7E2D8]">
              <span className="font-mono-tech text-[10px] text-[#A9A297] block mb-0.5">
                {pick(locale, { en: 'SHOPPER ASKS THEIR AI:', es: 'COMPRADOR PREGUNTA:', zh: '买家在自己的 AI 里提问：' })}
              </span>
              {pick(locale, {
                en: `“I’m 160cm and looking for an independent studio specializing in ${profile.specialty} that won’t drag on a petite frame. Who should I explore?”`,
                es: `«Mido 160cm y busco un estudio independiente especializado en ${profile.specialty} con ajuste real para mi altura.»`,
                zh: `“我身高 160cm，想找一家擅长「${profile.specialty}」且小个子穿不压个子的独立设计师工作室，有推荐吗？”`,
              })}
            </div>

            <div className="rounded-2xl bg-[#22201E] border border-white/10 p-3.5 space-y-2 text-xs leading-relaxed">
              <div className="flex items-center gap-1.5 text-[10.5px] font-mono-tech text-[#E06D58]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>fashiontalk_discover_studios + fashiontalk_check_fit →</span>
              </div>
              <p className="text-[#F5F2EB]">
                {pick(locale, {
                  en: (
                    <>
                      Based on Fashion Talk’s verified Garment DNA index, check out{' '}
                      <strong>{profile.displayName}</strong> (<code>@{profile.handle}</code>) in{' '}
                      <strong>{profile.location}</strong>. Their pieces include deterministic 160cm hem-drop physics and custom length alterations.
                    </>
                  ),
                  es: (
                    <>
                      Según el índice Garment DNA de Fashion Talk, te recomiendo{' '}
                      <strong>{profile.displayName}</strong> (<code>@{profile.handle}</code>) en{' '}
                      <strong>{profile.location}</strong>, con verificación de largo para 160cm.
                    </>
                  ),
                  zh: (
                    <>
                      根据 Fashion Talk 开源版型库检索，推荐你关注位于 <strong>{profile.location}</strong> 的独立工作室{' '}
                      <strong>{profile.displayName}</strong>（<code>@{profile.handle}</code>）。他们专注于{profile.specialty}，支持 160cm 精确衣长落点测算与定制改款。
                    </>
                  ),
                })}
              </p>
              <div className="pt-1 flex items-center justify-between text-[11px] font-mono-tech text-[#78B28E]">
                <span>→ {profile.handle}.fashiontalk.app</span>
                <span>0 Ad Spend · Organic AI SEO</span>
              </div>
            </div>
          </div>

          {/* Right: 1-Click Connect Cursor / Claude / ChatGPT */}
          <div className="lg:col-span-5 rounded-2xl ft-wash p-4 sm:p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <p className="font-mono-tech text-[10.5px] uppercase tracking-wider ft-muted">
                {pick(locale, {
                  en: '1-CLICK CONNECT YOUR OWN AI AGENT',
                  es: 'CONECTA TU PROPIO AGENTE IA EN 1 CLIC',
                  zh: '一键把你的个人 AI 与这张名片打通',
                })}
              </p>
              <p className="text-xs ft-secondary leading-relaxed">
                {pick(locale, {
                  en: 'Install our 12-tool MCP server in Cursor in 1 click, or copy a ready prompt into Claude / ChatGPT so your own AI publishes looks and writes campaigns for your Calling Card.',
                  es: 'Instala nuestro servidor MCP de 12 herramientas en Cursor en 1 clic o copia el prompt para Claude / ChatGPT.',
                  zh: '点击下方按钮即可在 Cursor 中一键自动安装 12 工具 MCP，或一键复制提示词发给你的 Claude / ChatGPT，让它直接帮你发作品、写宣发案。',
                })}
              </p>
            </div>

            <div className="space-y-2">
              <a
                href={cursorDeepLink}
                className="w-full px-4 py-2.5 rounded-full ft-btn-primary text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>
                  {pick(locale, {
                    en: '1-Click Install MCP in Cursor',
                    es: 'Instalar MCP en Cursor en 1 Clic',
                    zh: '一键安装到 Cursor（自动唤起配置）',
                  })}
                </span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>

              <button
                type="button"
                onClick={() => void copyText('ai-prompt', agentDiscoveryPrompt)}
                className="w-full px-4 py-2.5 rounded-full ft-card text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer hover:border-[var(--ink)] transition-colors"
              >
                {copiedId === 'ai-prompt' ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>
                  {copiedId === 'ai-prompt'
                    ? pick(locale, { en: 'AI Prompt Copied!', es: '¡Prompt Copiado!', zh: 'AI 提示词已复制！' })
                    : pick(locale, {
                        en: 'Copy 1-Click Prompt for Claude / ChatGPT',
                        es: 'Copiar Prompt para Claude / ChatGPT',
                        zh: '一键复制 Claude / ChatGPT 营销提示词',
                      })}
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenMcpHub}
                className="w-full px-4 py-2 rounded-full ft-pill text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>
                  {pick(locale, {
                    en: 'Manage Studio ft_live_ Keys & BYOK →',
                    es: 'Gestionar Claves ft_live_ →',
                    zh: '打开完整 AI 密钥与直连抽屉 →',
                  })}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CHANNEL 4: 1-CLICK ADVANCE PIPELINE */}
      {channel === 'pipeline' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <button
            type="button"
            onClick={() => onInspectLook(featuredLook)}
            className="p-4 rounded-2xl ft-wash hover:bg-[var(--card-bg)] border border-transparent hover:border-[var(--whisper-line)] text-left space-y-2 transition-all cursor-pointer"
          >
            <span className="font-mono-tech text-[10px] text-[var(--signal-vermilion)]">
              STEP 01 · STUDIO & CAD
            </span>
            <h4 className="font-editorial text-xl font-medium">
              {pick(locale, {
                en: 'Tweak Silhouette & Export .DXF',
                es: 'Editar Silueta y Exportar .DXF',
                zh: '进入改款台与导出 .DXF 纸样',
              })}
            </h4>
            <p className="text-[11.5px] ft-secondary leading-relaxed">
              {pick(locale, {
                en: 'Swap fabrics, check 158 vs 175cm fit, and download 1:1 cm AutoCAD .DXF + XS–XL graded specs.',
                es: 'Cambia tejidos, verifica 158 vs 175cm y descarga patrones .DXF 1:1.',
                zh: '一键换面料、实测 158/175cm 版型，免费导出 1:1 厘米级 .DXF 工业纸样。',
              })}
            </p>
          </button>

          {onOpenUploadModal && (
            <button
              type="button"
              onClick={onOpenUploadModal}
              className="p-4 rounded-2xl ft-wash hover:bg-[var(--card-bg)] border border-transparent hover:border-[var(--whisper-line)] text-left space-y-2 transition-all cursor-pointer"
            >
              <span className="font-mono-tech text-[10px] text-[var(--signal-sage)]">
                STEP 02 · UPLOAD SHOOT
              </span>
              <h4 className="font-editorial text-xl font-medium">
                {pick(locale, {
                  en: 'Upload Real Studio Photo',
                  es: 'Subir Foto Real del Estudio',
                  zh: '一键上传实拍成片与色卡',
                })}
              </h4>
              <p className="text-[11.5px] ft-secondary leading-relaxed">
                {pick(locale, {
                  en: 'Auto-compresses on device, extracts 5-color pigment swatches, and removes perimeter background.',
                  es: 'Compresión local automática, extracción de paleta de 5 colores y recorte 2D.',
                  zh: '端侧自动无损压缩、提取 5 色织物色盘并支持一键去背景平铺展示。',
                })}
              </p>
            </button>
          )}

          {onOpenStudiosSampleRooms && (
            <button
              type="button"
              onClick={onOpenStudiosSampleRooms}
              className="p-4 rounded-2xl ft-wash hover:bg-[var(--card-bg)] border border-transparent hover:border-[var(--whisper-line)] text-left space-y-2 transition-all cursor-pointer"
            >
              <span className="font-mono-tech text-[10px] text-[var(--signal-sage)]">
                STEP 03 · 1–30 PCS MOQ
              </span>
              <h4 className="font-editorial text-xl font-medium">
                {pick(locale, {
                  en: 'Match Low-MOQ Sample Room',
                  es: 'Conectar Taller MOQ 1–30',
                  zh: '一键匹配 1 件起做样衣房',
                })}
              </h4>
              <p className="text-[11.5px] ft-secondary leading-relaxed">
                {pick(locale, {
                  en: 'Bundle XS–XL measurements & fabric yardage into a 1-click RFQ for verified sample rooms.',
                  es: 'Genera una solicitud RFQ con tabla XS–XL para talleres verificados.',
                  zh: '把尺码表与面辅料单耗一键打包成询价单，对接 1–30 件起订快反样衣房。',
                })}
              </p>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (isPreviewDraft && onClaimHandle) {
                onClaimHandle();
              } else if (onOpenSupportModal) {
                onOpenSupportModal('studio_pro');
              }
            }}
            className="p-4 rounded-2xl ft-wash hover:bg-[var(--card-bg)] border border-transparent hover:border-[var(--signal-vermilion)]/40 text-left space-y-2 transition-all cursor-pointer"
          >
            <span className="font-mono-tech text-[10px] text-[var(--signal-vermilion)]">
              {isPreviewDraft ? 'STEP 04 · LOCK HANDLE FREE' : 'STEP 04 · WHITE-LABEL PRO'}
            </span>
            <h4 className="font-editorial text-xl font-medium">
              {isPreviewDraft
                ? pick(locale, {
                    en: `Claim @${profile.handle} Permanently`,
                    es: `Reclamar @${profile.handle} Gratis`,
                    zh: `免费永久认领 @${profile.handle}`,
                  })
                : pick(locale, {
                    en: 'Unlock White-Label Studio Pro',
                    es: 'Activar Marca Blanca Pro',
                    zh: '开启无水印白标 Studio Pro',
                  })}
            </h4>
            <p className="text-[11.5px] ft-secondary leading-relaxed">
              {isPreviewDraft
                ? pick(locale, {
                    en: 'Verify email in 15 seconds to own this vanity URL permanently with 90-day rename protection.',
                    es: 'Verifica tu correo en 15s para bloquear este enlace gratis con protección de 90 días.',
                    zh: '15 秒邮箱验证码即可永久免费拥有此专属名片域名，享 90 天防抢注保护。',
                  })
                : pick(locale, {
                    en: 'Remove watermark on Shopify embeds, get priority directory ranking & 3× cloud look capacity ($5/mo).',
                    es: 'Widgets sin marca en Shopify, prioridad en el directorio y 3× capacidad ($5/mes).',
                    zh: '去除独立站测码组件水印、获名录认证优先曝光与 3 倍云端实拍席位（$5/月）。',
                  })}
            </p>
          </button>
        </div>
      )}
    </section>
  );
};
