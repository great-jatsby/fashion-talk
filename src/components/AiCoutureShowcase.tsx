import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Columns2,
  Eye,
} from 'lucide-react';
import {
  AI_SHOWCASE_CASES,
  AiShowcaseCaseStudy,
  AiShowcaseVariant,
} from '../data/aiShowcaseCases';
import { pick } from '../data/i18n';
import { resolvePinTooltipPlacement } from '../engine/layoutBudget';
import { FashionDesign, Locale } from '../types/fashion';

interface AiCoutureShowcaseProps {
  feedLooks: FashionDesign[];
  locale: Locale;
  onOpenVariantInAtelier: (
    baseLook: FashionDesign,
    spokenBrief: string,
    preRenderedImageUrl: string,
  ) => void;
  onOpenAiPlaybook: (
    baseLook: FashionDesign,
    variant: AiShowcaseVariant,
    caseStudy: AiShowcaseCaseStudy,
  ) => void;
  onOpenDesignerCard: (handle: string) => void;
}

/**
 * Interactive Pre-Processed AI Couture Showcase:
 * - Mobile (< 640px): Fits 100% inside a single phone viewport! Single-row case/mode header,
 *   in-frame thumb-reachable dye-swatch pills so tapping morphs the photo live without scrolling,
 *   compact 2-line spoken brief, and a side-by-side 2-button CTA bar.
 * - Desktop (>= 640px): Spacious 12-column editorial monograph plate.
 */
