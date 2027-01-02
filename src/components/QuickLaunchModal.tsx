import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  Camera,
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  Globe,
  IdCard,
  Loader2,
  MessageCircle,
  QrCode,
  RotateCcw,
  Ruler,
  Share2,
  Sparkles,
  Store,
  Wand2,
  X,
} from 'lucide-react';
import { ENV_CONFIG } from '../config/creator';
import { pick } from '../data/i18n';
import { getLocalizedTitle } from '../data/lookLocalization';
import { SEED_GALLERY } from '../data/seedGallery';
import { buildUniversalAiToolBrief } from '../engine/aiUrlBridge';
import {
  buildAiPromoteMyCardBrief,
  buildCardMarkdownDossierUrl,
  buildExternalAiPromoLaunchUrls,
  buildStudioBioCopy,
  buildStudioLineSheetPostCopy,
  buildWhatsAppDirectChatUrl,
  buildWhatsAppShareCardUrl,
  buildXShareCardUrl,
  BUYER_FIT_QUICK_LENGTHS_CM,
  BuyerFitQuickCategory,
  CALLING_CARD_MOTIFS,
  CALLING_CARD_THEME_ORDER,
  CALLING_CARD_THEMES,
  formatWhatsAppDisplay,
  formatWhatsAppInputValue,
  replaceWhatsAppCountryPrefix,
  resolveOfferingLabel,
  sanitizeCardOfferings,
  sanitizeStudioRackItems,
  STUDIO_CRAFT_RACK_PRESETS,
  STUDIO_HIGHLIGHT_BADGES,
  StudioRackItem,
} from '../engine/callingCardKit';
import {
  applyOneTapStudioExample,
  applyStudioCraftSelection,
  buildCompactCardShareUrl,
  buildCursorOneClickMcpDeepLink,
  buildDirectBuyerDmFitKit,
  buildShopifyCustomLiquidSnippet,
  clearCardDraftSafe,
  composeZeroTypingStudioCopy,
  createCleanZeroTypingStudioDraft,
  derivePreviewHandle,
  draftToDesignerProfile,
  loadCardDraftSafe,
  ONE_TAP_STUDIO_EXAMPLES,
  saveCardDraftSafe,
  STUDIO_CITY_CHIPS,
  STUDIO_CRAFT_CHIPS,
  StudioCardPreviewDraft,
  WHATSAPP_COUNTRY_PREFIXES,
} from '../engine/cardPreviewCodec';
import { copyTextSafe, triggerBlobDownload } from '../engine/nativeShare';
import type { QuickstartTab } from '../engine/routeResolver';
import { resolveArtDirectionVisual } from '../engine/visualDirector';
import { useEscapeKey } from '../hooks/useEscapeKey';
import {
  AuthSessionState,
  CallingCardMotif,
  CallingCardTheme,
  Locale,
} from '../types/fashion';
import { GarmentImage } from './GarmentImage';
import { HandleAvailabilityBar } from './HandleAvailabilityBar';

const StudioQrPassModal = lazy(() => import('./StudioQrPassModal'));

export type QuickUseScenario = 'petite-fit' | 'fabric-remix' | 'dxf-cad' | 'sample-room';

interface QuickLaunchModalProps {
  open: boolean;
  initialTab?: QuickstartTab;
  initialLookSlug?: string;
  locale: Locale;
  authSession: AuthSessionState | null;
  sessionToken?: string | null;
  onOpenPreviewCard: (draft: StudioCardPreviewDraft, copiedAlready?: boolean) => void;
  onRunQuickScenario: (scenario: QuickUseScenario) => void;
  onOpenAgentDrawer: () => void;
  onClose: () => void;
}

const MOTIF_IDS: readonly CallingCardMotif[] = ['ribbon', 'shears', 'sparkle', 'monogram'];

