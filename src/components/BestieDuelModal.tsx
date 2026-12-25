import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  AlertTriangle,
  Download,
  Loader2,
  Share2,
  X,
} from 'lucide-react';
import { ENV_CONFIG } from '../config/creator';
import { pick } from '../data/i18n';
import { getLocalizedTitle } from '../data/lookLocalization';
import { BestieDuelSpec, evaluateBestieDuel } from '../engine/duelEngine';
import { cmToFeetInches } from '../engine/fitPhysics';
import { STORE_CATEGORY_DEFAULT_LENGTH, StoreFitCategory } from '../engine/urlSpecCodecs';
import { resolveArtDirectionVisual } from '../engine/visualDirector';
import { FashionDesign, Locale, UserFitProfile } from '../types/fashion';
import { TailorRuleIcon } from './AtelierIcons';
import { GarmentImage } from './GarmentImage';

interface BestieDuelModalProps {
  open: boolean;
  onClose: () => void;
  locale: Locale;
  fitProfile: UserFitProfile;
  initialSpec?: Partial<BestieDuelSpec> | null;
  catalogLooks: FashionDesign[];
  onUpdateFitProfile: (next: UserFitProfile) => void;
  onInspectLook: (look: FashionDesign) => void;
  onNotify: (msg: string) => void;
}

const CATEGORIES: Array<{ id: StoreFitCategory; en: string; es: string; zh: string }> = [
  { id: 'coat', en: 'Coat', es: 'Abrigo', zh: '大衣' },
  { id: 'trench', en: 'Trench', es: 'Gabardina', zh: '风衣' },
  { id: 'dress', en: 'Dress', es: 'Vestido', zh: '连衣裙' },
  { id: 'blazer', en: 'Blazer', es: 'Blazer', zh: '西装' },
  { id: 'top', en: 'Knit / Top', es: 'Top / Punto', zh: '针织/衬衫' },
];