export const AiCoutureShowcase: React.FC<AiCoutureShowcaseProps> = ({
  feedLooks,
  locale,
  onOpenVariantInAtelier,
  onOpenAiPlaybook,
  onOpenDesignerCard,
}) => {
  const [caseIdx, setCaseIdx] = useState(0);
  const [variantIdx, setVariantIdx] = useState(0);
  const [viewMode, setViewMode] = useState<'split' | 'full'>('split');
  const [splitPct, setSplitPct] = useState(36);
  const [sweepNonce, setSweepNonce] = useState(0);
  const [activePinId, setActivePinId] = useState<string | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const activeCase = AI_SHOWCASE_CASES[caseIdx] ?? AI_SHOWCASE_CASES[0];
  const activeVariant =
    activeCase.variants[variantIdx] ?? activeCase.variants[0];

  const matchedLook =
    feedLooks.find((l) => l.slug === activeCase.sourceSlug) ?? feedLooks[0];

  const triggerSweep = () => {
    setSweepNonce((n) => n + 1);
  };

  const handleSelectCase = (nextIdx: number) => {
    setCaseIdx(nextIdx);
    setVariantIdx(0);
    setActivePinId(null);
    setSplitPct(36);
    triggerSweep();
  };

  const handleSelectVariant = (nextVarIdx: number) => {
    setVariantIdx(nextVarIdx);
    setActivePinId(null);
    triggerSweep();
  };

  const updateSplitFromClientX = (clientX: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const raw = ((clientX - rect.left) / rect.width) * 100;
    setSplitPct(Math.max(8, Math.min(92, Math.round(raw))));
  };

  return (
    <div className="rounded-[22px] sm:rounded-[26px] ft-monograph-plate p-3 sm:p-5 space-y-3 sm:space-y-4">
      {/* Top Bar: Single-Row Case Study Switcher + Split/Pins Toggle (Ring-safe gutter, never clips!) */}
      <div className="flex items-center justify-between gap-2">
        <div className="ft-scroll-strip flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0">
          {AI_SHOWCASE_CASES.map((cs, idx) => {
            const isSelected = idx === caseIdx;
            return (
              <button
                key={cs.id}
                type="button"
                onClick={() => handleSelectCase(idx)}
                className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full text-[11px] sm:text-[11.5px] whitespace-nowrap cursor-pointer ${
                  isSelected ? 'ft-pill-active' : 'ft-pill'
                }`}
              >
                <span>
                  {pick(locale, {
                    en: idx === 0 ? 'Song Trench' : 'Sculpted Blazer',
                    es: idx === 0 ? 'Gabardina Song' : 'Blazer Escultural',
                    zh: idx === 0 ? '宋领风衣' : '建筑西装',
                  })}
                </span>
              </button>
            );
          })}
        </div>

        <div className="inline-flex items-center gap-0.5 p-0.5 rounded-full ft-wash text-[10.5px] sm:text-[11px] shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('split')}
            className={`px-2 sm:px-2.5 py-1 rounded-full inline-flex items-center gap-1 cursor-pointer ${
              viewMode === 'split' ? 'ft-pill-active' : 'ft-secondary'
            }`}
          >
            <Columns2 className="w-3 h-3" />
            <span>{pick(locale, { en: 'Split', es: 'Cortina', zh: '拉帘' })}</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('full')}
            className={`px-2 sm:px-2.5 py-1 rounded-full inline-flex items-center gap-1 cursor-pointer ${
              viewMode === 'full' ? 'ft-pill-active' : 'ft-secondary'
            }`}
          >
            <Eye className="w-3 h-3" />
            <span>{pick(locale, { en: 'Pins', es: 'Detalles', zh: '标注' })}</span>
          </button>
        </div>
      </div>

      {/* Centerpiece Grid: Interactive Couture Stage + Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-4 items-start">
        {/* Left 7 Cols: Interactive Optical Split-Curtain Stage (4:5 on Mobile so entire card fits 1 screen; 3:4 on Desktop) */}
        <div className="sm:col-span-7 w-full min-w-0">
          <div
            ref={stageRef}
            onPointerDown={(e) => {
              if (viewMode !== 'split') return;
              draggingRef.current = true;
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              updateSplitFromClientX(e.clientX);
            }}
            onPointerMove={(e) => {
              if (!draggingRef.current || viewMode !== 'split') return;
              updateSplitFromClientX(e.clientX);
            }}
            onPointerUp={() => {
              draggingRef.current = false;
            }}
            onPointerCancel={() => {
              draggingRef.current = false;
            }}
            className={`relative w-full aspect-[4/5] sm:aspect-[3/4] rounded-2xl overflow-hidden ft-wash select-none ${
              viewMode === 'split' ? 'cursor-ew-resize touch-none' : ''
            }`}
          >
            {/* Base Layer: Pre-Processed Real AI Re-Materialized Couture Plate */}
            <img
              src={activeVariant.imageUrl}
              alt={pick(locale, {
                en: activeVariant.titleEn,
                es: activeVariant.titleEs,
                zh: activeVariant.titleZh,
              })}
              width={600}
              height={800}
              fetchPriority="high"
              decoding="async"
              className="w-full h-full object-cover object-top transition-opacity duration-300"
              draggable={false}
            />

            {/* Left Clipped Layer (v1 Original Photograph) when in Split-Curtain mode */}
            {viewMode === 'split' && (
              <div
                className="absolute inset-0 overflow-hidden pointer-events-none"
                style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
              >
                <img
                  src={activeCase.originalImageUrl}
                  alt="Original v1 garment"
                  width={600}
                  height={800}
                  decoding="async"
                  className="w-full h-full object-cover object-top"
                  draggable={false}
                />
              </div>
            )}

            {/* Optical AI Re-Materialization Light Sweep on Variant Change */}
            <div
              key={sweepNonce}
              className="pointer-events-none absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/35 to-transparent animate-ai-sweep"
            />

            {/* Split Divider Hairline & Tactile Pill Handle (positioned at bottom-12 so it never collides with torso anatomy pins) */}
            {viewMode === 'split' && (
              <div
                className="pointer-events-none absolute inset-y-0 w-[1.5px] bg-white/90 shadow-[0_0_12px_rgba(0,0,0,0.45)]"
                style={{ left: `${splitPct}%` }}
              >
                <div className="absolute bottom-12 -translate-x-1/2 px-2 py-0.5 rounded-full bg-[#141416]/88 text-white text-[10px] font-mono-tech tracking-wider shadow-lg whitespace-nowrap border border-white/20">
                  v1 ⇄ AI
                </div>
              </div>
            )}

            {/* Interactive Couture Anatomy Pins (Edge-clamped via resolvePinTooltipPlacement so labels never clip) */}
            {activeVariant.pins.map((pin, idx) => {
              const hiddenBehindLeftCurtain =
                viewMode === 'split' && pin.xPct < splitPct + 4;
              if (hiddenBehindLeftCurtain) return null;
              const isPinOpen =
                activePinId === pin.id || (viewMode === 'full' && idx === 0 && !activePinId);
              const placement = resolvePinTooltipPlacement(pin.xPct, pin.yPct);
              return (
                <div
                  key={pin.id}
                  style={{ left: `${pin.xPct}%`, top: `${pin.yPct}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 z-10"
                >
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      setActivePinId((cur) => (cur === pin.id ? null : pin.id));
                    }}
                    className="w-6 h-6 rounded-full bg-[#141416]/85 text-white border border-white/60 shadow-md flex items-center justify-center text-[10px] font-mono-tech cursor-pointer hover:scale-110 transition-transform"
                    aria-label={pin.labelEn}
                  >
                    {idx + 1}
                  </button>
                  {isPinOpen && (
                    <div
                      className={`absolute ${placement.positionClassName} px-2.5 py-1 rounded-lg bg-[#141416]/92 backdrop-blur-md text-white text-[10.5px] font-medium whitespace-nowrap shadow-lg border border-white/15 pointer-events-none z-20`}
                    >
                      {pick(locale, {
                        en: pin.labelEn,
                        es: pin.labelEs,
                        zh: pin.labelZh,
                      })}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Top Badges */}
            <div className="pointer-events-none absolute top-2.5 sm:top-3 inset-x-2.5 sm:inset-x-3 flex items-center justify-between gap-2 text-[10px] sm:text-[10.5px]">
              {viewMode === 'split' ? (
                <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-black/65 backdrop-blur-md text-white/95 font-mono-tech">
                  {pick(locale, { en: 'v1 Original', es: 'v1 Original', zh: 'v1 原版' })}
                </span>
              ) : (
                <span />
              )}
              <span className="px-2.5 py-0.5 sm:py-1 rounded-full bg-white/92 backdrop-blur-md text-[#141416] font-medium inline-flex items-center gap-1.5 shadow-sm max-w-[70%] truncate">
                <span
                  className="w-2 h-2 rounded-full shrink-0 ring-1 ring-black/15"
                  style={{ backgroundColor: activeVariant.swatchHex }}
                />
                <span className="truncate">
                  {pick(locale, {
                    en: activeVariant.badgeEn,
                    es: activeVariant.badgeEs,
                    zh: activeVariant.badgeZh,
                  })}
                </span>
              </span>
            </div>

            {/* Bottom Overlay: Fit Telemetry + Mobile In-Frame Thumb Swatch Switcher */}
            <div className="absolute bottom-2.5 sm:bottom-3 inset-x-2.5 sm:inset-x-3 flex items-center justify-between gap-2 z-20">
              <span className="pointer-events-none px-2.5 py-1 rounded-full bg-[#141416]/82 backdrop-blur-md text-white text-[10px] sm:text-[10.5px] font-mono-tech truncate">
                {activeCase.originalGsm}g→{activeVariant.gsm}g · 158cm {activeVariant.fit158Score}%
              </span>

              {/* Mobile-Only In-Frame Dye-Swatch Pills so tapping swaps the photo live without scrolling! */}
              {activeCase.variants.length > 1 && (
                <div
                  onPointerDown={(e) => e.stopPropagation()}
                  className="sm:hidden inline-flex items-center gap-1 p-1 rounded-full bg-white/92 backdrop-blur-md shadow-md"
                >
                  {activeCase.variants.map((v, idx) => {
                    const selected = idx === variantIdx;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectVariant(idx);
                        }}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-medium inline-flex items-center gap-1 cursor-pointer ${
                          selected
                            ? 'bg-[#141416] text-white'
                            : 'text-[#141416]/75'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full ring-1 ring-black/20 shrink-0"
                          style={{ backgroundColor: v.swatchHex }}
                        />
                        <span>v{idx + 2}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Compact Footer (< 640px): 2-Line Brief + Side-by-Side 2-Button CTA Bar */}
        <div className="sm:hidden space-y-2.5">
          <div className="rounded-xl ft-wash px-3 py-2 flex items-start justify-between gap-2">
            <p className="font-couture italic text-[13.5px] leading-snug line-clamp-2 flex-1">
              “
              {pick(locale, {
                en: activeVariant.spokenPromptEn,
                es: activeVariant.spokenPromptEs,
                zh: activeVariant.spokenPromptZh,
              })}
              ”
            </p>
            <button
              type="button"
              onClick={() => onOpenDesignerCard(activeCase.studioHandle)}
              className="text-[10.5px] font-mono-tech text-[var(--signal-vermilion)] shrink-0 pt-0.5 cursor-pointer"
            >
              @{activeCase.studioHandle}
            </button>
          </div>

          {matchedLook && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onOpenAiPlaybook(matchedLook, activeVariant, activeCase)}
                className="py-2.5 px-3 rounded-full ft-btn-primary text-[11.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span className="truncate">
                  {pick(locale, {
                    en: 'Make With My AI',
                    es: 'Crear con mi IA',
                    zh: 'AI 复刻与宣发',
                  })}
                </span>
                <ArrowRight className="w-3 h-3 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() =>
                  onOpenVariantInAtelier(
                    matchedLook,
                    pick(locale, {
                      en: activeVariant.spokenPromptEn,
                      es: activeVariant.spokenPromptEs,
                      zh: activeVariant.spokenPromptZh,
                    }),
                    activeVariant.imageUrl,
                  )
                }
                className="py-2.5 px-3 rounded-full ft-pill text-[11.5px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <span className="truncate">
                  {pick(locale, {
                    en: 'Edit in Studio',
                    es: 'Abrir Estudio',
                    zh: '进工坊改款',
                  })}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Desktop/Tablet Full Monograph Side Column (>= 640px) */}
        <div className="hidden sm:flex sm:col-span-5 w-full min-w-0 flex-col justify-between space-y-3.5">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] ft-muted">
              <span>
                {pick(locale, {
                  en: 'Editions',
                  es: 'Ediciones',
                  zh: '改款版本',
                })}
              </span>
              <button
                type="button"
                onClick={() => onOpenDesignerCard(activeCase.studioHandle)}
                className="hover:underline inline-flex items-center gap-0.5 font-mono-tech text-[var(--signal-vermilion)] cursor-pointer"
              >
                <span>@{activeCase.studioHandle}</span>
                <ArrowUpRight className="w-3 h-3 opacity-80" />
              </button>
            </div>

            <div className="space-y-1.5">
              {activeCase.variants.map((v, idx) => {
                const selected = idx === variantIdx;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => handleSelectVariant(idx)}
                    className={`w-full text-left p-2.5 rounded-xl transition-all cursor-pointer flex items-center gap-2.5 ${
                      selected
                        ? 'ft-card ring-1.5 ring-[var(--pill-active-ring)]'
                        : 'ft-wash opacity-85 hover:opacity-100'
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-full shrink-0 ring-1 ring-black/15"
                      style={{ backgroundColor: v.swatchHex }}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold truncate">
                        {pick(locale, {
                          en: v.titleEn,
                          es: v.titleEs,
                          zh: v.titleZh,
                        })}
                      </p>
                      <p className="text-[10.5px] ft-muted truncate">
                        {pick(locale, {
                          en: v.hemDeltaNoteEn,
                          es: v.hemDeltaNoteEs,
                          zh: v.hemDeltaNoteZh,
                        })}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl ft-wash px-3.5 py-3">
            <p className="leading-relaxed italic font-couture text-[14.5px]">
              “
              {pick(locale, {
                en: activeVariant.spokenPromptEn,
                es: activeVariant.spokenPromptEs,
                zh: activeVariant.spokenPromptZh,
              })}
              ”
            </p>
          </div>

          <div className="space-y-2 pt-0.5">
            {matchedLook && (
              <button
                type="button"
                onClick={() => onOpenAiPlaybook(matchedLook, activeVariant, activeCase)}
                className="w-full py-2.5 px-3.5 rounded-full ft-btn-primary text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <span>
                  {pick(locale, {
                    en: 'Replicate With My AI',
                    es: 'Crear con mi IA',
                    zh: '用我的 AI 复刻',
                  })}
                </span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </button>
            )}

            {matchedLook && (
              <button
                type="button"
                onClick={() =>
                  onOpenVariantInAtelier(
                    matchedLook,
                    pick(locale, {
                      en: activeVariant.spokenPromptEn,
                      es: activeVariant.spokenPromptEs,
                      zh: activeVariant.spokenPromptZh,
                    }),
                    activeVariant.imageUrl,
                  )
                }
                className="w-full py-2 px-3.5 rounded-full ft-pill text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <span>
                  {pick(locale, {
                    en: 'Open in Atelier',
                    es: 'Abrir en Atelier',
                    zh: '载入改款台',
                  })}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