export const QuickLaunchModal: React.FC<QuickLaunchModalProps> = ({
  open,
  initialTab = 'preview',
  initialLookSlug,
  locale,
  authSession,
  sessionToken,
  onOpenPreviewCard,
  onRunQuickScenario,
  onOpenAgentDrawer,
  onClose,
}) => {
  const [tab, setTab] = useState<QuickstartTab>(initialTab);
  const [persistedInit] = useState(() => (!authSession?.user ? loadCardDraftSafe() : null));
  const [selectedCraftId, setSelectedCraftId] = useState<string>(
    () => persistedInit?.draft.craftId || 'silk-bridal',
  );
  const [nameInput, setNameInput] = useState<string>(
    () => authSession?.user.displayName ?? persistedInit?.rawNameInput ?? '',
  );
  const [showCustomCityInput, setShowCustomCityInput] = useState<boolean>(false);
  const [showBioEditor, setShowBioEditor] = useState<boolean>(false);
  const [showQrPass, setShowQrPass] = useState<boolean>(false);
  const [buyerFitCat, setBuyerFitCat] = useState<BuyerFitQuickCategory>('dress');
  const [buyerFitCm, setBuyerFitCm] = useState<number>(118);
  const [buyerFitMultiSize, setBuyerFitMultiSize] = useState<boolean>(true);
  const [uploadingPhoto, setUploadingPhoto] = useState<boolean>(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const [draft, setDraft] = useState<StudioCardPreviewDraft>(() => {
    if (authSession?.user) {
      return {
        handle: authSession.user.handle,
        displayName: authSession.user.displayName,
        specialty: authSession.user.specialty,
        location: authSession.user.location,
        bio: authSession.user.bio,
        cardTheme: authSession.user.cardTheme || 'sakura',
        cardMotif: authSession.user.cardMotif || 'ribbon',
        offerings: authSession.user.offerings || ['custom-orders', 'petite-tall', 'whatsapp-fitting'],
        customCoverDataUrl: authSession.user.avatarImageUrl,
        avatarHex: authSession.user.avatarHex || '#B83B5E',
        featuredLookSlug: initialLookSlug || 'ft-004-refracted-crimson-dress',
        whatsapp: authSession.user.whatsapp,
        instagram: authSession.user.instagram,
        website: authSession.user.website,
        availableForWork: authSession.user.availableForWork,
      };
    }
    if (persistedInit?.draft) {
      const hydrated = {
        ...persistedInit.draft,
        ...(persistedInit.draft.whatsapp
          ? { whatsapp: formatWhatsAppInputValue(persistedInit.draft.whatsapp) }
          : {}),
      };
      return initialLookSlug
        ? { ...hydrated, featuredLookSlug: initialLookSlug }
        : hydrated;
    }
    return createCleanZeroTypingStudioDraft({
      displayName: '',
      craftId: 'silk-bridal',
      city: 'Paris',
      locale,
      featuredLookSlug: initialLookSlug,
    });
  });
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (authSession?.user) return;
    saveCardDraftSafe(draft, nameInput);
  }, [authSession?.user, draft, nameInput]);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (initialLookSlug) {
      setDraft((prev) => ({ ...prev, featuredLookSlug: initialLookSlug }));
    }
  }, [initialLookSlug]);

  useEscapeKey(open, onClose);

  const origin =
    typeof window !== 'undefined' && window.location.origin.startsWith('http')
      ? window.location.origin
      : ENV_CONFIG.siteUrl;
  const mcpEndpoint = `${origin.replace(/\/+$/, '')}/api/mcp`;

  const featuredLook = useMemo(
    () => SEED_GALLERY.find((l) => l.slug === draft.featuredLookSlug) ?? SEED_GALLERY[0],
    [draft.featuredLookSlug],
  );
  const featuredVisual = useMemo(() => resolveArtDirectionVisual(featuredLook), [featuredLook]);
  const cardSpec = CALLING_CARD_THEMES[draft.cardTheme] || CALLING_CARD_THEMES.linen;
  const motifSpec = draft.cardMotif ? CALLING_CARD_MOTIFS[draft.cardMotif] : CALLING_CARD_MOTIFS.ribbon;

  const previewShareUrl = useMemo(
    () => buildCompactCardShareUrl(draft, origin, locale),
    [draft, origin, locale],
  );

  const whatsappShareUrl = useMemo(
    () => buildWhatsAppShareCardUrl(draft, previewShareUrl, locale, draft.rackItems),
    [draft, previewShareUrl, locale],
  );

  const dropMenuPostCopy = useMemo(
    () => buildStudioLineSheetPostCopy(draft, previewShareUrl, locale, draft.rackItems),
    [draft, previewShareUrl, locale],
  );

  const xShareUrl = useMemo(
    () => buildXShareCardUrl(draft, previewShareUrl, locale),
    [draft, previewShareUrl, locale],
  );

  const socialBioCopy = useMemo(() => {
    const profile = draftToDesignerProfile(draft);
    const baseBio = buildStudioBioCopy(profile, origin, locale);
    return baseBio.replace(`${origin.replace(/\/+$/, '')}/@${profile.handle}`, previewShareUrl);
  }, [draft, origin, locale, previewShareUrl]);

  const whatsappBuyerPreviewUrl = useMemo(
    () => buildWhatsAppDirectChatUrl(draft.whatsapp, draft.displayName, previewShareUrl, locale),
    [draft.whatsapp, draft.displayName, previewShareUrl, locale],
  );

  const aiConciergePrompt = useMemo(
    () => buildUniversalAiToolBrief(origin, locale),
    [origin, locale],
  );

  const aiPromoteDraftBrief = useMemo(
    () =>
      buildAiPromoteMyCardBrief(
        draftToDesignerProfile(draft),
        previewShareUrl,
        locale,
        draft.rackItems,
      ),
    [draft, previewShareUrl, locale],
  );

  const aiPromoteDraftLaunchers = useMemo(
    () => buildExternalAiPromoLaunchUrls(aiPromoteDraftBrief),
    [aiPromoteDraftBrief],
  );

  const aiDraftMarkdownUrl = useMemo(
    () => buildCardMarkdownDossierUrl(previewShareUrl),
    [previewShareUrl],
  );

  const cursorDeepLink = useMemo(
    () => buildCursorOneClickMcpDeepLink(mcpEndpoint),
    [mcpEndpoint],
  );

  const claudeDesktopJson = useMemo(
    () =>
      JSON.stringify(
        {
          mcpServers: {
            'fashion-talk': {
              url: mcpEndpoint,
            },
          },
        },
        null,
        2,
      ),
    [mcpEndpoint],
  );

  const shopifySnippet = useMemo(
    () =>
      buildShopifyCustomLiquidSnippet(
        {
          handle: draft.handle,
          displayName: draft.displayName,
          plan: authSession?.user.plan || 'free',
        },
        featuredLook.slug,
        origin,
      ),
    [draft.handle, draft.displayName, authSession?.user.plan, featuredLook.slug, origin],
  );

  const dmFitKit = useMemo(
    () =>
      buildDirectBuyerDmFitKit(
        { handle: draft.handle, displayName: draft.displayName, whatsapp: draft.whatsapp },
        featuredLook.slug,
        origin,
        locale,
        {
          category: buyerFitCat,
          garmentLengthCm: buyerFitCm,
          includeSizeMatrix: buyerFitMultiSize,
        },
      ),
    [
      draft.handle,
      draft.displayName,
      draft.whatsapp,
      featuredLook.slug,
      origin,
      locale,
      buyerFitCat,
      buyerFitCm,
      buyerFitMultiSize,
    ],
  );

  if (!open) return null;

  const copyText = async (key: string, text: string) => {
    const ok = await copyTextSafe(text);
    if (ok) {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2200);
    }
  };

  const handleResetDraft = () => {
    clearCardDraftSafe();
    setNameInput('');
    setSelectedCraftId('silk-bridal');
    setShowCustomCityInput(false);
    setShowBioEditor(false);
    setDraft(
      createCleanZeroTypingStudioDraft({
        displayName: '',
        craftId: 'silk-bridal',
        city: 'Paris',
        locale,
        featuredLookSlug: initialLookSlug,
      }),
    );
  };

  const handleNameChange = (rawVal: string) => {
    setNameInput(rawVal);
    setDraft((prev) => {
      const fallbackLabel = pick(locale, {
        en: 'Your Studio',
        es: 'Tu Estudio',
        zh: '我的独立工作室',
      });
      const effectiveName = rawVal.trim() || fallbackLabel;
      const composed = composeZeroTypingStudioCopy(
        selectedCraftId,
        rawVal.trim(),
        prev.location,
        locale,
      );
      return {
        ...prev,
        displayName: effectiveName,
        handle: derivePreviewHandle(rawVal.trim(), 'my_atelier'),
        bio: showBioEditor ? prev.bio : composed.bio,
      };
    });
  };

  const applyCraftChip = (chipId: string, nextNameOverride?: string, nextCityOverride?: string) => {
    setSelectedCraftId(chipId);
    setDraft((prev) =>
      applyStudioCraftSelection(prev, chipId, locale, {
        rawNameOverride: nextNameOverride !== undefined ? nextNameOverride : nameInput.trim(),
        cityOverride: nextCityOverride,
        preserveCustomBio: showBioEditor,
        initialLookSlug,
      }),
    );
  };

  const applyCityChip = (city: string) => {
    setDraft((prev) => {
      const composed = composeZeroTypingStudioCopy(
        selectedCraftId,
        nameInput.trim(),
        city,
        locale,
      );
      return {
        ...prev,
        location: city,
        bio: showBioEditor ? prev.bio : composed.bio,
      };
    });
  };

  const toggleOfferingBadge = (badgeId: string) => {
    setDraft((prev) => {
      const current = prev.offerings ?? [];
      const exists = current.includes(badgeId);
      const next = exists
        ? current.filter((x) => x !== badgeId)
        : current.length >= 4
          ? [...current.slice(1), badgeId]
          : [...current, badgeId];
      return {
        ...prev,
        offerings: sanitizeCardOfferings(next) ?? [],
      };
    });
  };

  const applyWhatsAppPrefix = (prefix: string) => {
    setDraft((prev) => ({
      ...prev,
      whatsapp: replaceWhatsAppCountryPrefix(prev.whatsapp, prefix),
    }));
  };

  const handleLocalCoverUpload = async (file?: File) => {
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const { optimizeAvatarPhotoFile } = await import('../engine/imageOptimizer');
      const optimized = await optimizeAvatarPhotoFile(file);
      setDraft((prev) => ({
        ...prev,
        customCoverDataUrl: optimized.dataUrl,
        avatarHex: optimized.extractedPalette[0]?.hex || prev.avatarHex,
      }));
    } catch {
      // ignore invalid file
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${draft.displayName} · Digital Studio Card`,
          text: `${draft.displayName} — ${draft.specialty} (${draft.location})`,
          url: previewShareUrl,
        });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    await copyText('preview-only', previewShareUrl);
  };

  const handleDownloadClaudeJson = () => {
    triggerBlobDownload(
      claudeDesktopJson,
      'application/json;charset=utf-8',
      'claude_desktop_config.json',
    );
  };

  const coverPreviewSrc = draft.customCoverDataUrl || featuredVisual.imageUrl;

  return createPortal(
    <div
      className="fixed inset-0 z-[80] bg-[#141312]/48 backdrop-blur-[6px] flex items-end sm:items-center justify-center sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Studio Card Decorator & Web AI Tool Guide"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] bg-[var(--canvas)] text-[var(--ink)] shadow-2xl border border-[var(--whisper-line)] p-5 sm:p-7 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-5 animate-page-enter"
      >
        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            void handleLocalCoverUpload(e.target.files?.[0]);
            e.target.value = '';
          }}
        />

        <div className="sm:hidden w-10 h-1 rounded-full bg-[var(--ink)]/15 mx-auto -mt-1" />

        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-0.5">
            <span className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[var(--signal-vermilion)]">
              {pick(locale, {
                en: 'ZERO-SIGNUP STUDIO CARD & WEB AI TOOL',
                es: 'TARJETA DIGITAL Y HERRAMIENTA WEB IA',
                zh: '免注册工作室数字名片 · 全 AI 可调用网页工具',
              })}
            </span>
            <h2 className="font-couture text-2xl sm:text-3xl font-medium leading-tight">
              {tab === 'preview'
                ? pick(locale, {
                    en: 'Decorate Your Studio Card in 10 Seconds',
                    es: 'Decora Tu Tarjeta de Estudio en 10 Segundos',
                    zh: '点选标签 10 秒装扮名片 · 直接拿链接发 WhatsApp',
                  })
                : tab === 'deploy'
                  ? pick(locale, {
                      en: 'Let ChatGPT, Claude or Any AI Do It for You',
                      es: 'Deja que ChatGPT, Claude o Tu IA lo Haga por Ti',
                      zh: '懒得自己点？复制一句话交给你的 ChatGPT / Claude / 豆包',
                    })
                  : pick(locale, {
                      en: '1-Tap Fashion Templates',
                      es: 'Plantillas en 1 Clic',
                      zh: '一键体验时尚工具模板',
                    })}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full ft-wash flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 3 Clear Human-Language Tabs */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl ft-wash">
          {(
            [
              {
                id: 'preview' as const,
                icon: IdCard,
                en: 'My Studio Card',
                es: 'Mi Tarjeta',
                zh: '装扮数字名片',
              },
              {
                id: 'deploy' as const,
                icon: Wand2,
                en: 'Let My AI Do It',
                es: 'Usar con Mi IA',
                zh: '交给我的 AI 做',
              },
              {
                id: 'use' as const,
                icon: Sparkles,
                en: 'Quick Demos',
                es: 'Ejemplos 1-Clic',
                zh: '一键示例',
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-3 py-2.5 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                  active
                    ? 'bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)] font-semibold shadow-xs'
                    : 'ft-secondary hover:text-[var(--ink)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{pick(locale, { en: item.en, es: item.es, zh: item.zh })}</span>
              </button>
            );
          })}
        </div>

        {/* =============================================================== */}
        {/* TAB 1: 10-SECOND ZERO-TYPING CALLING CARD DECORATOR & WHATSAPP  */}
        {/* =============================================================== */}
        {tab === 'preview' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 7 Cols: Tap-to-Decorate Controls */}
            <div className="lg:col-span-7 space-y-3.5">
              {/* Optional 1-Tap Demo Fill Bar (Zero Typing Even to Test!) */}
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="ft-muted">
                  {pick(locale, {
                    en: '1-tap sample:',
                    es: 'Ejemplo 1-toque:',
                    zh: '免打字试填示例：',
                  })}
                </span>
                {ONE_TAP_STUDIO_EXAMPLES.map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => {
                      setNameInput(ex.name);
                      setSelectedCraftId(ex.craftId);
                      setDraft((prev) => applyOneTapStudioExample(prev, ex, locale));
                    }}
                    className="px-2.5 py-0.5 rounded-full ft-wash hover:bg-[var(--ink)]/10 font-medium cursor-pointer"
                  >
                    {pick(locale, { en: ex.labelEn, es: ex.labelEs, zh: ex.labelZh })}
                  </button>
                ))}
                {(nameInput.trim() || draft.whatsapp || draft.instagram || draft.customCoverDataUrl) && (
                  <button
                    type="button"
                    onClick={handleResetDraft}
                    className="px-2 py-0.5 rounded-full ft-wash hover:bg-[var(--signal-vermilion)]/15 text-[var(--signal-vermilion)] inline-flex items-center gap-1 cursor-pointer ml-auto"
                  >
                    <RotateCcw className="w-2.5 h-2.5" />
                    <span>{pick(locale, { en: 'Reset', es: 'Reiniciar', zh: '重置' })}</span>
                  </button>
                )}
              </div>

              {/* Step 1: Studio Name + Optional WhatsApp & Instagram (Clean, Zero Leaked Presets!) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="space-y-1">
                  <span className="text-[10.5px] font-medium ft-secondary block">
                    {pick(locale, {
                      en: '1. Studio / Your Name',
                      es: '1. Nombre del Estudio',
                      zh: '1. 工作室 / 你的名字',
                    })}
                  </span>
                  <div className="relative flex items-center">
                    <input
                      type="text"
                      value={nameInput}
                      onChange={(e) => handleNameChange(e.target.value)}
                      placeholder={pick(locale, {
                        en: 'e.g. Maison Luna',
                        es: 'ej. Maison Luna',
                        zh: '如：云织工坊 / Luna',
                      })}
                      aria-label="Studio or Designer Name"
                      className="w-full rounded-xl ft-card pl-3 pr-7 py-2 text-xs font-medium focus:outline-none"
                    />
                    {nameInput && (
                      <button
                        type="button"
                        onClick={() => handleNameChange('')}
                        aria-label="Clear studio name"
                        className="absolute right-2 w-4 h-4 rounded-full ft-wash flex items-center justify-center text-[10px] ft-muted hover:text-[var(--ink)] cursor-pointer"
                      >
                        ×
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-[10.5px] font-medium text-[#1E7E48] block">
                    {pick(locale, {
                      en: 'WhatsApp (Optional)',
                      es: 'WhatsApp (Opcional)',
                      zh: 'WhatsApp 手机（选填）',
                    })}
                  </span>
                  <input
                    type="tel"
                    value={draft.whatsapp || ''}
                    onChange={(e) => setDraft((prev) => ({ ...prev, whatsapp: e.target.value }))}
                    placeholder="+33 6 12 34 56 78"
                    aria-label="WhatsApp phone number"
                    className="w-full rounded-xl ft-card px-3 py-2 text-xs focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <span className="text-[10.5px] font-medium ft-secondary block">
                    {pick(locale, {
                      en: 'Instagram (Optional)',
                      es: 'Instagram (Opcional)',
                      zh: 'Instagram（选填）',
                    })}
                  </span>
                  <input
                    type="text"
                    value={draft.instagram || ''}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        instagram: e.target.value.replace(/^@+/, '').trim() || undefined,
                      }))
                    }
                    placeholder="@your.studio"
                    aria-label="Instagram handle"
                    className="w-full rounded-xl ft-card px-3 py-2 text-xs focus:outline-none"
                  />
                </div>
              </div>

              {/* 1-Tap WhatsApp Country Code Chips (Eliminates Mobile Symbol-Keyboard Hunting!) */}
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar text-[10.5px]">
                <span className="text-[#1E7E48] font-medium shrink-0 mr-0.5">
                  {pick(locale, { en: 'WhatsApp code:', es: 'Prefijo:', zh: '区号快选:' })}
                </span>
                {WHATSAPP_COUNTRY_PREFIXES.map((p) => (
                  <button
                    key={p.code}
                    type="button"
                    onClick={() => applyWhatsAppPrefix(p.code)}
                    className="px-2 py-0.5 rounded-full ft-wash hover:bg-[#1E7E48]/15 font-mono-tech shrink-0 cursor-pointer"
                  >
                    {p.code}
                  </button>
                ))}
              </div>

              {nameInput.trim().length > 0 && (
                <HandleAvailabilityBar
                  handle={draft.handle}
                  sessionToken={sessionToken}
                  locale={locale}
                  isPreviewContext={true}
                  onSelectSuggestion={(sug) => setDraft((prev) => ({ ...prev, handle: sug }))}
                />
              )}

              {/* Step 2: Tap Your Style (Auto-writes Specialty, Bio & Highlights — Zero Typing!) */}
              <div className="space-y-1.5">
                <span className="text-[10.5px] font-medium ft-secondary block">
                  {pick(locale, {
                    en: '2. Tap Your Style (Auto-writes your studio bio — zero typing):',
                    es: '2. Toca Tu Estilo (Escribe tu bio automáticamente):',
                    zh: '2. 点选主打风格（免打字自动写好三语名片介绍）：',
                  })}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {STUDIO_CRAFT_CHIPS.map((chip) => {
                    const active = selectedCraftId === chip.id;
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() => applyCraftChip(chip.id)}
                        className={`px-3 py-1.5 rounded-full text-[11.5px] cursor-pointer transition-all ${
                          active ? 'ft-btn-primary font-medium' : 'ft-pill'
                        }`}
                      >
                        {pick(locale, {
                          en: chip.labelEn,
                          es: chip.labelEs,
                          zh: chip.labelZh,
                        })}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 3: Tap Your City (Clean Chips — Custom Box Only Opens If "+ Other" Tapped) */}
              <div className="space-y-1.5">
                <span className="text-[10.5px] font-medium ft-secondary block">
                  {pick(locale, {
                    en: '3. Tap City:',
                    es: '3. Elige Ciudad:',
                    zh: '3. 点选所在城市：',
                  })}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {STUDIO_CITY_CHIPS.map((city) => {
                    const active = draft.location === city && !showCustomCityInput;
                    return (
                      <button
                        key={city}
                        type="button"
                        onClick={() => {
                          setShowCustomCityInput(false);
                          applyCityChip(city);
                        }}
                        className={`px-2.5 py-1 rounded-full text-[11px] cursor-pointer ${
                          active ? 'ft-pill-active font-medium' : 'ft-pill'
                        }`}
                      >
                        {city}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setShowCustomCityInput((v) => !v)}
                    className={`px-2.5 py-1 rounded-full text-[11px] cursor-pointer ${
                      showCustomCityInput ? 'ft-pill-active font-medium' : 'ft-wash ft-secondary'
                    }`}
                  >
                    {pick(locale, { en: '+ Other', es: '+ Otra', zh: '+ 其他城市' })}
                  </button>
                  {showCustomCityInput && (
                    <input
                      type="text"
                      value={draft.location}
                      onChange={(e) => applyCityChip(e.target.value)}
                      placeholder={pick(locale, { en: 'Your city', es: 'Tu ciudad', zh: '输入城市' })}
                      aria-label="Custom city"
                      className="w-28 rounded-full ft-card px-3 py-1 text-[11px] focus:outline-none"
                    />
                  )}
                </div>
              </div>

              {/* Step 4: Decorate Card Theme, Crest, Highlight Badges & Your Own Photo */}
              <div className="p-3.5 rounded-2xl ft-wash space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-medium">
                    {pick(locale, {
                      en: '4. Decorate Theme, Crest, Highlights & Cover Photo:',
                      es: '4. Decora Color, Insignia, Servicios y Foto:',
                      zh: '4. 装扮名片材质、徽章、服务标签与你自己的作品封面：',
                    })}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowBioEditor((v) => !v)}
                    className="text-[11px] text-[var(--signal-vermilion)] hover:underline cursor-pointer"
                  >
                    {showBioEditor
                      ? pick(locale, { en: 'Hide Bio Text', es: 'Ocultar Bio', zh: '收起文案微调' })
                      : pick(locale, { en: 'Edit Bio Words', es: 'Editar Bio', zh: '微调简介文字' })}
                  </button>
                </div>

                {/* 5 Card Themes */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {CALLING_CARD_THEME_ORDER.map((tid: CallingCardTheme) => {
                    const spec = CALLING_CARD_THEMES[tid];
                    const active = draft.cardTheme === tid;
                    return (
                      <button
                        key={tid}
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, cardTheme: tid }))}
                        className={`px-2.5 py-1 rounded-full text-[11px] inline-flex items-center gap-1.5 cursor-pointer ${
                          active ? 'ft-btn-primary font-medium' : 'ft-card ft-secondary'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full ring-1 ring-black/20 shrink-0"
                          style={{ backgroundColor: spec.bg }}
                        />
                        <span>
                          {pick(locale, {
                            en: spec.shortEn,
                            es: spec.shortEs,
                            zh: spec.shortZh,
                          })}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* 4 Decorative Crest Stickers */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {MOTIF_IDS.map((mid) => {
                    const mSpec = CALLING_CARD_MOTIFS[mid];
                    const active = (draft.cardMotif || 'ribbon') === mid;
                    return (
                      <button
                        key={mid}
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, cardMotif: mid }))}
                        className={`px-2.5 py-1 rounded-full text-[11px] cursor-pointer ${
                          active ? 'ft-pill-active font-medium' : 'ft-card ft-secondary'
                        }`}
                      >
                        {mSpec.symbol}{' '}
                        {pick(locale, {
                          en: mSpec.labelEn,
                          es: mSpec.labelEs,
                          zh: mSpec.labelZh,
                        })}
                      </button>
                    );
                  })}
                </div>

                {/* 6 Zero-Typing Studio Service / Highlight Badges */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {STUDIO_HIGHLIGHT_BADGES.map((b) => {
                    const selected = (draft.offerings ?? []).includes(b.id);
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => toggleOfferingBadge(b.id)}
                        className={`px-2.5 py-0.5 rounded-full text-[10.5px] cursor-pointer transition-colors ${
                          selected
                            ? 'bg-[var(--signal-sage)]/16 text-[var(--signal-sage)] font-semibold ring-1 ring-[var(--signal-sage)]/35'
                            : 'ft-card ft-muted hover:text-[var(--ink)]'
                        }`}
                      >
                        {selected ? '✓ ' : '+ '}
                        {pick(locale, {
                          en: b.labelEn,
                          es: b.labelEs,
                          zh: b.labelZh,
                        })}
                      </button>
                    );
                  })}
                </div>

                {/* Cover Photo Picker: Upload Your Own Photo FIRST + 6 Curated Covers */}
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-0.5">
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    disabled={uploadingPhoto}
                    className={`relative px-2.5 h-14 rounded-xl shrink-0 inline-flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer transition-all ${
                      draft.customCoverDataUrl
                        ? 'ring-2 ring-[var(--signal-vermilion)] ft-card'
                        : 'border border-dashed border-[var(--ink)]/25 ft-card hover:border-[var(--signal-vermilion)]'
                    }`}
                  >
                    {uploadingPhoto ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--signal-vermilion)]" />
                    ) : (
                      <Camera className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
                    )}
                    <span>
                      {draft.customCoverDataUrl
                        ? pick(locale, { en: 'My Photo ✓', es: 'Mi Foto ✓', zh: '已传美图 ✓' })
                        : pick(locale, { en: '+ My Photo', es: '+ Mi Foto', zh: '+ 传我的图' })}
                    </span>
                  </button>

                  {SEED_GALLERY.slice(0, 6).map((look) => {
                    const vis = resolveArtDirectionVisual(look);
                    const lookSlug = look.slug || look.id;
                    const active = !draft.customCoverDataUrl && draft.featuredLookSlug === lookSlug;
                    return (
                      <button
                        key={lookSlug}
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            customCoverDataUrl: undefined,
                            featuredLookSlug: lookSlug,
                          }))
                        }
                        className={`relative w-11 h-14 rounded-xl overflow-hidden shrink-0 cursor-pointer transition-transform ${
                          active
                            ? 'ring-2 ring-[var(--signal-vermilion)] scale-105'
                            : 'opacity-75 hover:opacity-100'
                        }`}
                        title={getLocalizedTitle(look, locale)}
                      >
                        <GarmentImage
                          src={vis.thumbnailUrl}
                          fallbackSrc={vis.imageUrl}
                          alt={getLocalizedTitle(look, locale)}
                          primaryHex={look.dna.palette[0]?.hex}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>

                {showBioEditor && (
                  <textarea
                    rows={2}
                    value={draft.bio}
                    onChange={(e) => setDraft((prev) => ({ ...prev, bio: e.target.value }))}
                    className="w-full rounded-xl ft-card px-3 py-2 text-xs leading-relaxed focus:outline-none"
                  />
                )}

                {/* Optional 1-Tap 3-Piece Price & Fit Line-Sheet Rack (Zero Signup Mini-Storefront!) */}
                <div className="pt-1 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => {
                          if (prev.rackItems && prev.rackItems.length > 0) {
                            return { ...prev, rackItems: undefined };
                          }
                          const preset =
                            STUDIO_CRAFT_RACK_PRESETS[selectedCraftId] ??
                            STUDIO_CRAFT_RACK_PRESETS['silk-bridal'];
                          return {
                            ...prev,
                            rackItems: sanitizeStudioRackItems(preset),
                          };
                        })
                      }
                      className={`px-3 py-1.5 rounded-full text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                        draft.rackItems && draft.rackItems.length > 0
                          ? 'ft-pill-active font-semibold'
                          : 'ft-card ft-secondary hover:text-[var(--ink)]'
                      }`}
                    >
                      <Store className="w-3 h-3 text-[var(--signal-vermilion)] shrink-0" />
                      <span>
                        {draft.rackItems && draft.rackItems.length > 0
                          ? pick(locale, {
                              en: `✓ ${draft.rackItems.length}-Piece Price & Fit Rack Active (Tap to Remove)`,
                              es: `✓ Catálogo de ${draft.rackItems.length} Piezas Activo (Quitar)`,
                              zh: `✓ 已附带 ${draft.rackItems.length} 款现货/定制尺码报价架（点击可移除）`,
                            })
                          : pick(locale, {
                              en: '+ Add 3-Piece Price & Fit Line-Sheet (1-Tap, No Store Needed)',
                              es: '+ Añadir Catálogo de 3 Prendas con Largo y Precio (1 Toque)',
                              zh: '+ 一键附上 3 款主打单品衣长与报价架（免开网店直接卖货）',
                            })}
                      </span>
                    </button>

                    {draft.rackItems && draft.rackItems.length > 0 && (
                      <div className="flex items-center gap-1.5">
                        {draft.rackItems.length < 4 && (
                          <button
                            type="button"
                            onClick={() =>
                              setDraft((prev) => {
                                const cur = prev.rackItems ?? [];
                                if (cur.length >= 4) return prev;
                                const nextItem: StudioRackItem = {
                                  title: `Atelier Piece ${cur.length + 1}`,
                                  category: 'dress',
                                  lengthCm: 112,
                                  priceTag: 'Custom',
                                };
                                return {
                                  ...prev,
                                  rackItems: [...cur, nextItem],
                                };
                              })
                            }
                            className="px-2.5 py-1 rounded-full ft-wash text-[10.5px] font-medium cursor-pointer"
                          >
                            {pick(locale, { en: '+ Add Piece', es: '+ Prenda', zh: '+ 加一款' })}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void copyText('drop-menu', dropMenuPostCopy)}
                          className="px-2.5 py-1 rounded-full ft-card text-[10.5px] font-semibold text-[var(--signal-vermilion)] inline-flex items-center gap-1 cursor-pointer"
                        >
                          {copiedKey === 'drop-menu' ? (
                            <Check className="w-3 h-3 text-[var(--signal-sage)]" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>
                            {copiedKey === 'drop-menu'
                              ? pick(locale, { en: 'Drop Menu Copied ✓', es: 'Menú Copiado ✓', zh: '报价单文案已复制 ✓' })
                              : pick(locale, { en: 'Copy Drop Menu', es: 'Copiar Menú', zh: '复制上新报价文案' })}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>

                  {draft.rackItems && draft.rackItems.length > 0 && (
                    <div className="space-y-1.5 rounded-2xl ft-wash p-2.5">
                      {draft.rackItems.map((item, idx) => (
                        <div
                          key={idx}
                          className="grid grid-cols-12 gap-1.5 items-center text-[11px]"
                        >
                          <input
                            type="text"
                            value={item.title}
                            maxLength={40}
                            aria-label={`Line-sheet piece ${idx + 1} title`}
                            onChange={(e) =>
                              setDraft((prev) => {
                                const list = [...(prev.rackItems ?? [])];
                                list[idx] = { ...list[idx], title: e.target.value };
                                return { ...prev, rackItems: list };
                              })
                            }
                            placeholder="Piece name"
                            className="col-span-5 rounded-lg ft-card px-2 py-1 text-[11px] focus:outline-none min-w-0"
                          />
                          <select
                            value={item.category}
                            aria-label={`Line-sheet piece ${idx + 1} category`}
                            onChange={(e) =>
                              setDraft((prev) => {
                                const list = [...(prev.rackItems ?? [])];
                                list[idx] = {
                                  ...list[idx],
                                  category: e.target.value as BuyerFitQuickCategory,
                                };
                                return { ...prev, rackItems: list };
                              })
                            }
                            className="col-span-2 rounded-lg ft-card px-1.5 py-1 text-[10.5px] focus:outline-none min-w-0"
                          >
                            <option value="coat">{pick(locale, { en: 'Coat', es: 'Abrigo', zh: '大衣' })}</option>
                            <option value="dress">{pick(locale, { en: 'Dress', es: 'Vestido', zh: '裙装' })}</option>
                            <option value="trench">{pick(locale, { en: 'Trench', es: 'Gabardina', zh: '风衣' })}</option>
                            <option value="blazer">{pick(locale, { en: 'Blazer', es: 'Blazer', zh: '西装' })}</option>
                            <option value="top">{pick(locale, { en: 'Top', es: 'Top', zh: '上衣' })}</option>
                          </select>
                          <div className="col-span-2 flex items-center rounded-lg ft-card px-1.5 py-1">
                            <input
                              type="number"
                              min={36}
                              max={155}
                              value={item.lengthCm}
                              aria-label={`Line-sheet piece ${idx + 1} length in cm`}
                              onChange={(e) =>
                                setDraft((prev) => {
                                  const list = [...(prev.rackItems ?? [])];
                                  const n = Number(e.target.value);
                                  list[idx] = {
                                    ...list[idx],
                                    lengthCm: Number.isFinite(n) ? n : 110,
                                  };
                                  return { ...prev, rackItems: list };
                                })
                              }
                              className="w-full bg-transparent font-mono-tech text-[10.5px] focus:outline-none min-w-0"
                            />
                            <span className="text-[9.5px] ft-muted">cm</span>
                          </div>
                          <input
                            type="text"
                            value={item.priceTag ?? ''}
                            maxLength={18}
                            aria-label={`Line-sheet piece ${idx + 1} price or custom tag`}
                            onChange={(e) =>
                              setDraft((prev) => {
                                const list = [...(prev.rackItems ?? [])];
                                list[idx] = {
                                  ...list[idx],
                                  priceTag: e.target.value || undefined,
                                };
                                return { ...prev, rackItems: list };
                              })
                            }
                            placeholder="$190"
                            className="col-span-2 rounded-lg ft-card px-1.5 py-1 font-mono-tech text-[10.5px] focus:outline-none min-w-0"
                          />
                          <button
                            type="button"
                            aria-label={`Remove piece ${idx + 1}`}
                            onClick={() =>
                              setDraft((prev) => {
                                const list = (prev.rackItems ?? []).filter((_, j) => j !== idx);
                                return {
                                  ...prev,
                                  rackItems: list.length > 0 ? list : undefined,
                                };
                              })
                            }
                            className="col-span-1 w-6 h-6 rounded-full ft-card flex items-center justify-center text-[11px] ft-muted hover:text-[var(--signal-vermilion)] cursor-pointer mx-auto"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right 5 Cols: Live Decorated Calling Card Preview + Instant Multi-Platform Share */}
            <div className="lg:col-span-5 space-y-3">
              <div
                className="rounded-3xl p-5 space-y-3.5 shadow-xl transition-colors"
                style={{
                  backgroundColor: cardSpec.bg,
                  color: cardSpec.ink,
                  border: `1px solid ${cardSpec.border}`,
                }}
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-20 aspect-[3/4] rounded-xl overflow-hidden shrink-0 shadow-sm">
                    <GarmentImage
                      src={coverPreviewSrc}
                      alt={draft.displayName}
                      primaryHex={draft.avatarHex}
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1">
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-mono-tech text-[9.5px]"
                        style={{ backgroundColor: cardSpec.surface, color: cardSpec.accent }}
                      >
                        <Globe className="w-2.5 h-2.5" />
                        <span className="truncate">fashiontalk.app/@{draft.handle}</span>
                      </span>
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-medium"
                        style={{ backgroundColor: cardSpec.surface, color: cardSpec.accent }}
                      >
                        {motifSpec.symbol}
                      </span>
                    </div>
                    <h3 className="font-couture text-2xl font-medium leading-tight truncate">
                      {draft.displayName}
                    </h3>
                    <p className="text-[11.5px] line-clamp-2" style={{ color: cardSpec.muted }}>
                      {draft.specialty}
                    </p>
                    <p className="font-mono-tech text-[10px]" style={{ color: cardSpec.muted }}>
                      {draft.location}
                    </p>
                  </div>
                </div>

                {/* Selected Studio Highlight Badges */}
                {draft.offerings && draft.offerings.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1">
                    {draft.offerings.map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 rounded-full text-[10px] font-medium"
                        style={{
                          backgroundColor: cardSpec.surface,
                          color: cardSpec.accent,
                        }}
                      >
                        ✦ {resolveOfferingLabel(tag, locale)}
                      </span>
                    ))}
                  </div>
                )}

                {draft.bio && (
                  <p
                    className="text-xs leading-[1.6] whitespace-pre-line line-clamp-3"
                    style={{ color: cardSpec.isDark ? '#E8E3D9' : '#3A3630' }}
                  >
                    {draft.bio}
                  </p>
                )}

                {draft.rackItems && draft.rackItems.length > 0 && (
                  <div
                    className="rounded-2xl p-2.5 space-y-1.5 text-[11px]"
                    style={{ backgroundColor: cardSpec.surface }}
                  >
                    <span
                      className="font-mono-tech text-[9.5px] uppercase tracking-[0.14em] block"
                      style={{ color: cardSpec.accent }}
                    >
                      {pick(locale, {
                        en: 'FEATURED LINE-SHEET · 3S BUYER FIT',
                        es: 'CATÁLOGO CON GUÍA DE ALTURA 3S',
                        zh: '主推现货/定制尺码架 · 买家点开即测身高',
                      })}
                    </span>
                    {draft.rackItems.slice(0, 4).map((item, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-2 text-[11px]"
                      >
                        <span className="font-medium truncate">{item.title}</span>
                        <span
                          className="font-mono-tech text-[10px] shrink-0"
                          style={{ color: cardSpec.muted }}
                        >
                          {item.lengthCm}cm{item.priceTag ? ` · ${item.priceTag}` : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {(whatsappBuyerPreviewUrl || draft.instagram) && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {whatsappBuyerPreviewUrl && (
                      <span
                        className="px-2.5 py-1 rounded-full text-[10.5px] font-semibold inline-flex items-center gap-1"
                        style={{
                          backgroundColor: cardSpec.isDark
                            ? 'rgba(37,211,102,0.2)'
                            : 'rgba(30,126,72,0.12)',
                          color: cardSpec.isDark ? '#6CE39D' : '#19673B',
                        }}
                      >
                        <MessageCircle className="w-3 h-3" />
                        <span>WhatsApp {formatWhatsAppDisplay(draft.whatsapp)}</span>
                      </span>
                    )}
                    {draft.instagram && (
                      <span
                        className="px-2.5 py-1 rounded-full text-[10.5px] font-medium"
                        style={{ backgroundColor: cardSpec.surface, color: cardSpec.ink }}
                      >
                        IG @{draft.instagram}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Instant Live Link Bar (Shows Exact Ready-to-Share URL Immediately!) */}
              <div className="rounded-2xl ft-wash px-3 py-2 flex items-center justify-between gap-2">
                <span className="font-mono-tech text-[10.5px] truncate ft-secondary">
                  {previewShareUrl}
                </span>
                <button
                  type="button"
                  onClick={() => void copyText('url-bar', previewShareUrl)}
                  className="px-2.5 py-1 rounded-full ft-btn-primary text-[10.5px] font-medium shrink-0 cursor-pointer"
                >
                  {copiedKey === 'url-bar'
                    ? pick(locale, { en: 'Copied ✓', es: 'Copiado ✓', zh: '已复制 ✓' })
                    : pick(locale, { en: 'Copy', es: 'Copiar', zh: '复制' })}
                </button>
              </div>

              {/* Instant Multi-Platform Share Dock */}
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={whatsappShareUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3.5 py-2.5 rounded-full bg-[#1E7E48] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {pick(locale, {
                        en: 'Send to WhatsApp',
                        es: 'Enviar a WhatsApp',
                        zh: '发到 WhatsApp',
                      })}
                    </span>
                  </a>

                  <button
                    type="button"
                    onClick={() => void copyText('preview-only', previewShareUrl)}
                    className="px-3.5 py-2.5 rounded-full ft-card hover:border-[var(--ink)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copiedKey === 'preview-only' ? (
                      <Check className="w-3.5 h-3.5 text-[var(--signal-sage)] shrink-0" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="truncate">
                      {copiedKey === 'preview-only'
                        ? pick(locale, { en: 'Link Copied!', es: '¡Copiado!', zh: '链接已复制！' })
                        : pick(locale, { en: 'Copy Card Link', es: 'Copiar Enlace', zh: '复制名片链接' })}
                    </span>
                  </button>
                </div>

                {/* Secondary Platform Row: QR Pass + IG / WeChat Bio + X Post + More Apps */}
                <div className="grid grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowQrPass(true)}
                    className="px-2 py-2 rounded-full ft-pill text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <QrCode className="w-3 h-3 text-[var(--signal-vermilion)] shrink-0" />
                    <span className="truncate">
                      {pick(locale, { en: 'QR Pass', es: 'Pase QR', zh: '扫码名片' })}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void copyText('ig-bio', socialBioCopy)}
                    className="px-2 py-2 rounded-full ft-pill text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    {copiedKey === 'ig-bio' ? (
                      <Check className="w-3 h-3 text-[var(--signal-sage)] shrink-0" />
                    ) : (
                      <Copy className="w-3 h-3 shrink-0" />
                    )}
                    <span className="truncate">
                      {copiedKey === 'ig-bio'
                        ? pick(locale, { en: 'Bio ✓', es: 'Bio ✓', zh: '简介 ✓' })
                        : pick(locale, { en: 'IG Bio', es: 'Bio IG', zh: '复制简介' })}
                    </span>
                  </button>

                  <a
                    href={xShareUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-2 py-2 rounded-full ft-pill text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <ArrowUpRight className="w-3 h-3 shrink-0" />
                    <span className="truncate">X / Post</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => void handleNativeShare()}
                    className="px-2 py-2 rounded-full ft-pill text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Share2 className="w-3 h-3 shrink-0" />
                    <span className="truncate">
                      {pick(locale, { en: 'Share', es: 'Compartir', zh: '分享' })}
                    </span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    await copyText('preview-open', previewShareUrl);
                    onOpenPreviewCard(draft, true);
                  }}
                  className="w-full px-5 py-3 rounded-full ft-btn-primary text-xs font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {pick(locale, {
                      en: 'Open Full Card & Save Image →',
                      es: 'Abrir Tarjeta Completa y Guardar Imagen →',
                      zh: '打开完整名片页（下载名片海报 / 永久认领）→',
                    })}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* =============================================================== */}
        {/* TAB 2 (deploy): LET ANY AI AGENT USE THIS WEB TOOL              */}
        {/* =============================================================== */}
        {tab === 'deploy' && (
          <div className="space-y-4">
            <div className="p-5 rounded-2xl ft-card border border-[var(--signal-vermilion)]/30 space-y-3">
              <div className="space-y-0.5">
                <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[var(--signal-vermilion)]">
                  {pick(locale, {
                    en: 'WORKS WITH CHATGPT · CLAUDE · GEMINI · KIMI · DOUBAO · PERPLEXITY · CURSOR',
                    es: 'COMPATIBLE CON CHATGPT · CLAUDE · GEMINI · KIMI · PERPLEXITY · CURSOR',
                    zh: '支持 CHATGPT · CLAUDE · GEMINI · KIMI · 豆包 · PERPLEXITY · CURSOR',
                  })}
                </span>
                <h3 className="font-editorial text-2xl font-medium">
                  {pick(locale, {
                    en: 'Just Send Our Link or Copy Below to Your Own AI — It Guides You in 3 Simple Questions',
                    es: 'Envía Nuestro Enlace o Copia Esto en Tu IA — Te Guía en 3 Preguntas Sencillas',
                    zh: '直接把网址或下面这段话发给你常用的 AI，它会像私人助理一样问你 3 个问题并吐出成品链接',
                  })}
                </h3>
              </div>

              <pre className="p-3.5 rounded-xl ft-wash text-[11.5px] leading-relaxed whitespace-pre-wrap font-sans max-h-44 overflow-y-auto">
                {aiConciergePrompt}
              </pre>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void copyText('ai-concierge', aiConciergePrompt)}
                  className="px-5 py-3 rounded-full ft-btn-primary text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  {copiedKey === 'ai-concierge' ? (
                    <Check className="w-4 h-4" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                  <span>
                    {copiedKey === 'ai-concierge'
                      ? pick(locale, {
                          en: 'Copied! Paste into ChatGPT / Claude Now',
                          es: '¡Copiado! Pégalo en ChatGPT o Claude',
                          zh: '已复制！直接粘贴给 ChatGPT / Claude / 豆包即可',
                        })
                      : pick(locale, {
                          en: 'Copy 1-Click Instructions for My AI',
                          es: 'Copiar Instrucción para Mi IA',
                          zh: '一键复制「交给我的 AI 操作」指令',
                        })}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => void copyText('dm-one', dmFitKit.dmMessage)}
                  className="px-4 py-3 rounded-full ft-pill text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Store className="w-3.5 h-3.5 text-[var(--signal-sage)]" />
                  <span>
                    {copiedKey === 'dm-one'
                      ? pick(locale, { en: 'Buyer Fit Link Copied!', es: '¡Enlace Copiado!', zh: '买家测码链接已复制！' })
                      : pick(locale, { en: 'Copy Buyer WhatsApp/DM Fit Link', es: 'Copiar Enlace de Talla DM', zh: '复制发给买家的防退货测码链接' })}
                  </span>
                </button>
              </div>

              {/* 2-Tap No-Website Buyer Fit-Check Link Generator (Studio-Branded /fit?studio=...) */}
              <div className="p-3.5 rounded-2xl ft-wash space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold">
                    {pick(locale, {
                      en: '2-Tap Buyer Size-Check Link (Sell in WhatsApp / IG DM with Zero Returns):',
                      es: 'Enlace de Talla para Compradores en 2 Toques (WhatsApp / IG DM):',
                      zh: '免建站卖货神器：2 步生成发给买家的专属身高测码链接（测完直跳你的 WhatsApp）：',
                    })}
                  </span>
                  <span className="font-mono-tech text-[10.5px] ft-muted truncate max-w-full">
                    {dmFitKit.fitUrl}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  {(
                    [
                      { id: 'coat' as const, en: 'Coat', es: 'Abrigo', zh: '大衣' },
                      { id: 'dress' as const, en: 'Dress', es: 'Vestido', zh: '连衣裙' },
                      { id: 'trench' as const, en: 'Trench', es: 'Gabardina', zh: '风衣' },
                      { id: 'blazer' as const, en: 'Blazer', es: 'Blazer', zh: '西装' },
                      { id: 'top' as const, en: 'Top', es: 'Top', zh: '上衣' },
                    ] as const
                  ).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setBuyerFitCat(c.id);
                        setBuyerFitCm(BUYER_FIT_QUICK_LENGTHS_CM[c.id][2]);
                      }}
                      className={`px-2.5 py-0.5 rounded-full cursor-pointer ${
                        buyerFitCat === c.id ? 'ft-btn-primary font-medium' : 'ft-card ft-secondary'
                      }`}
                    >
                      {pick(locale, { en: c.en, es: c.es, zh: c.zh })}
                    </button>
                  ))}
                  <span className="opacity-30 mx-0.5">|</span>
                  {BUYER_FIT_QUICK_LENGTHS_CM[buyerFitCat].map((cm) => (
                    <button
                      key={cm}
                      type="button"
                      onClick={() => setBuyerFitCm(cm)}
                      className={`px-2 py-0.5 rounded-full font-mono-tech cursor-pointer ${
                        buyerFitCm === cm ? 'ft-pill-active font-semibold' : 'ft-card ft-secondary'
                      }`}
                    >
                      {cm}cm
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setBuyerFitMultiSize((v) => !v)}
                    className={`px-2.5 py-0.5 rounded-full cursor-pointer ${
                      buyerFitMultiSize ? 'ft-pill-active font-semibold' : 'ft-card ft-secondary'
                    }`}
                  >
                    {pick(locale, {
                      en: buyerFitMultiSize ? 'XS–XL Table ✓' : 'Single cm',
                      es: buyerFitMultiSize ? 'Tabla XS–XL ✓' : '1 Largo',
                      zh: buyerFitMultiSize ? '含 XS–XL 全码 ✓' : '仅单衣长',
                    })}
                  </button>
                  <a
                    href={dmFitKit.whatsappBroadcastUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1 rounded-full bg-[#1E7E48] text-white font-semibold inline-flex items-center gap-1 ml-auto"
                  >
                    <MessageCircle className="w-3 h-3" />
                    <span>{pick(locale, { en: 'Send Fit Link', es: 'Enviar WhatsApp', zh: '发 WhatsApp' })}</span>
                  </a>
                </div>
              </div>
              <div className="p-3.5 rounded-2xl ft-wash space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold">
                    {pick(locale, {
                      en: `Already decorated @${draft.handle}? Let Your AI Read Your Link & Write Promotions:`,
                      es: `¿Ya tienes @${draft.handle}? Haz que Tu IA Lea Tu Enlace y Escriba Campañas:`,
                      zh: `名片 @${draft.handle} 装扮好了？直接把链接喂给你的 AI 写多平台宣发文案：`,
                    })}
                  </span>
                  <a
                    href={aiDraftMarkdownUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono-tech text-[10.5px] text-[var(--signal-vermilion)] inline-flex items-center gap-0.5 hover:underline"
                  >
                    <span>AI Dossier (.md)</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </a>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void copyText('ai-promo-card', aiPromoteDraftBrief)}
                    className="px-4 py-2 rounded-full ft-card hover:border-[var(--ink)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedKey === 'ai-promo-card' ? (
                      <Check className="w-3.5 h-3.5 text-[var(--signal-sage)]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {copiedKey === 'ai-promo-card'
                        ? pick(locale, {
                            en: 'Card Promo Brief Copied!',
                            es: '¡Copiado!',
                            zh: '名片宣发指令已复制！',
                          })
                        : pick(locale, {
                            en: 'Copy Promo Prompt for My Card',
                            es: 'Copiar Prompt de Promoción',
                            zh: '复制「读名片写宣发」指令',
                          })}
                    </span>
                  </button>
                  <a
                    href={aiPromoteDraftLaunchers.chatgpt}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-full ft-card text-[11px] font-medium inline-flex items-center gap-1"
                  >
                    <span>ChatGPT</span>
                    <ArrowUpRight className="w-3 h-3 opacity-70" />
                  </a>
                  <a
                    href={aiPromoteDraftLaunchers.claude}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-full ft-card text-[11px] font-medium inline-flex items-center gap-1"
                  >
                    <span>Claude</span>
                    <ArrowUpRight className="w-3 h-3 opacity-70" />
                  </a>
                  <a
                    href={aiPromoteDraftLaunchers.perplexity}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-full ft-card text-[11px] font-medium inline-flex items-center gap-1"
                  >
                    <span>Perplexity</span>
                    <ArrowUpRight className="w-3 h-3 opacity-70" />
                  </a>
                </div>
              </div>
            </div>

            {/* Quiet Collapsible Advanced Storefront & MCP Tools */}
            <details className="rounded-2xl ft-wash p-4 text-xs">
              <summary className="font-medium cursor-pointer select-none ft-secondary hover:text-[var(--ink)]">
                {pick(locale, {
                  en: 'Advanced: Shopify 1-Line Fit Widget & Developer MCP Install (Cursor / Claude Desktop)',
                  es: 'Avanzado: Widget Shopify de 1 Línea e Instalación MCP (Cursor / Claude Desktop)',
                  zh: '进阶选项：Shopify 独立站一行防退货代码 & 开发者 MCP 直连（Cursor / Claude Desktop）',
                })}
              </summary>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3">
                <button
                  type="button"
                  onClick={() => void copyText('shopify-one', shopifySnippet)}
                  className="px-3.5 py-2.5 rounded-full ft-card text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedKey === 'shopify-one' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>
                    {copiedKey === 'shopify-one'
                      ? pick(locale, { en: 'Shopify Code Copied!', es: '¡Copiado!', zh: 'Shopify 代码已复制' })
                      : pick(locale, { en: 'Copy Shopify 1-Line Widget', es: 'Widget Shopify', zh: '复制 Shopify 测码代码' })}
                  </span>
                </button>

                <a
                  href={cursorDeepLink}
                  className="px-3.5 py-2.5 rounded-full ft-card text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Wand2 className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
                  <span>Cursor 1-Click MCP</span>
                  <ArrowUpRight className="w-3 h-3" />
                </a>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleDownloadClaudeJson}
                    className="flex-1 px-3 py-2.5 rounded-full ft-card text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    <span>Claude JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAgentDrawer();
                    }}
                    className="flex-1 px-3 py-2.5 rounded-full ft-card text-[11px] font-medium inline-flex items-center justify-center cursor-pointer"
                  >
                    <span>API Keys</span>
                  </button>
                </div>
              </div>
            </details>
          </div>
        )}

        {/* =============================================================== */}
        {/* TAB 3 (use): 1-TAP FASHION TEMPLATES                            */}
        {/* =============================================================== */}
        {tab === 'use' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <button
              type="button"
              onClick={() => {
                onRunQuickScenario('petite-fit');
                onClose();
              }}
              className="p-5 rounded-2xl ft-card hover:border-[var(--signal-sage)] text-left space-y-2 transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between">
                <span className="w-8 h-8 rounded-xl ft-wash flex items-center justify-center">
                  <Ruler className="w-4 h-4 text-[var(--signal-sage)]" />
                </span>
                <ArrowRight className="w-4 h-4 text-[var(--signal-sage)] group-hover:translate-x-0.5 transition-transform" />
              </div>
              <h3 className="font-editorial text-2xl font-medium">
                {pick(locale, {
                  en: '158 vs 175cm Hem Fit Test',
                  es: 'Prueba de Largo 158 vs 175cm',
                  zh: '158 vs 175cm 拖地实测',
                })}
              </h3>
              <p className="text-xs ft-secondary">
                {pick(locale, {
                  en: 'Compare maxi coat drop on 158cm vs 175cm and export a 4:5 fit card.',
                  es: 'Compara caída en 158 vs 175cm y exporta la tarjeta 4:5.',
                  zh: '直接对比长风衣在 158cm 与 175cm 身上的下摆落点并导出对比图。',
                })}
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                onRunQuickScenario('fabric-remix');
                onClose();
              }}
              className="p-5 rounded-2xl ft-card hover:border-[var(--signal-vermilion)] text-left space-y-2 transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between">
                <span className="w-8 h-8 rounded-xl ft-wash flex items-center justify-center">
                  <Sparkles className="w-4 h-4 text-[var(--signal-vermilion)]" />
                </span>
                <ArrowRight className="w-4 h-4 text-[var(--signal-vermilion)] group-hover:translate-x-0.5 transition-transform" />
              </div>
              <h3 className="font-editorial text-2xl font-medium">
                {pick(locale, {
                  en: 'Silk Trench → Belgian Linen Midi',
                  es: 'Gabardina → Lino Belga Midi',
                  zh: '真丝风衣 → 水洗亚麻中长款',
                })}
              </h3>
              <p className="text-xs ft-secondary">
                {pick(locale, {
                  en: 'Re-grade GSM & length live, then copy the visual prompt to your AI.',
                  es: 'Recalcula gramaje GSM y copia el prompt visual para tu IA.',
                  zh: '自动重算克重与衣长，一键复制提示词给你的个人 AI 生图。',
                })}
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                onRunQuickScenario('dxf-cad');
                onClose();
              }}
              className="p-5 rounded-2xl ft-card hover:border-[var(--ink)] text-left space-y-2 transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between">
                <span className="w-8 h-8 rounded-xl ft-wash flex items-center justify-center">
                  <FileSpreadsheet className="w-4 h-4" />
                </span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </div>
              <h3 className="font-editorial text-2xl font-medium">
                {pick(locale, {
                  en: '1:1 .DXF Pattern & XS–XL Spec',
                  es: 'Patrón .DXF 1:1 y Tabla XS–XL',
                  zh: 'XS–XL 推码表与 1:1 .DXF 纸样',
                })}
              </h3>
              <p className="text-xs ft-secondary">
                {pick(locale, {
                  en: 'Graded measurements, 145cm fabric yardage & CLO3D/AutoCAD .DXF.',
                  es: 'Medidas graduadas XS–XL, consumo de tela y archivo .DXF.',
                  zh: '含 145cm 幅宽用料单与 CLO3D / AutoCAD 兼容厘米级纸样。',
                })}
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                onRunQuickScenario('sample-room');
                onClose();
              }}
              className="p-5 rounded-2xl ft-card hover:border-[var(--signal-sage)] text-left space-y-2 transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between">
                <span className="w-8 h-8 rounded-xl ft-wash flex items-center justify-center">
                  <Building2 className="w-4 h-4 text-[var(--signal-sage)]" />
                </span>
                <ArrowRight className="w-4 h-4 text-[var(--signal-sage)] group-hover:translate-x-0.5 transition-transform" />
              </div>
              <h3 className="font-editorial text-2xl font-medium">
                {pick(locale, {
                  en: 'Low-MOQ Sample Rooms (1–30 pcs)',
                  es: 'Talleres MOQ 1–30 uds',
                  zh: '1–30 件小单打版样衣房',
                })}
              </h3>
              <p className="text-xs ft-secondary">
                {pick(locale, {
                  en: 'Match verified sample rooms by GSM and copy a ready RFQ brief.',
                  es: 'Filtra talleres por gramaje GSM y copia la solicitud RFQ.',
                  zh: '按面料克重匹配认证样衣房，一键复制含尺寸表的询价单。',
                })}
              </p>
            </button>
          </div>
        )}
        {showQrPass && (
          <Suspense fallback={null}>
            <StudioQrPassModal
              open={showQrPass}
              studioName={draft.displayName}
              handle={draft.handle}
              specialty={draft.specialty}
              location={draft.location}
              cardUrl={previewShareUrl}
              theme={draft.cardTheme}
              locale={locale}
              onClose={() => setShowQrPass(false)}
            />
          </Suspense>
        )}
      </div>
    </div>,
    document.body,
  );
};
