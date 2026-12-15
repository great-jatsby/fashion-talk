import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  Check,
  Code2,
  Copy,
  Download,
  FileSpreadsheet,
  Globe,
  IdCard,
  Ruler,
  Sparkles,
  Store,
  Terminal,
  Wand2,
  X,
} from 'lucide-react';
import { ENV_CONFIG } from '../config/creator';
import { pick } from '../data/i18n';
import { buildReadableBioTemplates, getLocalizedTitle } from '../data/lookLocalization';
import { SEED_GALLERY } from '../data/seedGallery';
import { CALLING_CARD_THEMES } from '../engine/callingCardKit';
import {
  buildCardPreviewShareUrl,
  buildCursorOneClickMcpDeepLink,
  buildDirectBuyerDmFitKit,
  buildShopifyCustomLiquidSnippet,
  derivePreviewHandle,
  STUDIO_PREVIEW_PRESETS,
  StudioCardPreviewDraft,
} from '../engine/cardPreviewCodec';
import type { QuickstartTab } from '../engine/routeResolver';
import { resolveArtDirectionVisual } from '../engine/visualDirector';
import { AuthSessionState, CallingCardTheme, Locale } from '../types/fashion';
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

function humanizeHandleToTitle(h: string): string {
  return h
    .split(/[_-]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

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
  const [draft, setDraft] = useState<StudioCardPreviewDraft>(() => {
    const base = STUDIO_PREVIEW_PRESETS[0].draft;
    if (authSession?.user) {
      return {
        handle: authSession.user.handle,
        displayName: authSession.user.displayName,
        specialty: authSession.user.specialty,
        location: authSession.user.location,
        bio: authSession.user.bio,
        cardTheme: authSession.user.cardTheme || 'linen',
        avatarHex: authSession.user.avatarHex || base.avatarHex,
        featuredLookSlug: initialLookSlug || base.featuredLookSlug,
        instagram: authSession.user.instagram,
        website: authSession.user.website,
        availableForWork: authSession.user.availableForWork,
      };
    }
    return {
      ...base,
      featuredLookSlug: initialLookSlug || base.featuredLookSlug,
    };
  });
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [hasCustomName, setHasCustomName] = useState<boolean>(Boolean(authSession?.user));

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

  const previewShareUrl = useMemo(
    () => buildCardPreviewShareUrl(draft, origin),
    [draft, origin],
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

  const universalAiPrompt = useMemo(
    () =>
      [
        `You are my personal fashion design & marketing AI. Connect to Fashion Talk Open Garment DNA (${mcpEndpoint}) or read ${origin}/llms.txt.`,
        `1. Check 158cm vs 175cm fit physics for "${getLocalizedTitle(featuredLook, locale)}" (${featuredLook.slug}).`,
        `2. Propose 2 fabric/silhouette iterations and write a launch campaign pointing to my Calling Card: ${previewShareUrl}`,
      ].join('\n'),
    [mcpEndpoint, origin, featuredLook, locale, previewShareUrl],
  );

  const openSourceQuickstartCmd =
    'git clone https://github.com/great-jatsby/fashion-talk.git && cd fashion-talk && npm install && npm run quickstart';

  if (!open) return null;

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // ignore
    }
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
        aria-label="1-Click Quickstart, Marketing Preview & Deploy"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] bg-[var(--canvas)] text-[var(--ink)] shadow-2xl border border-[var(--whisper-line)] p-5 sm:p-8 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-6 animate-page-enter"
      >
        {/* Mobile Sheet Drag Handle */}
        <div className="sm:hidden w-10 h-1 rounded-full bg-[var(--ink)]/15 mx-auto -mt-1" />

        {/* Header */}
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-couture text-2xl sm:text-3xl font-medium leading-tight">
            {pick(locale, {
              en: '1-Click Start',
              es: 'Inicio en 1 Clic',
              zh: '一键开始',
            })}
          </h2>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full ft-wash flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Close quickstart workspace"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 3 Primary Tabs */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl ft-wash">
          {(
            [
              {
                id: 'preview' as const,
                icon: IdCard,
                en: 'Card Preview',
                es: 'Tarjeta',
                zh: '名片预览',
              },
              {
                id: 'use' as const,
                icon: Sparkles,
                en: 'Fit & .DXF',
                es: 'Ajuste y CAD',
                zh: '测码与纸样',
              },
              {
                id: 'deploy' as const,
                icon: Code2,
                en: 'Store & AI',
                es: 'Tienda e IA',
                zh: '店铺与 AI',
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

        {/* TAB 1: ZERO-SIGNUP INSTANT CALLING CARD & SHAREABLE MARKETING LINK */}
        {tab === 'preview' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            {/* Left 7 Cols: 10-Second Form + Presets */}
            <div className="lg:col-span-7 space-y-4">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {STUDIO_PREVIEW_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setHasCustomName(false);
                      setDraft({
                        ...preset.draft,
                        featuredLookSlug: initialLookSlug || preset.draft.featuredLookSlug,
                        });
                      }}
                      className={`px-3 py-1 rounded-full text-[11px] whitespace-nowrap cursor-pointer ${
                        draft.handle === preset.draft.handle ? 'ft-pill-active' : 'ft-pill'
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-[10.5px] font-mono-tech uppercase ft-muted">
                    {pick(locale, { en: 'Studio or Creator Name', es: 'Nombre del Estudio', zh: '品牌 / 设计师名称' })}
                  </span>
                  <input
                    type="text"
                    value={draft.displayName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setHasCustomName(Boolean(val.trim()));
                      setDraft((prev) => ({
                        ...prev,
                        displayName: val,
                        handle: derivePreviewHandle(val, prev.handle),
                      }));
                    }}
                    placeholder="Atelier Sora"
                    className="w-full rounded-xl ft-card px-3.5 py-2.5 text-xs focus:outline-none"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[10.5px] font-mono-tech uppercase ft-muted">
                    {pick(locale, { en: 'Vanity @Handle', es: 'Enlace @handle', zh: '名片域名后缀 (@handle)' })}
                  </span>
                  <div className="flex items-center rounded-xl ft-card px-3.5 py-2.5 text-xs font-mono-tech">
                    <span className="ft-muted mr-0.5">@</span>
                    <input
                      type="text"
                      value={draft.handle}
                      onChange={(e) => {
                        const nextHandle = derivePreviewHandle(e.target.value, 'my_atelier');
                        setDraft((prev) => ({
                          ...prev,
                          handle: nextHandle,
                          displayName: hasCustomName
                            ? prev.displayName
                            : humanizeHandleToTitle(nextHandle) || prev.displayName,
                        }));
                      }}
                      className="w-full bg-transparent focus:outline-none min-w-0"
                    />
                  </div>
                  <HandleAvailabilityBar
                    handle={draft.handle}
                    sessionToken={sessionToken}
                    locale={locale}
                    isPreviewContext={true}
                    onSelectSuggestion={(sug) =>
                      setDraft((prev) => ({
                        ...prev,
                        handle: sug,
                        displayName: hasCustomName
                          ? prev.displayName
                          : humanizeHandleToTitle(sug) || prev.displayName,
                      }))
                    }
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[10.5px] font-mono-tech uppercase ft-muted">
                    {pick(locale, { en: 'Craft Specialty', es: 'Especialidad', zh: '主打风格 / 品类' })}
                  </span>
                  <input
                    type="text"
                    value={draft.specialty}
                    onChange={(e) => setDraft((prev) => ({ ...prev, specialty: e.target.value }))}
                    className="w-full rounded-xl ft-card px-3.5 py-2.5 text-xs focus:outline-none"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[10.5px] font-mono-tech uppercase ft-muted">
                    {pick(locale, { en: 'City & Card Paper Finish', es: 'Ciudad y Acabado', zh: '城市与名片纸质' })}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={draft.location}
                      onChange={(e) => setDraft((prev) => ({ ...prev, location: e.target.value }))}
                      className="flex-1 rounded-xl ft-card px-3 py-2.5 text-xs focus:outline-none min-w-0"
                    />
                    <select
                      value={draft.cardTheme}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          cardTheme: e.target.value as CallingCardTheme,
                        }))
                      }
                      aria-label="Calling card finish"
                      className="rounded-xl ft-card px-2.5 py-2.5 text-xs focus:outline-none"
                    >
                      <option value="linen">{pick(locale, { en: 'Linen', es: 'Lino', zh: '暖亚麻' })}</option>
                      <option value="ivory">{pick(locale, { en: 'Ivory', es: 'Marfil', zh: '象牙白' })}</option>
                      <option value="noir">{pick(locale, { en: 'Noir', es: 'Noir', zh: '曜石黑' })}</option>
                    </select>
                  </div>
                </label>

                <div className="sm:col-span-2 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10.5px] font-mono-tech uppercase ft-muted">
                      {pick(locale, {
                        en: 'Readable Studio Bio (Multi-line supported)',
                        es: 'Biografía Legible del Estudio',
                        zh: '工作室可阅读简介（支持分段 · 1-Click 模板）',
                      })}
                    </span>
                    <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                      {buildReadableBioTemplates(
                        {
                          displayName: draft.displayName,
                          specialty: draft.specialty,
                          location: draft.location,
                        },
                        locale,
                      ).map((tpl) => (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => setDraft((prev) => ({ ...prev, bio: tpl.text }))}
                          className="px-2 py-0.5 rounded-full ft-wash text-[10px] hover:text-[var(--signal-vermilion)] whitespace-nowrap cursor-pointer"
                        >
                          + {tpl.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    value={draft.bio}
                    onChange={(e) => setDraft((prev) => ({ ...prev, bio: e.target.value }))}
                    placeholder={pick(locale, {
                      en: 'Introduce your craft philosophy, fabric GSM standards, and fit inclusivity…',
                      es: 'Presenta tu filosofía artesanal y estándares de ajuste…',
                      zh: '写下你的面料审美、版型理念与身高定制说明…',
                    })}
                    className="w-full rounded-xl ft-card px-3.5 py-2 text-xs leading-relaxed focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={async () => {
                    await copyText('preview-open', previewShareUrl);
                    onOpenPreviewCard(draft, true);
                  }}
                  className="flex-1 px-5 py-3 rounded-full ft-btn-primary text-xs font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {pick(locale, {
                      en: 'Open Live Marketing Preview & Copy Link',
                      es: 'Abrir Vista Previa y Copiar Enlace',
                      zh: '一键打开营销预览并复制分享链接',
                    })}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => void copyText('preview-only', previewShareUrl)}
                  className="px-4 py-3 rounded-full ft-pill text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedKey === 'preview-only' ? (
                    <Check className="w-3.5 h-3.5 text-[var(--signal-sage)]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {copiedKey === 'preview-only'
                      ? pick(locale, { en: 'Link Copied!', es: '¡Copiado!', zh: '链接已复制！' })
                      : pick(locale, { en: 'Copy Link Only', es: 'Solo Copiar', zh: '仅复制预览链接' })}
                  </span>
                </button>
              </div>
            </div>

            {/* Right 5 Cols: Live Tactile Calling Card Miniature Preview */}
            <div className="lg:col-span-5">
              <div
                className="rounded-3xl p-5 space-y-4 shadow-lg transition-colors"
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
                    <span
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-mono-tech text-[9.5px]"
                      style={{ backgroundColor: cardSpec.surface, color: cardSpec.accent }}
                    >
                      <Globe className="w-2.5 h-2.5" />
                      <span className="truncate">{draft.handle}.fashiontalk.app</span>
                    </span>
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
                    className="text-xs leading-[1.68] whitespace-pre-line line-clamp-3"
                    style={{ color: draft.cardTheme === 'noir' ? '#E4DFD5' : '#3A3630' }}
                  >
                    {draft.bio}
                  </p>
                )}

                <div
                  className="rounded-2xl p-3 text-[11px] space-y-1.5"
                  style={{ backgroundColor: cardSpec.surface }}
                >
                  <div className="flex items-center justify-between font-mono-tech text-[10px]">
                    <span style={{ color: cardSpec.accent }}>INCLUDED MARKETING KIT</span>
                    <span>$0 / Free</span>
                  </div>
                  <p className="leading-relaxed" style={{ color: cardSpec.muted }}>
                    {pick(locale, {
                      en: '✓ Chat/X Rich Link Unfurl · ✓ 150–190cm Buyer Fit Link · ✓ Shopify 1-Line SDK · ✓ Claude/ChatGPT MCP Discovery',
                      es: '✓ Tarjeta Social OG · ✓ Enlace de Altura 150–190cm · ✓ Widget Shopify · ✓ Descubrimiento IA MCP',
                      zh: '✓ 微信/X 转发大图卡片 · ✓ 150–190cm 客服测码链 · ✓ Shopify 防退货脚本 · ✓ AI 助手自动检索推荐',
                    })}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: 1-CLICK USE — 4 INSTANT WORKFLOW SCENARIOS */}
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

        {/* TAB 3: 1-CLICK DEPLOY */}
        {tab === 'deploy' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Block 1: Store & Bio Fit Deploy */}
            <div className="p-4 sm:p-5 rounded-2xl ft-card space-y-3 flex flex-col justify-between">
              <div className="space-y-1.5">
                <Store className="w-4 h-4 text-[var(--signal-sage)]" />
                <h3 className="font-editorial text-2xl font-medium">
                  {pick(locale, {
                    en: 'Store & DM Fit Link',
                    es: 'Widget Tienda y DM',
                    zh: '店铺组件与私信测码',
                  })}
                </h3>
                <p className="text-xs ft-secondary">
                  {pick(locale, {
                    en: 'Paste into Shopify in 20s or send a direct DM Fit Link without a website.',
                    es: 'Pega en Shopify en 20s o envía un enlace DM sin web.',
                    zh: '20 秒粘贴进 Shopify，或复制无网站私信测码链发给买家。',
                  })}
                </p>
              </div>

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => void copyText('shopify-one', shopifySnippet)}
                  className="w-full px-3.5 py-2.5 rounded-full ft-btn-primary text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedKey === 'shopify-one' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>
                    {copiedKey === 'shopify-one'
                      ? pick(locale, { en: 'Shopify Liquid Copied!', es: '¡Copiado!', zh: 'Shopify 代码已复制！' })
                      : pick(locale, { en: 'Copy Shopify 1-Line Block', es: 'Copiar Bloque Shopify', zh: '一键复制 Shopify 测码块' })}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => void copyText('dm-one', dmFitKit.dmMessage)}
                  className="w-full px-3.5 py-2 rounded-full ft-pill text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedKey === 'dm-one' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>
                    {copiedKey === 'dm-one'
                      ? pick(locale, { en: 'DM Fit Link Copied!', es: '¡Enlace Copiado!', zh: '私信测码话术已复制！' })
                      : pick(locale, { en: 'Copy No-Website DM Fit Link', es: 'Copiar Enlace DM', zh: '复制无网站私信测码链接' })}
                  </span>
                </button>
              </div>
            </div>

            {/* Block 2: 1-Click Cursor / Claude / ChatGPT MCP Install */}
            <div className="p-4 sm:p-5 rounded-2xl ft-card space-y-3 flex flex-col justify-between">
              <div className="space-y-1.5">
                <Wand2 className="w-4 h-4 text-[var(--signal-vermilion)]" />
                <h3 className="font-editorial text-2xl font-medium">
                  {pick(locale, {
                    en: 'Cursor & Claude MCP',
                    es: 'Cursor y Claude MCP',
                    zh: '接入 Cursor / Claude',
                  })}
                </h3>
                <p className="text-xs ft-secondary">
                  {pick(locale, {
                    en: 'Install our 12-tool Open MCP server in 1 click or copy an AI prompt.',
                    es: 'Instala el servidor MCP en 1 clic o copia el prompt para tu IA.',
                    zh: '一键装入 Cursor / Claude，或复制通用 Agent 提示词。',
                  })}
                </p>
              </div>

              <div className="space-y-2 pt-1">
                <a
                  href={cursorDeepLink}
                  className="w-full px-3.5 py-2.5 rounded-full ft-btn-primary text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>
                    {pick(locale, {
                      en: '1-Click Install in Cursor',
                      es: 'Instalar en Cursor (1 Clic)',
                      zh: '一键安装到 Cursor',
                    })}
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={handleDownloadClaudeJson}
                    className="px-2.5 py-2 rounded-full ft-pill text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    <span>Claude JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void copyText('univ-ai', universalAiPrompt)}
                    className="px-2.5 py-2 rounded-full ft-pill text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    {copiedKey === 'univ-ai' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>
                      {copiedKey === 'univ-ai'
                        ? pick(locale, { en: 'Copied', es: 'Copiado', zh: '已复制' })
                        : pick(locale, { en: 'AI Prompt', es: 'Prompt IA', zh: '复制提示词' })}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {/* Block 3: 1-Command Open-Source Self-Host / Builder Fork */}
            <div className="p-4 sm:p-5 rounded-2xl ft-card space-y-3 flex flex-col justify-between">
              <div className="space-y-1.5">
                <Terminal className="w-4 h-4 ft-secondary" />
                <h3 className="font-editorial text-2xl font-medium">
                  {pick(locale, {
                    en: 'Open-Source Quickstart',
                    es: 'Inicio Open-Source',
                    zh: '开源一行命令启动',
                  })}
                </h3>
                <p className="text-xs ft-secondary">
                  {pick(locale, {
                    en: 'Clone and boot the zero-token-burn Vite + Convex + Worker stack.',
                    es: 'Clona y levanta todo el stack con un solo comando.',
                    zh: '一行命令在本地拉起零算力账单前后端完整架构。',
                  })}
                </p>
                <pre className="p-2.5 rounded-xl ft-wash font-mono-tech text-[10px] leading-relaxed overflow-x-auto">
                  {openSourceQuickstartCmd}
                </pre>
              </div>

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => void copyText('oss-cmd', openSourceQuickstartCmd)}
                  className="w-full px-3.5 py-2.5 rounded-full ft-card hover:border-[var(--ink)] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  {copiedKey === 'oss-cmd' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>
                    {copiedKey === 'oss-cmd'
                      ? pick(locale, { en: 'Command Copied!', es: '¡Comando Copiado!', zh: '启动命令已复制！' })
                      : pick(locale, { en: 'Copy 1-Line Quickstart', es: 'Copiar Comando', zh: '一键复制启动命令' })}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAgentDrawer();
                  }}
                  className="w-full px-3.5 py-2 rounded-full ft-pill text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>
                    {pick(locale, {
                      en: 'Open Studio Keys & BYOK Settings →',
                      es: 'Abrir Claves y Ajustes BYOK →',
                      zh: '打开个人 API Key 与高级设置 →',
                    })}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
};
