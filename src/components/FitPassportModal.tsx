import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  IdCard,
  Loader2,
  Ruler,
  Share2,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { ENV_CONFIG } from '../config/creator';
import { pick } from '../data/i18n';
import { getLocalizedTitle } from '../data/lookLocalization';
import {
  createCleanZeroTypingStudioDraft,
  derivePreviewHandle,
  StudioCardPreviewDraft,
} from '../engine/cardPreviewCodec';
import {
  computeFriendTwinDuel,
  computeSilhouettePassport,
  FitPassportSpec,
  PassportAesthetic,
  resolveTwinUrlHydration,
} from '../engine/fitPassportEngine';
import { formatBuildLabel } from '../engine/fitPhysics';
import { copyTextSafe, shareOrDownloadViralCardPng } from '../engine/nativeShare';
import { resolveArtDirectionVisual } from '../engine/visualDirector';
import { BodyBuild, FashionDesign, Locale, UserFitProfile } from '../types/fashion';
import { GarmentImage } from './GarmentImage';

interface FitPassportModalProps {
  open: boolean;
  fitProfile: UserFitProfile;
  hasSavedFitProfile?: boolean;
  catalogLooks: FashionDesign[];
  locale: Locale;
  friendSpec?: FitPassportSpec | null;
  defaultDisplayName?: string;
  onUpdateFitProfile: (next: UserFitProfile) => void;
  onOpenLook: (look: FashionDesign) => void;
  onOpenStudioCard: (handle: string) => void;
  onCreateCallingCardFromTaste: (draft: StudioCardPreviewDraft) => void;
  onOpenCapsuleBuilder?: () => void;
  onClose: () => void;
}

const BUILDS: BodyBuild[] = ['petite', 'balanced', 'broad', 'curvy', 'tall'];

const AESTHETICS: Array<{
  id: PassportAesthetic;
  en: string;
  es: string;
  zh: string;
}> = [
  { id: 'eastern', en: 'Neo-Eastern', es: 'Neo-Oriental', zh: '新东方' },
  { id: 'tailoring', en: 'Quiet Tailoring', es: 'Sastrería', zh: '静奢精裁' },
  { id: 'architectural', en: 'Architectural', es: 'Arquitectónico', zh: '建筑先锋' },
  { id: 'linen', en: 'Organic Linen', es: 'Lino Natural', zh: '松弛亚麻' },
];

