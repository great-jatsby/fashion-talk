import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  Columns2,
  Eye,
  IdCard,
  Sparkles,
  Wand2,
} from 'lucide-react';
import {
  AI_SHOWCASE_CASES,
  AiShowcaseCaseStudy,
  AiShowcaseVariant,
} from '../data/aiShowcaseCases';
import { pick } from '../data/i18n';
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
 * Interactive Pre-Processed AI Couture Showcase ("已经 AI 处理好的真实改款样衣交互台"):
 * - Lets visitors immediately scrub a tactile Split-Curtain (v1 Original <-> v2/v3 Real AI Re-Materialization)
 *   or inspect glowing couture anatomy pins at $0 runtime AI token cost!
 * - Bridges directly to:
 *   1) "Replicate & Market With Your AI" (opens the 3-step Public-Good AI Recipe & Calling-Card Marketing Playbook)
 *   2) "Continue Editing in Atelier" (loads the pre-rendered AI look directly into the interactive Studio)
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
  const [splitPct, setSplitPct] = useState(34);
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
    setSplitPct(34);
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
    <div className="rounded-[26px] ft-monograph-plate p-4 sm:p-5 space-y-4">
      {/* Top Bar: Case Study Switcher + Split/Full Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {AI_SHOWCASE_CASES.map((cs, idx) => {
            const isSelected = idx === caseIdx;
            return (
              <button
                key={cs.id}
                type="button"
                onClick={() => handleSelectCase(idx)}
                className={`px-3 py-1.5 rounded-full text-[11.5px] whitespace-nowrap cursor-pointer ${
                  isSelected ? 'ft-pill-active' : 'ft-pill'
                }`}
              >
                {pick(locale, {
                  en: idx === 0 ? '01 · Song Trench (v1→v3)' : '02 · Sculpted Blazer (v1→v2)',
                  es: idx === 0 ? '01 · Gabardina Song (v1→v3)' : '02 · Blazer Escultural (v1→v2)',
                  zh: idx === 0 ? '案例 01 · 宋领风衣 AI 改款' : '案例 02 · 建筑西装 AI 改款',
                })}
              </button>
            );
          })}
        </div>

        <div className="inline-flex items-center gap-1 p-0.5 rounded-full ft-wash text-[11px]">
          <button
            type="button"
            onClick={() => setViewMode('split')}
            className={`px-2.5 py-1 rounded-full inline-flex items-center gap-1 cursor-pointer ${
              viewMode === 'split' ? 'ft-pill-active' : 'ft-secondary'
            }`}
          >
            <Columns2 className="w-3 h-3" />
            <span>{pick(locale, { en: 'Split v1↔AI', es: 'Cortina v1↔IA', zh: '拉帘对比' })}</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('full')}
            className={`px-2.5 py-1 rounded-full inline-flex items-center gap-1 cursor-pointer ${
              viewMode === 'full' ? 'ft-pill-active' : 'ft-secondary'
            }`}
          >
            <Eye className="w-3 h-3" />
            <span>{pick(locale, { en: 'AI Detail Pins', es: 'Puntos IA', zh: '细节标注' })}</span>
          </button>
        </div>
      </div>

      {/* Centerpiece Grid: Interactive 3:4 Couture Optical Stage + Right Specs & Recipe */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
        {/* Left 7 Cols: Interactive 3:4 Split-Curtain & Optical AI Stage */}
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
            className={`relative w-full aspect-[3/4] rounded-2xl overflow-hidden ft-wash select-none ${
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

            {/* Split Divider Hairline & Tactile Pill Handle */}
            {viewMode === 'split' && (
              <div
                className="pointer-events-none absolute inset-y-0 w-[1.5px] bg-white/90 shadow-[0_0_12px_rgba(0,0,0,0.45)]"
                style={{ left: `${splitPct}%` }}
              >
                <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 px-2 py-1 rounded-full bg-[#141416]/88 text-white text-[10px] font-mono-tech tracking-wider shadow-lg whitespace-nowrap border border-white/20">
                  v1 ⇄ AI
                </div>
              </div>
            )}

            {/* Interactive Couture Anatomy Pins (Visible in Full Mode or on Right AI Side) */}
            {activeVariant.pins.map((pin, idx) => {
              const hiddenBehindLeftCurtain =
                viewMode === 'split' && pin.xPct < splitPct + 4;
              if (hiddenBehindLeftCurtain) return null;
              const isPinOpen = activePinId === pin.id || (viewMode === 'full' && idx === 0 && !activePinId);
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
                    <div className="mt-1.5 -translate-x-1/3 px-2.5 py-1 rounded-lg bg-[#141416]/90 backdrop-blur-md text-white text-[10.5px] font-medium whitespace-nowrap shadow-lg border border-white/15 pointer-events-none">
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
            <div className="pointer-events-none absolute top-3 inset-x-3 flex items-center justify-between gap-2 text-[10.5px]">
              {viewMode === 'split' ? (
                <span className="px-2.5 py-1 rounded-full bg-black/65 backdrop-blur-md text-white/95 font-mono-tech">
                  {pick(locale, { en: 'v1 Original', es: 'v1 Original', zh: 'v1 原版' })}
                </span>
              ) : (
                <span />
              )}
              <span className="px-2.5 py-1 rounded-full bg-white/90 backdrop-blur-md text-[#141416] font-medium inline-flex items-center gap-1.5 shadow-sm">
                <span
                  className="w-2 h-2 rounded-full shrink-0 ring-1 ring-black/15"
                  style={{ backgroundColor: activeVariant.swatchHex }}
                />
                <span>
                  {pick(locale, {
                    en: activeVariant.badgeEn,
                    es: activeVariant.badgeEs,
                    zh: activeVariant.badgeZh,
                  })}
                </span>
              </span>
            </div>

            {/* Bottom Fit & GSM Telemetry Strip */}
            <div className="pointer-events-none absolute bottom-3 inset-x-3 flex items-center justify-between gap-2">
              <span className="px-2.5 py-1 rounded-full bg-[#141416]/82 backdrop-blur-md text-white text-[10.5px] font-mono-tech truncate">
                {activeCase.originalGsm}gsm → {activeVariant.gsm}gsm · 158cm Fit {activeVariant.fit158Score}%
              </span>
            </div>
          </div>
        </div>

        {/* Right 5 Cols: Variant Selector, Spoken Brief & Public-Good "Make With Your AI" CTA */}
        <div className="sm:col-span-5 w-full min-w-0 flex flex-col justify-between space-y-3.5">
          {/* Variant Swatch Switcher */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[10.5px] font-mono-tech uppercase tracking-[0.12em] ft-muted">
              <span>
                {pick(locale, {
                  en: 'PRE-RENDERED AI EDITIONS',
                  es: 'EDICIONES IA PRE-PROCESADAS',
                  zh: '已生成的 AI 改款样衣版本',
                })}
              </span>
              <button
                type="button"
                onClick={() => onOpenDesignerCard(activeCase.studioHandle)}
                className="hover:underline inline-flex items-center gap-1 text-[var(--signal-vermilion)] cursor-pointer"
              >
                <IdCard className="w-3 h-3" />
                <span>@{activeCase.studioHandle}</span>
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

          {/* Spoken Iteration Brief Box */}
          <div className="rounded-xl ft-wash p-3 space-y-1.5">
            <p className="text-[10px] font-mono-tech uppercase tracking-[0.12em] ft-muted">
              {pick(locale, {
                en: 'SPOKEN BRIEF USED FOR THIS AI CUT',
                es: 'INSTRUCCIÓN DE VOZ USADA',
                zh: '生成该版本的口述改款指令',
              })}
            </p>
            <p className="text-[12px] leading-relaxed italic font-couture text-[14px]">
              “
              {pick(locale, {
                en: activeVariant.spokenPromptEn,
                es: activeVariant.spokenPromptEs,
                zh: activeVariant.spokenPromptZh,
              })}
              ”
            </p>
          </div>

          {/* Primary Public-Good Education & Atelier Actions */}
          <div className="space-y-2 pt-0.5">
            {matchedLook && (
              <button
                type="button"
                onClick={() => onOpenAiPlaybook(matchedLook, activeVariant, activeCase)}
                className="w-full py-2.5 px-3.5 rounded-full ft-btn-primary text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {pick(locale, {
                    en: 'Make & Market With Your AI',
                    es: 'Crear y Promocionar con tu IA',
                    zh: '用你的 AI 复刻同款并借名片宣发',
                  })}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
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
                className="w-full py-2 px-3.5 rounded-full ft-pill text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
                <span>
                  {pick(locale, {
                    en: 'Open This Cut in Atelier (XS–XL & .DXF)',
                    es: 'Abrir en Atelier (XS–XL y .DXF)',
                    zh: '载入工坊继续改款（含放码表与 .DXF）',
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
