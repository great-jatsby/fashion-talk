import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Loader2,
  MapPin,
  Ruler,
  Share2,
  Thermometer,
  X,
} from 'lucide-react';
import { ENV_CONFIG } from '../config/creator';
import { pick } from '../data/i18n';
import { getLocalizedTitle } from '../data/lookLocalization';
import {
  buildHeightCityCapsule,
  CAPSULE_DESTINATIONS,
  CapsuleCityId,
  CapsuleSpec,
  resolveCapsuleInitialViewer,
} from '../engine/capsuleEngine';
import { PassportAesthetic } from '../engine/fitPassportEngine';
import { cmToFeetInches, formatBuildLabel } from '../engine/fitPhysics';
import { copyTextSafe, shareOrDownloadViralCardPng } from '../engine/nativeShare';
import { resolveArtDirectionVisual } from '../engine/visualDirector';
import { BodyBuild, FashionDesign, Locale, UserFitProfile } from '../types/fashion';
import { GarmentImage } from './GarmentImage';

interface CapsuleWardrobeModalProps {
  open: boolean;
  locale: Locale;
  fitProfile: UserFitProfile;
  hasSavedFitProfile?: boolean;
  initialSpec?: CapsuleSpec | null;
  catalogLooks: FashionDesign[];
  defaultOwnerName?: string;
  onUpdateFitProfile: (next: UserFitProfile) => void;
  onOpenLook: (look: FashionDesign) => void;
  onOpenStudioCard: (handle: string) => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

const BUILDS: BodyBuild[] = ['petite', 'balanced', 'broad', 'curvy', 'tall'];
const VIBES: Array<{ id: PassportAesthetic; en: string; es: string; zh: string }> = [
  { id: 'eastern', en: 'Neo-Eastern', es: 'Neo-Oriental', zh: '新东方' },
  { id: 'tailoring', en: 'Quiet Tailoring', es: 'Sastrería', zh: '静奢精裁' },
  { id: 'architectural', en: 'Architectural', es: 'Arquitectónico', zh: '建筑先锋' },
  { id: 'linen', en: 'Organic Linen', es: 'Lino Natural', zh: '松弛亚麻' },
];

export const CapsuleWardrobeModal: React.FC<CapsuleWardrobeModalProps> = ({
  open,
  locale,
  fitProfile,
  hasSavedFitProfile = false,
  initialSpec = null,
  catalogLooks,
  defaultOwnerName = '',
  onUpdateFitProfile,
  onOpenLook,
  onOpenStudioCard,
  onNotify,
  onClose,
}) => {
  const [cityId, setCityId] = useState<CapsuleCityId>(initialSpec?.cityId ?? 'tokyo');
  const [tempC, setTempC] = useState<number>(() => {
    if (initialSpec) return initialSpec.tempC;
    return CAPSULE_DESTINATIONS[0].tempC;
  });
  const [vibe, setVibe] = useState<PassportAesthetic>(initialSpec?.vibe ?? 'eastern');
  const [ownerName, setOwnerName] = useState<string>(
    initialSpec?.ownerName ?? defaultOwnerName,
  );
  const initialViewer = useMemo(
    () => resolveCapsuleInitialViewer(initialSpec, fitProfile, hasSavedFitProfile),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [initialSpec],
  );
  const [viewerHeightCm, setViewerHeightCm] = useState<number>(initialViewer.activeHeightCm);
  const [viewerBuild, setViewerBuild] = useState<BodyBuild>(initialViewer.activeBuild);
  const [copiedKey, setCopiedKey] = useState<'link' | 'ai' | null>(null);
  const [exportingPng, setExportingPng] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initialSpec) {
      setCityId(initialSpec.cityId);
      setTempC(initialSpec.tempC);
      setVibe(initialSpec.vibe);
      if (initialSpec.ownerName) setOwnerName(initialSpec.ownerName);
      const nextViewer = resolveCapsuleInitialViewer(initialSpec, fitProfile, hasSavedFitProfile);
      setViewerHeightCm(nextViewer.activeHeightCm);
      setViewerBuild(nextViewer.activeBuild);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialSpec]);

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

  const activeDest = useMemo(
    () => CAPSULE_DESTINATIONS.find((c) => c.id === cityId) ?? CAPSULE_DESTINATIONS[0],
    [cityId],
  );

  const capsule = useMemo(
    () =>
      buildHeightCityCapsule(
        {
          heightCm: viewerHeightCm,
          build: viewerBuild,
          cityId,
          tempC,
          condition: activeDest.condition,
          vibe,
          ownerName: ownerName.trim() || undefined,
        },
        catalogLooks,
        locale,
        origin,
      ),
    [
      viewerHeightCm,
      viewerBuild,
      cityId,
      tempC,
      activeDest.condition,
      vibe,
      ownerName,
      catalogLooks,
      locale,
      origin,
    ],
  );

  if (!open) return null;

  const handleSelectCity = (destId: CapsuleCityId) => {
    const dest = CAPSULE_DESTINATIONS.find((c) => c.id === destId);
    if (!dest) return;
    setCityId(dest.id);
    setTempC(dest.tempC);
    setVibe(dest.defaultVibe);
  };

  const handleHeightChange = (nextH: number) => {
    setViewerHeightCm(nextH);
    onUpdateFitProfile({ ...fitProfile, heightCm: nextH, build: viewerBuild });
  };

  const handleBuildChange = (nextB: BodyBuild) => {
    setViewerBuild(nextB);
    onUpdateFitProfile({ ...fitProfile, heightCm: viewerHeightCm, build: nextB });
  };

  const handleCopyShareLink = async () => {
    await copyTextSafe(capsule.shareUrl);
    setCopiedKey('link');
    window.setTimeout(() => setCopiedKey(null), 2000);
    onNotify(
      pick(locale, {
        en: '3-Piece Capsule link copied! Unfurls a live height & climate card in group chats.',
        es: '¡Enlace de cápsula copiado con tarjeta dinámica para compartir!',
        zh: '三件套胶囊衣橱链接已复制！发到群聊即可自动展开高清身高×气候穿搭卡。',
      }),
    );
  };

  const handleCopyAiPrompt = async () => {
    await copyTextSafe(capsule.aiStylistPrompt);
    setCopiedKey('ai');
    window.setTimeout(() => setCopiedKey(null), 2000);
    onNotify(
      pick(locale, {
        en: '3-day travel styling prompt copied for ChatGPT, Claude, or Gemini!',
        es: '¡Prompt de estilismo copiado para tu IA!',
        zh: '3 日出行叠穿配方已复制，可直接贴给你的个人 AI 生成鞋包搭配！',
      }),
    );
  };

  const handleDownloadMoodboard = async () => {
    if (exportingPng) return;
    setExportingPng(true);
    try {
      const { renderCapsuleMoodboardPng } = await import('../engine/viralCardRenderer');
      const png = await renderCapsuleMoodboardPng(capsule, locale);
      if (!png) return;
      const outcome = await shareOrDownloadViralCardPng({
        pngDataUrl: png,
        filename: `fashion-talk-capsule-${viewerHeightCm}cm-${cityId}.png`,
        title: capsule.headline,
        text: capsule.subline,
        shareUrl: capsule.shareUrl,
      });
      if (outcome === 'downloaded') {
        onNotify(
          pick(locale, {
            en: '4:5 Capsule Moodboard PNG saved & /capsule link copied to clipboard!',
            es: 'Moodboard 4:5 PNG guardado y enlace copiado.',
            zh: '4:5 竖版胶囊画报已保存，胶囊链接已同步复制！',
          }),
        );
      }
    } finally {
      setExportingPng(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[87] bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="capsule-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="gallery-modal w-full max-w-4xl max-h-[93dvh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] p-5 sm:p-7 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-5 animate-sheet-up sm:animate-modal-pop"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)] font-mono-tech text-[10.5px]">
                {capsule.capsuleCode}
              </span>
              <span className="inline-flex items-center gap-1 font-mono-tech text-[11px] text-[var(--signal-sage)]">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>
                  {pick(locale, {
                    en: `${capsule.avgFitScore}% Height Fit · ${capsule.avgThermalScore}% Thermal Match`,
                    es: `${capsule.avgFitScore}% Altura · ${capsule.avgThermalScore}% Clima`,
                    zh: `身高比例 ${capsule.avgFitScore}% · 体感克重 ${capsule.avgThermalScore}%`,
                  })}
                </span>
              </span>
            </div>
            <h2
              id="capsule-modal-title"
              className="font-couture text-2xl sm:text-3xl font-medium leading-tight"
            >
              {capsule.headline}
            </h2>
            <p className="text-xs ft-secondary leading-relaxed">{capsule.subline}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close capsule builder"
            className="w-8 h-8 rounded-full ft-wash flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 1-Tap City & Weather Strip + Height Calibration */}
        <div className="rounded-2xl ft-card p-4 space-y-3.5">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <MapPin className="w-3.5 h-3.5 text-[var(--signal-vermilion)] shrink-0 mr-0.5" />
            {CAPSULE_DESTINATIONS.map((dest) => {
              const active = dest.id === cityId;
              return (
                <button
                  key={dest.id}
                  type="button"
                  onClick={() => handleSelectCity(dest.id)}
                  className={`px-3 py-1.5 rounded-full text-xs whitespace-nowrap cursor-pointer ${
                    active ? 'ft-btn-primary font-medium' : 'ft-pill'
                  }`}
                >
                  {pick(locale, { en: dest.labelEn, es: dest.labelEs, zh: dest.labelZh })}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-center">
            <div className="sm:col-span-5 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1 ft-secondary">
                  <Ruler className="w-3.5 h-3.5 text-[var(--signal-sage)]" />
                  <span>{pick(locale, { en: 'Your Height', es: 'Tu Estatura', zh: '你的身高' })}</span>
                </span>
                <span className="font-mono-tech font-semibold">
                  {viewerHeightCm} cm ({cmToFeetInches(viewerHeightCm)})
                </span>
              </div>
              <input
                type="range"
                min={145}
                max={205}
                value={viewerHeightCm}
                onChange={(e) => handleHeightChange(Number(e.target.value))}
                aria-label="Capsule height in cm"
                className="atelier-slider"
              />
            </div>

            <div className="sm:col-span-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1 ft-secondary">
                  <Thermometer className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
                  <span>{pick(locale, { en: 'Weather', es: 'Clima', zh: '出行温度' })}</span>
                </span>
                <span className="font-mono-tech font-semibold">
                  {tempC}°C ({Math.round((tempC * 9) / 5 + 32)}°F)
                </span>
              </div>
              <input
                type="range"
                min={-5}
                max={36}
                value={tempC}
                onChange={(e) => setTempC(Number(e.target.value))}
                aria-label="Target temperature in Celsius"
                className="atelier-slider"
              />
            </div>

            <div className="sm:col-span-3">
              <input
                type="text"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value.slice(0, 20))}
                placeholder={pick(locale, {
                  en: 'Name on card (optional)',
                  es: 'Tu nombre (opcional)',
                  zh: '卡片署名（选填）',
                })}
                className="w-full rounded-full ft-wash px-3.5 py-2 text-xs placeholder:text-[var(--ink-muted)] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--whisper-line)]">
            <div className="flex flex-wrap items-center gap-1.5">
              {BUILDS.map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => handleBuildChange(b)}
                  className={`px-2.5 py-1 rounded-full text-[11px] cursor-pointer ${
                    viewerBuild === b ? 'ft-pill-active' : 'ft-pill'
                  }`}
                >
                  {formatBuildLabel(b, locale)}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {VIBES.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setVibe(v.id)}
                  className={`px-2.5 py-1 rounded-full text-[11px] cursor-pointer ${
                    vibe === v.id ? 'ft-pill-active' : 'ft-pill'
                  }`}
                >
                  {pick(locale, v)}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 3-Piece Height-Verified & GSM-Layered Capsule Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {capsule.pieces.map((piece) => {
            const vis = resolveArtDirectionVisual(piece.design);
            const title = getLocalizedTitle(piece.design, locale);
            const studioClean = piece.design.authorHandle.replace(/^@/, '');
            return (
              <div
                key={piece.design.id}
                className="rounded-2xl ft-card p-3 flex flex-col justify-between gap-2.5 group"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-1.5 text-[10.5px] font-mono-tech">
                    <span className="text-[var(--signal-vermilion)] font-semibold truncate">
                      {piece.slotLabel}
                    </span>
                    <span className="ft-muted shrink-0">{piece.weightGsm}gsm</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenLook(piece.design);
                    }}
                    className="w-full relative aspect-[3/4] rounded-xl overflow-hidden ft-wash block cursor-pointer"
                  >
                    <GarmentImage
                      src={vis.thumbnailUrl}
                      fallbackSrc={vis.imageUrl}
                      alt={title}
                      primaryHex={piece.design.dna.palette[0]?.hex}
                      className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-500"
                    />
                    <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-1">
                      <span className="px-2 py-0.5 rounded-full bg-black/78 text-white font-mono-tech text-[10px]">
                        {piece.recommendedSize} · {piece.fitScore}% Fit
                      </span>
                      {piece.noDragVerified && (
                        <span className="px-2 py-0.5 rounded-full bg-[#2D5944]/90 text-white text-[10px] font-medium">
                          {pick(locale, { en: 'No-Drag ✓', es: 'Sin Arrastrar ✓', zh: '不拖地 ✓' })}
                        </span>
                      )}
                    </div>
                  </button>

                  <div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenLook(piece.design);
                      }}
                      className="text-left font-couture text-lg font-medium leading-snug hover:text-[var(--signal-vermilion)] cursor-pointer line-clamp-1"
                    >
                      {title}
                    </button>
                    <p className="text-[11px] ft-secondary truncate">
                      {piece.hemZoneLabel}
                      {piece.tailorHint ? ` · ${piece.tailorHint}` : ''}
                    </p>
                  </div>
                </div>

                <div className="pt-2 border-t border-[var(--whisper-line)] flex items-center justify-between text-[11px]">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenStudioCard(studioClean);
                    }}
                    className="ft-muted hover:text-[var(--ink)] font-mono-tech truncate cursor-pointer"
                  >
                    {piece.design.authorHandle}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenLook(piece.design);
                    }}
                    className="text-[var(--signal-vermilion)] font-medium inline-flex items-center gap-0.5 cursor-pointer shrink-0"
                  >
                    <span>{pick(locale, { en: 'Customize', es: 'Editar', zh: '微调改款' })}</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Chromatic Harmony Bar + Viral Share Actions */}
        <div className="pt-2 border-t border-[var(--whisper-line)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-[10.5px] font-mono-tech uppercase tracking-wider ft-muted">
              {pick(locale, { en: 'Palette', es: 'Paleta', zh: '胶囊色卡' })}
            </span>
            <div className="flex items-center gap-1.5">
              {capsule.harmonySwatches.map((hex) => (
                <span
                  key={hex}
                  title={hex}
                  className="w-5 h-5 rounded-full ring-1 ring-black/15"
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyShareLink()}
              className="px-4 py-2.5 rounded-full ft-btn-primary text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedKey === 'link' ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Share2 className="w-3.5 h-3.5" />
              )}
              <span>
                {copiedKey === 'link'
                  ? pick(locale, { en: 'Capsule Link Copied!', es: '¡Enlace Copiado!', zh: '胶囊链接已复制！' })
                  : pick(locale, {
                      en: 'Share Capsule Card (/capsule)',
                      es: 'Compartir Cápsula (/capsule)',
                      zh: '复制身高×城市胶囊卡链接',
                    })}
              </span>
            </button>

            <button
              type="button"
              disabled={exportingPng}
              onClick={() => void handleDownloadMoodboard()}
              className="px-3.5 py-2.5 rounded-full ft-pill text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              {exportingPng ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
              )}
              <span>
                {pick(locale, {
                  en: '4:5 Moodboard PNG',
                  es: 'Moodboard 4:5 PNG',
                  zh: '保存 4:5 穿搭画报',
                })}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopyAiPrompt()}
              className="px-3.5 py-2.5 rounded-full ft-pill text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedKey === 'ai' ? (
                <Check className="w-3.5 h-3.5 text-[var(--signal-sage)]" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-[var(--signal-sage)]" />
              )}
              <span>
                {pick(locale, {
                  en: '3-Day AI Packing Brief',
                  es: 'Prompt 3 Días IA',
                  zh: '复制 3 日出行 AI 搭配词',
                })}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};