export const FitPassportModal: React.FC<FitPassportModalProps> = ({
  open,
  fitProfile,
  hasSavedFitProfile = false,
  catalogLooks,
  locale,
  friendSpec = null,
  defaultDisplayName = '',
  onUpdateFitProfile,
  onOpenLook,
  onOpenStudioCard,
  onCreateCallingCardFromTaste,
  onOpenCapsuleBuilder,
  onClose,
}) => {
  const hydration = useMemo(
    () => resolveTwinUrlHydration(friendSpec, fitProfile, hasSavedFitProfile),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [friendSpec],
  );
  const [viewerHeightCm, setViewerHeightCm] = useState<number>(hydration.adoptedProfile.heightCm);
  const [viewerBuild, setViewerBuild] = useState<BodyBuild>(hydration.adoptedProfile.build);
  const [aesthetic, setAesthetic] = useState<PassportAesthetic>(hydration.adoptedAesthetic);
  const [displayName, setDisplayName] = useState<string>(defaultDisplayName);
  const [copiedLink, setCopiedLink] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);

  useEffect(() => {
    if (!open) return;
    const nextHydration = resolveTwinUrlHydration(friendSpec, fitProfile, hasSavedFitProfile);
    setViewerHeightCm(nextHydration.adoptedProfile.heightCm);
    setViewerBuild(nextHydration.adoptedProfile.build);
    if (friendSpec) {
      setAesthetic(nextHydration.adoptedAesthetic);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, friendSpec]);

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

  const mySpec: FitPassportSpec = useMemo(
    () => ({
      heightCm: viewerHeightCm,
      build: viewerBuild,
      aesthetic,
      displayName: displayName.trim() || undefined,
    }),
    [viewerHeightCm, viewerBuild, aesthetic, displayName],
  );

  const passport = useMemo(
    () => computeSilhouettePassport(mySpec, catalogLooks, locale, origin),
    [mySpec, catalogLooks, locale, origin],
  );

  const activeDuelTarget = hydration.duelFriendSpec;
  const duel = useMemo(
    () =>
      activeDuelTarget &&
      (activeDuelTarget.heightCm !== viewerHeightCm ||
        Boolean(activeDuelTarget.displayName?.trim()))
        ? computeFriendTwinDuel(mySpec, activeDuelTarget, catalogLooks, locale)
        : null,
    [activeDuelTarget, viewerHeightCm, mySpec, catalogLooks, locale],
  );

  if (!open) return null;

  const handleCopyTwinLink = async () => {
    if (await copyTextSafe(passport.shareUrl)) {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${passport.code} · Silhouette Passport`,
          text: pick(locale, {
            en: `My golden midi coat length is ${passport.midiSweetCm[0]}–${passport.midiSweetCm[1]}cm (max safe ${passport.maxiSafeCeilingCm}cm). Compare yours:`,
            es: `Mi largo midi ideal es ${passport.midiSweetCm[0]}–${passport.midiSweetCm[1]}cm. Compara tu altura:`,
            zh: `我的显高风衣黄金衣长是 ${passport.midiSweetCm[0]}–${passport.midiSweetCm[1]}cm（不拖地上限 ${passport.maxiSafeCeilingCm}cm），点开测测我们差多少：`,
          }),
          url: passport.shareUrl,
        });
        return;
      } catch {
        // fallback to copy
      }
    }
    await handleCopyTwinLink();
  };

  const handleDownloadPng = async () => {
    if (exportingPng) return;
    setExportingPng(true);
    try {
      const { renderFitPassportPng } = await import('../engine/viralCardRenderer');
      const dataUrl = await renderFitPassportPng(passport, locale);
      if (!dataUrl) return;
      await shareOrDownloadViralCardPng({
        pngDataUrl: dataUrl,
        filename: `fashion-talk-passport-${passport.heightCm}cm.png`,
        title: `${passport.code} · Silhouette Passport`,
        text: `${passport.heightFormatted} · ${passport.archetypeTitle}`,
        shareUrl: passport.shareUrl,
      });
    } finally {
      setExportingPng(false);
    }
  };

  const handleConvertTasteToStudioCard = () => {
    const cleanName = displayName.trim() || 'Atelier Twin';
    const handle = derivePreviewHandle(cleanName, `studio_${passport.heightCm}`);
    const topSlug = passport.topMatches[0]?.design.slug || 'ft-001-rain-night-trench';
    const craftId =
      aesthetic === 'eastern'
        ? 'eastern-atelier'
        : aesthetic === 'linen'
          ? 'linen-slow'
          : 'tailoring';
    const cleanDraft = createCleanZeroTypingStudioDraft({
      displayName: cleanName,
      craftId,
      locale,
      featuredLookSlug: topSlug,
    });
    onCreateCallingCardFromTaste({
      ...cleanDraft,
      handle,
      specialty: `${passport.archetypeTitle} · ${passport.idealGsmRange[0]}–${passport.idealGsmRange[1]}gsm`,
    });
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[86] bg-[#141312]/50 backdrop-blur-[6px] flex items-end sm:items-center justify-center sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Silhouette & Fit Twin Passport"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] bg-[var(--canvas)] text-[var(--ink)] shadow-2xl border border-[var(--whisper-line)] p-5 sm:p-7 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-5 animate-page-enter"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-[var(--ink)]/15 mx-auto -mt-1" />

        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)] font-mono-tech text-[10.5px]">
                {passport.code}
              </span>
              <span className="text-xs ft-muted">{passport.archetypeTitle}</span>
            </div>
            <h2 className="font-couture text-2xl sm:text-3xl font-medium leading-tight">
              {pick(locale, {
                en: 'Your Golden Garment Length Passport',
                es: 'Tu Pasaporte de Largo y Silueta',
                zh: '你的专属黄金衣长与廓形护照',
              })}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full ft-wash flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Close passport"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Friend Twin Duel Banner (Activates automatically when opening a friend's /twin?h=... link!) */}
        {duel && friendSpec && (
          <div className="rounded-2xl ft-card p-4 border border-[var(--signal-vermilion)]/35 space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[var(--signal-vermilion)] inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                <span>
                  {pick(locale, {
                    en: `Proportion Duel · You (${passport.heightCm}cm) vs ${friendSpec.displayName || `${friendSpec.heightCm}cm`}`,
                    es: `Comparación · Tú (${passport.heightCm}cm) vs ${friendSpec.displayName || `${friendSpec.heightCm}cm`}`,
                    zh: `好友比例同框 · 你 (${passport.heightCm}cm) vs ${friendSpec.displayName || `${friendSpec.heightCm}cm`}`,
                  })}
                </span>
              </span>
              <span className="font-mono-tech text-[11px] ft-muted">
                {duel.heightDiffCm >= 0 ? `+${duel.heightDiffCm}cm` : `${duel.heightDiffCm}cm`}
              </span>
            </div>
            <p className="text-xs ft-secondary leading-relaxed">{duel.summaryLine}</p>
            {duel.sharedBestLook && (
              <button
                type="button"
                onClick={() => {
                  onOpenLook(duel.sharedBestLook!.design);
                  onClose();
                }}
                className="text-xs font-medium text-[var(--signal-sage)] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>
                  {pick(locale, {
                    en: `Best shared piece for both of you (${duel.sharedBestLook.jointScore}% match): ${getLocalizedTitle(duel.sharedBestLook.design, locale)} →`,
                    es: `Mejor prenda compartida (${duel.sharedBestLook.jointScore}%): ${getLocalizedTitle(duel.sharedBestLook.design, locale)} →`,
                    zh: `两人同穿都不踩雷冠军款（综合 ${duel.sharedBestLook.jointScore}% 匹配）：${getLocalizedTitle(duel.sharedBestLook.design, locale)} →`,
                  })}
                </span>
              </button>
            )}
          </div>
        )}

        {/* 10-Second Interactive Controls */}
        <div className="rounded-2xl ft-card p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
            <div className="sm:col-span-7 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium inline-flex items-center gap-1.5">
                  <Ruler className="w-3.5 h-3.5 text-[var(--signal-sage)]" />
                  <span>{passport.heightFormatted}</span>
                </span>
              </div>
              <input
                type="range"
                min={145}
                max={205}
                value={viewerHeightCm}
                onChange={(e) => {
                  const nextH = Number(e.target.value);
                  setViewerHeightCm(nextH);
                  onUpdateFitProfile({ ...fitProfile, heightCm: nextH, build: viewerBuild });
                }}
                aria-label="Height in cm"
                className="atelier-slider"
              />
            </div>

            <div className="sm:col-span-5">
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value.slice(0, 20))}
                placeholder={pick(locale, {
                  en: 'Your name on card (optional)',
                  es: 'Tu nombre (opcional)',
                  zh: '署名昵称（可选，方便好友对比）',
                })}
                className="w-full rounded-full ft-wash px-3.5 py-2 text-xs placeholder:text-[var(--ink-muted)] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {BUILDS.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => {
                  setViewerBuild(b);
                  onUpdateFitProfile({ ...fitProfile, heightCm: viewerHeightCm, build: b });
                }}
                className={`px-3 py-1 rounded-full text-xs cursor-pointer ${
                  viewerBuild === b
                    ? 'bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)] font-semibold'
                    : 'ft-pill'
                }`}
              >
                {formatBuildLabel(b, locale)}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[var(--whisper-line)]">
            {AESTHETICS.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setAesthetic(a.id)}
                className={`px-3 py-1 rounded-full text-xs cursor-pointer ${
                  aesthetic === a.id ? 'ft-pill-active' : 'ft-pill'
                }`}
              >
                {pick(locale, a)}
              </button>
            ))}
          </div>
        </div>

        {/* 3 Golden Length Numbers (High-Value Saveable Card!) */}
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-2xl ft-card p-3.5 space-y-1">
            <p className="text-[10.5px] ft-muted">
              {pick(locale, { en: 'Cropped Jacket', es: 'Chaqueta Corta', zh: '短夹克黄金衣长' })}
            </p>
            <p className="font-mono-tech text-base sm:text-xl font-semibold">
              {passport.croppedSweetCm[0]}–{passport.croppedSweetCm[1]}cm
            </p>
          </div>

          <div className="rounded-2xl ft-card p-3.5 space-y-1 ring-1 ring-[var(--signal-sage)]/30">
            <p className="text-[10.5px] text-[var(--signal-sage)] font-medium">
              {pick(locale, { en: 'Golden Midi Coat', es: 'Abrigo Midi Ideal', zh: '风衣显高甜区' })}
            </p>
            <p className="font-mono-tech text-base sm:text-xl font-semibold text-[var(--signal-sage)]">
              {passport.midiSweetCm[0]}–{passport.midiSweetCm[1]}cm
            </p>
          </div>

          <div className="rounded-2xl ft-card p-3.5 space-y-1 ring-1 ring-[var(--signal-vermilion)]/25">
            <p className="text-[10.5px] text-[var(--signal-vermilion)] font-medium">
              {pick(locale, { en: 'No-Drag Ceiling', es: 'Límite Maxi Seguro', zh: '不拖地安全上限' })}
            </p>
            <p className="font-mono-tech text-base sm:text-xl font-semibold text-[var(--signal-vermilion)]">
              ≤ {passport.maxiSafeCeilingCm}cm
            </p>
          </div>
        </div>

        {/* Top 3 Instant-Match Garments */}
        <div className="grid grid-cols-3 gap-2.5">
          {passport.topMatches.map((m) => {
            const vis = resolveArtDirectionVisual(m.design);
            const title = getLocalizedTitle(m.design, locale);
            return (
              <button
                key={m.design.id}
                type="button"
                onClick={() => {
                  onOpenLook(m.design);
                  onClose();
                }}
                className="text-left rounded-2xl ft-card p-2 space-y-1.5 group cursor-pointer"
              >
                <div className="relative aspect-[3/4] rounded-xl overflow-hidden ft-wash">
                  <GarmentImage
                    src={vis.thumbnailUrl}
                    fallbackSrc={vis.imageUrl}
                    alt={title}
                    primaryHex={m.design.dna.palette[0]?.hex}
                    className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform"
                  />
                  <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-full bg-black/75 text-white font-mono-tech text-[9.5px]">
                    {m.recommendedSize} · {m.fitScore}%
                  </span>
                </div>
                <p className="text-[11.5px] font-medium truncate px-0.5">{title}</p>
              </button>
            );
          })}
        </div>

        {/* Viral Share & Creator Conversion Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="px-4 py-2.5 rounded-full ft-btn-primary text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
              <span>
                {copiedLink
                  ? pick(locale, { en: 'Twin Link Copied!', es: '¡Enlace Copiado!', zh: '同框对比链已复制！' })
                  : pick(locale, {
                      en: 'Compare Height With a Friend',
                      es: 'Comparar con un Amigo',
                      zh: '发给好友测身高差同框',
                    })}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopyTwinLink()}
              className="px-3.5 py-2.5 rounded-full ft-pill text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{pick(locale, { en: 'Copy Link', es: 'Copiar', zh: '复制链接' })}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleDownloadPng()}
              disabled={exportingPng}
              className="px-3.5 py-2.5 rounded-full ft-pill text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              {exportingPng ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
              )}
              <span>{pick(locale, { en: '4:5 Passport PNG', es: 'PNG 4:5', zh: '保存 4:5 护照图' })}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            {onOpenCapsuleBuilder && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCapsuleBuilder();
                }}
                className="font-medium text-[var(--signal-sage)] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Sparkles className="w-3 h-3" />
                <span>
                  {pick(locale, {
                    en: '3-Piece City Capsule →',
                    es: 'Cápsula 3 Piezas →',
                    zh: '生成我的三件套胶囊 →',
                  })}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onOpenStudioCard(passport.topStudioHandle);
                onClose();
              }}
              className="ft-secondary hover:text-[var(--ink)] inline-flex items-center gap-1 cursor-pointer"
            >
              <span>@{passport.topStudioHandle}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                handleConvertTasteToStudioCard();
                onClose();
              }}
              className="font-medium text-[var(--signal-vermilion)] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <IdCard className="w-3.5 h-3.5" />
              <span>
                {pick(locale, {
                  en: 'Create Studio Card →',
                  es: 'Crear Tarjeta →',
                  zh: '按此审美生成我的名片 →',
                })}
              </span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};