export const BestieDuelModal: React.FC<BestieDuelModalProps> = ({
  open,
  onClose,
  locale,
  fitProfile,
  initialSpec,
  catalogLooks,
  onUpdateFitProfile,
  onInspectLook,
  onNotify,
}) => {
  const defaultFriendB = fitProfile.heightCm <= 165 ? 174 : 158;
  const [heightACm, setHeightACm] = useState<number>(
    initialSpec?.heightACm ?? fitProfile.heightCm,
  );
  const [heightBCm, setHeightBCm] = useState<number>(initialSpec?.heightBCm ?? defaultFriendB);
  const [category, setCategory] = useState<StoreFitCategory>(initialSpec?.category ?? 'coat');
  const [garmentLengthCm, setGarmentLengthCm] = useState<number>(
    initialSpec?.garmentLengthCm ?? STORE_CATEGORY_DEFAULT_LENGTH[initialSpec?.category ?? 'coat'],
  );
  const [nameA, setNameA] = useState<string>(initialSpec?.nameA ?? '');
  const [nameB, setNameB] = useState<string>(initialSpec?.nameB ?? '');
  const [copiedLink, setCopiedLink] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initialSpec) {
      const cat = initialSpec.category ?? 'coat';
      const hA = initialSpec.heightACm ?? fitProfile.heightCm;
      setCategory(cat);
      setHeightACm(hA);
      setHeightBCm(initialSpec.heightBCm ?? (hA <= 165 ? 174 : 158));
      setGarmentLengthCm(initialSpec.garmentLengthCm ?? STORE_CATEGORY_DEFAULT_LENGTH[cat]);
      setNameA(initialSpec.nameA ?? '');
      setNameB(initialSpec.nameB ?? '');
    } else {
      setHeightACm(fitProfile.heightCm);
      setHeightBCm(fitProfile.heightCm <= 165 ? 174 : 158);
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

  const siteOrigin =
    typeof window !== 'undefined' && window.location.origin.startsWith('http')
      ? window.location.origin
      : ENV_CONFIG.siteUrl;

  const duel = useMemo(
    () =>
      evaluateBestieDuel(
        {
          heightACm,
          heightBCm,
          category,
          garmentLengthCm,
          nameA: nameA || undefined,
          nameB: nameB || undefined,
        },
        catalogLooks,
        locale,
        fitProfile.unit,
        siteOrigin,
      ),
    [
      heightACm,
      heightBCm,
      category,
      garmentLengthCm,
      nameA,
      nameB,
      catalogLooks,
      locale,
      fitProfile.unit,
      siteOrigin,
    ],
  );

  if (!open) return null;

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(duel.shareUrl);
    } catch {
      // ignore
    }
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
    onNotify(
      pick(locale, {
        en: 'Bestie Duel link copied! Send to your friend or group chat to compare heights.',
        es: '¡Enlace de duelo copiado para enviar a tu amiga!',
        zh: '闺蜜同款身高差对比链接已复制！发给好友点开即可接力换算她的身高。',
      }),
    );
  };

  const handleDownloadDuelPng = async () => {
    if (exportingPng) return;
    setExportingPng(true);
    try {
      const { renderBestieDuelPng } = await import('../engine/viralCardRenderer');
      const png = await renderBestieDuelPng(duel, locale);
      if (!png) return;
      const a = document.createElement('a');
      a.href = png;
      a.download = `fashion-talk-duel-${heightACm}vs${heightBCm}-${garmentLengthCm}cm.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      onNotify(
        pick(locale, {
          en: '4:5 Bestie Height Duel PNG saved — ready for Stories, iMessage, or Xiaohongshu!',
          es: 'Tarjeta 4:5 de Duelo de Estatura guardada.',
          zh: '4:5 闺蜜身高差同款落点图已保存，可直接发小红书 / 闺蜜群 / IG Story！',
        }),
      );
    } finally {
      setExportingPng(false);
    }
  };

  const renderPersonColumn = (
    titleFallback: string,
    nameVal: string,
    onNameChange: (v: string) => void,
    heightVal: number,
    onHeightChange: (h: number) => void,
    verdict: typeof duel.verdictA,
  ) => {
    const cleanOk = verdict.decision === 'buy';
    return (
      <div className="p-4 rounded-2xl ft-card space-y-3">
        <div className="flex items-center justify-between gap-2">
          <input
            type="text"
            value={nameVal}
            onChange={(e) => onNameChange(e.target.value)}
            placeholder={titleFallback}
            maxLength={16}
            className="w-28 px-2.5 py-1 rounded-lg ft-wash text-xs font-medium placeholder:text-[var(--ink-muted)] focus:outline-none"
          />
          <span className="font-mono-tech text-xs font-semibold">
            {heightVal} cm ({cmToFeetInches(heightVal)})
          </span>
        </div>

        <input
          type="range"
          min={145}
          max={205}
          value={heightVal}
          onChange={(e) => onHeightChange(Number(e.target.value))}
          className="atelier-slider"
          aria-label={titleFallback}
        />

        <div
          className={`p-3 rounded-xl border text-xs space-y-1 ${
            cleanOk
              ? 'bg-[var(--signal-sage)]/10 border-[var(--signal-sage)]/30 text-[var(--signal-sage)]'
              : 'bg-[var(--signal-vermilion)]/10 border-[var(--signal-vermilion)]/30 text-[var(--signal-vermilion)]'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5 font-semibold">
            <span className="inline-flex items-center gap-1 truncate">
              {cleanOk ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="truncate">{verdict.buyerZoneLabel}</span>
            </span>
            <span className="font-mono-tech text-[10.5px] shrink-0">
              {verdict.confidenceScore}%
            </span>
          </div>
          <p className="text-[11px] text-[var(--ink)]">
            {verdict.floorClearanceCm >= 0
              ? pick(locale, {
                  en: `${verdict.floorClearanceCm}cm above floor`,
                  es: `${verdict.floorClearanceCm}cm sobre el suelo`,
                  zh: `离地安全余量 ${verdict.floorClearanceCm}cm`,
                })
              : pick(locale, {
                  en: `Drags ${Math.abs(verdict.floorClearanceCm)}cm in flats`,
                  es: `Arrastra ${Math.abs(verdict.floorClearanceCm)}cm`,
                  zh: `穿平底鞋拖地 ${Math.abs(verdict.floorClearanceCm)}cm`,
                })}
          </p>
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/55 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bestie-duel-title"
      onClick={onClose}
    >
      <div
        className="gallery-modal w-full max-w-[740px] max-h-[92vh] overflow-y-auto p-5 sm:p-7 space-y-5 animate-modal-pop"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10.5px] uppercase tracking-[0.16em] text-[var(--signal-vermilion)]">
              <TailorRuleIcon className="w-3.5 h-3.5" />
              {pick(locale, {
                en: 'BESTIE HEIGHT PROPORTION DUEL · /DUEL',
                es: 'DUELO DE ESTATURA ENTRE AMIGAS · /DUEL',
                zh: '闺蜜身高差同款上身落点 PK · /DUEL',
              })}
            </span>
            <h2 id="bestie-duel-title" className="font-editorial text-2xl sm:text-3xl leading-tight">
              {pick(locale, {
                en: 'Same Piece, Two Heights — Who Wears It Where?',
                es: 'Misma Prenda, Dos Estaturas — ¿Dónde Cae en Cada Una?',
                zh: '同一件衣服穿在你和闺蜜身上，衣长落点差多少？',
              })}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Bestie Duel"
            className="w-8 h-8 rounded-full ft-wash flex items-center justify-center ft-muted hover:text-[var(--ink)] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Category + Garment Length Slider */}
        <div className="space-y-3">
          <div className="grid grid-cols-5 gap-1.5">
            {CATEGORIES.map((c) => {
              const active = category === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setCategory(c.id);
                    setGarmentLengthCm(STORE_CATEGORY_DEFAULT_LENGTH[c.id]);
                  }}
                  className={`py-2 px-2 rounded-full text-xs cursor-pointer truncate ${
                    active ? 'ft-btn-primary font-medium' : 'ft-pill'
                  }`}
                >
                  {pick(locale, c)}
                </button>
              );
            })}
          </div>

          <div className="p-3.5 rounded-2xl ft-wash space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="ft-secondary">
                {pick(locale, {
                  en: 'Shared Garment Length',
                  es: 'Largo de la Prenda',
                  zh: '对比单品衣长 / 裙长',
                })}
              </span>
              <span className="font-mono-tech font-semibold">
                {garmentLengthCm} cm ({(garmentLengthCm / 2.54).toFixed(1)}&quot;)
              </span>
            </div>
            <input
              type="range"
              min={36}
              max={155}
              value={garmentLengthCm}
              onChange={(e) => setGarmentLengthCm(Number(e.target.value))}
              className="atelier-slider"
              aria-label="Shared garment length in cm"
            />
          </div>
        </div>

        {/* Side-by-Side Twin Columns + Swap Button */}
        <div className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {renderPersonColumn(
              pick(locale, { en: 'You', es: 'Tú', zh: '我' }),
              nameA,
              setNameA,
              heightACm,
              (h) => {
                setHeightACm(h);
                onUpdateFitProfile({ ...fitProfile, heightCm: h });
              },
              duel.verdictA,
            )}
            {renderPersonColumn(
              pick(locale, { en: 'Bestie', es: 'Amiga', zh: '闺蜜' }),
              nameB,
              setNameB,
              heightBCm,
              setHeightBCm,
              duel.verdictB,
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={() => {
                setHeightACm(heightBCm);
                setHeightBCm(heightACm);
                setNameA(nameB);
                setNameB(nameA);
              }}
              className="px-3 py-1.5 rounded-full ft-pill text-[11.5px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeftRight className="w-3 h-3" />
              <span>
                {pick(locale, {
                  en: 'Swap Left / Right',
                  es: 'Intercambiar',
                  zh: '左右互换身高',
                })}
              </span>
            </button>

            {fitProfile.heightCm !== heightACm && fitProfile.heightCm !== heightBCm && (
              <button
                type="button"
                onClick={() => setHeightACm(fitProfile.heightCm)}
                className="text-[11.5px] font-medium text-[var(--signal-vermilion)] hover:underline cursor-pointer"
              >
                {pick(locale, {
                  en: `Plug in my saved ${fitProfile.heightCm}cm height →`,
                  es: `Usar mi estatura guardada (${fitProfile.heightCm}cm) →`,
                  zh: `代入我保存的 ${fitProfile.heightCm}cm 身高 →`,
                })}
              </button>
            )}
          </div>
        </div>

        {/* Joint Compatibility & Shared Sweet-Spot Banner */}
        <div className="p-4 rounded-2xl ft-card border border-[var(--signal-sage)]/35 space-y-1.5">
          <p className="text-sm font-semibold text-[var(--ink)]">{duel.compatibilityHeadline}</p>
          <p className="text-xs ft-secondary leading-relaxed">{duel.compatibilitySummary}</p>
        </div>

        {/* Indie Studio Pieces Fitting Both Friends */}
        {duel.verdictA.betterIndieMatches.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {duel.verdictA.betterIndieMatches.map((m) => {
              const vis = resolveArtDirectionVisual(m.design);
              return (
                <button
                  key={m.design.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    onInspectLook(m.design);
                  }}
                  className="p-2.5 rounded-2xl ft-card hover:border-[var(--ink)] flex items-center gap-3 text-left cursor-pointer group"
                >
                  <div className="w-10 h-13 rounded-xl overflow-hidden shrink-0 ft-wash">
                    <GarmentImage
                      src={vis.thumbnailUrl}
                      fallbackSrc={vis.imageUrl}
                      primaryHex={m.design.dna.palette[0]?.hex}
                      alt={getLocalizedTitle(m.design, locale)}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold truncate">
                      {getLocalizedTitle(m.design, locale)}
                    </p>
                    <p className="text-[11px] font-mono-tech text-[var(--signal-sage)]">
                      {m.design.authorHandle} · Petite / Standard / Tall
                    </p>
                  </div>
                  <ArrowUpRight className="w-4 h-4 ft-muted group-hover:text-[var(--ink)] shrink-0" />
                </button>
              );
            })}
          </div>
        )}

        {/* Viral Share Footer */}
        <div className="pt-2 border-t border-[var(--whisper-line)] flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyShareLink()}
              className="px-4 py-2.5 rounded-full ft-btn-primary text-xs font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
              <span>
                {pick(locale, {
                  en: 'Copy Bestie Duel Link (/duel)',
                  es: 'Copiar Enlace de Duelo (/duel)',
                  zh: '复制闺蜜身高 PK 链接 (/duel)',
                })}
              </span>
            </button>

            <button
              type="button"
              disabled={exportingPng}
              onClick={() => void handleDownloadDuelPng()}
              className="px-4 py-2.5 rounded-full ft-pill text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              {exportingPng ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>
                {pick(locale, {
                  en: 'Save 4:5 Duel Card PNG',
                  es: 'Guardar Tarjeta 4:5 PNG',
                  zh: '保存 4:5 闺蜜对比图',
                })}
              </span>
            </button>
          </div>
          <span className="text-[11px] ft-muted">
            {pick(locale, {
              en: 'Zero signup · $0 AI tokens',
              es: 'Sin registro · $0 tokens IA',
              zh: '免登录即测 · 零 Token 物理换算',
            })}
          </span>
        </div>
      </div>
    </div>
  );
};
