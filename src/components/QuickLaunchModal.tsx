import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  Globe,
  IdCard,
  MessageCircle,
  Ruler,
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
  buildWhatsAppDirectChatUrl,
  buildWhatsAppShareCardUrl,
  CALLING_CARD_MOTIFS,
  CALLING_CARD_THEME_ORDER,
  CALLING_CARD_THEMES,
  formatWhatsAppDisplay,
} from '../engine/callingCardKit';
import {
  buildCardPreviewShareUrl,
  buildCursorOneClickMcpDeepLink,
  buildDirectBuyerDmFitKit,
  buildShopifyCustomLiquidSnippet,
  composeZeroTypingStudioCopy,
  derivePreviewHandle,
  STUDIO_CITY_CHIPS,
  STUDIO_CRAFT_CHIPS,
  STUDIO_PREVIEW_PRESETS,
  StudioCardPreviewDraft,
} from '../engine/cardPreviewCodec';
import type { QuickstartTab } from '../engine/routeResolver';
import { resolveArtDirectionVisual } from '../engine/visualDirector';
import {
  AuthSessionState,
  CallingCardMotif,
  CallingCardTheme,
  Locale,
} from '../types/fashion';
import { GarmentImage } from './GarmentImage';
import { HandleAvailabilityBar } from './HandleAvailabilityBar';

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
  const [selectedCraftId, setSelectedCraftId] = useState<string>('silk-bridal');
  const [showBioEditor, setShowBioEditor] = useState<boolean>(false);
  const [draft, setDraft] = useState<StudioCardPreviewDraft>(() => {
    const base = STUDIO_PREVIEW_PRESETS[0].draft;
    if (authSession?.user) {
      return {
        handle: authSession.user.handle,
        displayName: authSession.user.displayName,
        specialty: authSession.user.specialty,
        location: authSession.user.location,
        bio: authSession.user.bio,
        cardTheme: authSession.user.cardTheme || 'sakura',
        cardMotif: authSession.user.cardMotif || 'ribbon',
        avatarHex: authSession.user.avatarHex || base.avatarHex,
        featuredLookSlug: initialLookSlug || base.featuredLookSlug,
        whatsapp: authSession.user.whatsapp,
        instagram: authSession.user.instagram,
        website: authSession.user.website,
        availableForWork: authSession.user.availableForWork,
      };
    }
    const auto = composeZeroTypingStudioCopy('silk-bridal', 'Atelier Sora', 'Paris', locale);
    return {
      ...base,
      displayName: 'Atelier Sora',
      handle: 'atelier_sora',
      location: 'Paris',
      specialty: auto.specialty,
      bio: auto.bio,
      cardTheme: auto.defaultTheme,
      cardMotif: auto.defaultMotif,
      avatarHex: auto.defaultHex,
      featuredLookSlug: initialLookSlug || auto.defaultLookSlug,
    };
  });
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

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

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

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
    () => buildCardPreviewShareUrl(draft, origin),
    [draft, origin],
  );

  const whatsappShareUrl = useMemo(
    () => buildWhatsAppShareCardUrl(draft, previewShareUrl, locale),
    [draft, previewShareUrl, locale],
  );

  const whatsappBuyerPreviewUrl = useMemo(
    () => buildWhatsAppDirectChatUrl(draft.whatsapp, draft.displayName, previewShareUrl, locale),
    [draft.whatsapp, draft.displayName, previewShareUrl, locale],
  );

  const aiConciergePrompt = useMemo(
    () => buildUniversalAiToolBrief(origin, locale),
    [origin, locale],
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
        { handle: draft.handle, displayName: draft.displayName },
        featuredLook.slug,
        origin,
        locale,
      ),
    [draft.handle, draft.displayName, featuredLook.slug, origin, locale],
  );

  if (!open) return null;

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2200);
    } catch {
      // ignore
    }
  };

  const applyCraftChip = (chipId: string, nextName?: string, nextCity?: string) => {
    setSelectedCraftId(chipId);
    setDraft((prev) => {
      const nameToUse = nextName !== undefined ? nextName : prev.displayName;
      const cityToUse = nextCity !== undefined ? nextCity : prev.location;
      const composed = composeZeroTypingStudioCopy(chipId, nameToUse, cityToUse, locale);
      return {
        ...prev,
        displayName: nameToUse,
        handle: derivePreviewHandle(nameToUse, prev.handle),
        location: cityToUse,
        specialty: composed.specialty,
        bio: showBioEditor ? prev.bio : composed.bio,
        cardTheme: composed.defaultTheme,
        cardMotif: composed.defaultMotif,
        avatarHex: composed.defaultHex,
        featuredLookSlug: initialLookSlug || composed.defaultLookSlug,
      };
    });
  };

  const applyCityChip = (city: string) => {
    setDraft((prev) => {
      const composed = composeZeroTypingStudioCopy(selectedCraftId, prev.displayName, city, locale);
      return {
        ...prev,
        location: city,
        bio: showBioEditor ? prev.bio : composed.bio,
      };
    });
  };

  const handleDownloadClaudeJson = () => {
    const blob = new Blob([claudeDesktopJson], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'claude_desktop_config.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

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
        <div className="sm:hidden w-10 h-1 rounded-full bg-[var(--ink)]/15 mx-auto -mt-1" />

        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-0.5">
            <span className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[var(--signal-vermilion)]">
              {pick(locale, {
                en: 'ZERO-SIGNUP STUDIO CARD & WEB AI TOOL',
                es: 'TARJETA DIGITAL Y HERRAMIENTA WEB IA',
                zh: '免登录工作室数字名片 · 全 AI 可调用网页工具',
              })}
            </span>
            <h2 className="font-couture text-2xl sm:text-3xl font-medium leading-tight">
              {tab === 'preview'
                ? pick(locale, {
                    en: 'Decorate Your Studio Card in 10 Seconds',
                    es: 'Decora Tu Tarjeta de Estudio en 10 Segundos',
                    zh: '点选标签 10 秒装扮名片 · 一键发 WhatsApp',
                  })
                : tab === 'deploy'
                  ? pick(locale, {
                      en: 'Let ChatGPT, Claude or Any AI Use This Tool',
                      es: 'Usa Esta Herramienta con ChatGPT, Claude o Cualquier IA',
                      zh: '把本工具交给你的 ChatGPT / Claude / 任意 AI 使用',
                    })
                  : pick(locale, {
                      en: '1-Tap Fashion Templates',
                      es: 'Plantillas en 1 Clic',
                      zh: '一键体验场景模板',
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
                en: 'Use With Any AI',
                es: 'Usar con Tu IA',
                zh: '交给我的 AI 用',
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
            <div className="lg:col-span-7 space-y-4">
              {/* Step 1: Studio Name + Optional WhatsApp & Instagram */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <label className="space-y-1">
                  <span className="text-[10.5px] font-medium ft-secondary">
                    {pick(locale, { en: '1. Studio / Your Name', es: '1. Nombre del Estudio', zh: '1. 工作室 / 你的名字' })}
                  </span>
                  <input
                    type="text"
                    value={draft.displayName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraft((prev) => {
                        const composed = composeZeroTypingStudioCopy(
                          selectedCraftId,
                          val,
                          prev.location,
                          locale,
                        );
                        return {
                          ...prev,
                          displayName: val,
                          handle: derivePreviewHandle(val, prev.handle),
                          bio: showBioEditor ? prev.bio : composed.bio,
                        };
                      });
                    }}
                    placeholder="Atelier Luna"
                    className="w-full rounded-xl ft-card px-3 py-2 text-xs font-medium focus:outline-none"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[10.5px] font-medium text-[#1E7E48]">
                    {pick(locale, { en: 'WhatsApp (Optional)', es: 'WhatsApp (Opcional)', zh: 'WhatsApp 号码（选填）' })}
                  </span>
                  <input
                    type="tel"
                    value={draft.whatsapp || ''}
                    onChange={(e) => setDraft((prev) => ({ ...prev, whatsapp: e.target.value }))}
                    placeholder="+33 6 12 34 56 78"
                    className="w-full rounded-xl ft-card px-3 py-2 text-xs focus:outline-none"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[10.5px] font-medium ft-secondary">
                    {pick(locale, { en: 'Instagram (Optional)', es: 'Instagram (Opcional)', zh: 'Instagram（选填）' })}
                  </span>
                  <input
                    type="text"
                    value={draft.instagram || ''}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        instagram: e.target.value.replace(/^@+/, ''),
                      }))
                    }
                    placeholder="@atelier.luna"
                    className="w-full rounded-xl ft-card px-3 py-2 text-xs focus:outline-none"
                  />
                </label>
              </div>

              <HandleAvailabilityBar
                handle={draft.handle}
                sessionToken={sessionToken}
                locale={locale}
                isPreviewContext={true}
                onSelectSuggestion={(sug) => setDraft((prev) => ({ ...prev, handle: sug }))}
              />

              {/* Step 2: Tap Your Style (Auto-writes Specialty & Bio — Zero Typing!) */}
              <div className="space-y-1.5">
                <span className="text-[10.5px] font-medium ft-secondary block">
                  {pick(locale, {
                    en: '2. Tap Your Fashion Style (Auto-writes your bio — zero typing):',
                    es: '2. Toca Tu Estilo (Escribe tu bio automáticamente):',
                    zh: '2. 点选主打风格（免打字自动写好名片介绍）：',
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

              {/* Step 3: Tap Your City */}
              <div className="space-y-1.5">
                <span className="text-[10.5px] font-medium ft-secondary block">
                  {pick(locale, {
                    en: '3. Tap City (or type yours):',
                    es: '3. Elige Ciudad:',
                    zh: '3. 点选所在城市（也可直接改写）：',
                  })}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {STUDIO_CITY_CHIPS.map((city) => {
                    const active = draft.location === city;
                    return (
                      <button
                        key={city}
                        type="button"
                        onClick={() => applyCityChip(city)}
                        className={`px-2.5 py-1 rounded-full text-[11px] cursor-pointer ${
                          active ? 'ft-pill-active font-medium' : 'ft-pill'
                        }`}
                      >
                        {city}
                      </button>
                    );
                  })}
                  <input
                    type="text"
                    value={draft.location}
                    onChange={(e) => applyCityChip(e.target.value)}
                    aria-label="Custom city"
                    className="w-28 rounded-full ft-card px-2.5 py-1 text-[11px] focus:outline-none"
                  />
                </div>
              </div>

              {/* Step 4: Decorate Card Finish, Crest Sticker & Cover Photo */}
              <div className="p-3.5 rounded-2xl ft-wash space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-medium">
                    {pick(locale, {
                      en: '4. Decorate Card Theme & Crest:',
                      es: '4. Decora Color e Insignia:',
                      zh: '4. 装扮名片配色、徽章与封面作品：',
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

                {/* Visual Cover Photo Picker (Tap Thumbnail) */}
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-0.5">
                  {SEED_GALLERY.slice(0, 6).map((look) => {
                    const vis = resolveArtDirectionVisual(look);
                    const lookSlug = look.slug || look.id;
                    const active = draft.featuredLookSlug === lookSlug;
                    return (
                      <button
                        key={lookSlug}
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, featuredLookSlug: lookSlug }))}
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
              </div>
            </div>

            {/* Right 5 Cols: Live Decorated Calling Card Preview + Instant Share Actions */}
            <div className="lg:col-span-5 space-y-3">
              <div
                className="rounded-3xl p-5 space-y-4 shadow-xl transition-colors"
                style={{
                  backgroundColor: cardSpec.bg,
                  color: cardSpec.ink,
                  border: `1px solid ${cardSpec.border}`,
                }}
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-20 aspect-[3/4] rounded-xl overflow-hidden shrink-0 shadow-sm">
                    <GarmentImage
                      src={featuredVisual.imageUrl}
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
                        <span className="truncate">{draft.handle}.fashiontalk.app</span>
                      </span>
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-medium"
                        style={{ backgroundColor: cardSpec.surface, color: cardSpec.accent }}
                      >
                        {motifSpec.symbol}
                      </span>
                    </div>
                    <h3 className="font-couture text-2xl font-medium leading-tight truncate">
                      {draft.displayName || 'Your Studio'}
                    </h3>
                    <p className="text-[11.5px] line-clamp-2" style={{ color: cardSpec.muted }}>
                      {draft.specialty}
                    </p>
                    <p className="font-mono-tech text-[10px]" style={{ color: cardSpec.muted }}>
                      {draft.location}
                    </p>
                  </div>
                </div>

                {draft.bio && (
                  <p
                    className="text-xs leading-[1.65] whitespace-pre-line line-clamp-3"
                    style={{ color: cardSpec.isDark ? '#E8E3D9' : '#3A3630' }}
                  >
                    {draft.bio}
                  </p>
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

              {/* 3 Instant Action Buttons */}
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={whatsappShareUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3.5 py-3 rounded-full bg-[#1E7E48] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer"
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
                    className="px-3.5 py-3 rounded-full ft-card hover:border-[var(--ink)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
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
                      en: 'Open Full Card & Download Poster →',
                      es: 'Abrir Tarjeta Completa y Poster →',
                      zh: '进入完整数字名片（可存图 / 永久认领）→',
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
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[var(--signal-vermilion)]">
                    {pick(locale, {
                      en: 'WORKS WITH CHATGPT · CLAUDE · GEMINI · KIMI · PERPLEXITY · CURSOR',
                      es: 'COMPATIBLE CON CHATGPT · CLAUDE · GEMINI · PERPLEXITY · CURSOR',
                      zh: '支持 CHATGPT · CLAUDE · GEMINI · KIMI · 豆包 · PERPLEXITY · CURSOR',
                    })}
                  </span>
                  <h3 className="font-editorial text-2xl font-medium">
                    {pick(locale, {
                      en: 'Fashion Talk is a Web AI Tool — Any AI You Already Use Can Operate It',
                      es: 'Fashion Talk es una Herramienta Web — Cualquier IA Puede Usarla por Ti',
                      zh: '不必自己学软件：复制下面这段话发给你常用的 AI，它就能替你生成名片与设计链接',
                    })}
                  </h3>
                </div>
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
                          zh: '已复制！直接去粘贴给 ChatGPT / Claude / Kimi 即可',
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
            </div>

            {/* Quiet Collapsible Advanced Storefront & MCP Tools (Never clutters non-technical creators) */}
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
      </div>
    </div>,
    document.body,
  );
};
