import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Layers,
  Ruler,
  Scissors,
  Sparkles,
  X,
} from 'lucide-react';
import { pick } from '../data/i18n';
import { getLocalizedTitle } from '../data/lookLocalization';
import { cmToFeetInches, FitEvaluationResult, formatHeight } from '../engine/fitPhysics';
import {
  BodyBuild,
  FashionDesign,
  FitPreference,
  Locale,
  UserFitProfile,
} from '../types/fashion';
import { AnyGarmentFitCalc } from './AnyGarmentFitCalc';
import { GarmentIllustration } from './GarmentIllustration';
import { ProportionVisualizer } from './ProportionVisualizer';

export type StylistSheetTab = 'fit' | 'store-calc' | 'craft';

interface AtelierStylistSheetProps {
  open: boolean;
  initialTab?: StylistSheetTab;
  design: FashionDesign;
  fitProfile: UserFitProfile;
  fit: FitEvaluationResult;
  locale: Locale;
  onUpdateFitProfile: (next: UserFitProfile) => void;
  onVoiceTailor: (prompt: string) => void;
  onRequestBespoke: () => void;
  onInspectFullTechPack: () => void;
  onOpenStudioCard: (handle: string) => void;
  onOpenConnectAi: () => void;
  onClose: () => void;
}

const BUILD_OPTIONS: Array<{ id: BodyBuild; en: string; es: string; zh: string }> = [
  { id: 'petite', en: 'Petite', es: 'Menuda', zh: '娇小' },
  { id: 'balanced', en: 'Balanced', es: 'Equilibrada', zh: '标准' },
  { id: 'broad', en: 'Broad', es: 'Hombros Anchos', zh: '宽肩' },
  { id: 'curvy', en: 'Curvy', es: 'Curva', zh: '梨形' },
  { id: 'tall', en: 'Tall', es: 'Alta', zh: '高挑' },
];

const FIT_PREFS: Array<{ id: FitPreference; en: string; es: string; zh: string }> = [
  { id: 'tailored', en: 'Tailored', es: 'Entallado', zh: '合体' },
  { id: 'relaxed', en: 'Relaxed', es: 'Relajado', zh: '松弛' },
  { id: 'oversized', en: 'Oversized', es: 'Amplio', zh: '宽松' },
];

/**
 * V9 Gliding Borderless Atelier Stylist Sheet:
 * Houses all precision Fit Physics, Proportion Calibration, Any-Store Calculator,
 * Technical Flat Sketch, and Indie Studio Embed — keeping the primary editorial spread
 * serene, uncluttered, and breathtaking.
 */
export const AtelierStylistSheet: React.FC<AtelierStylistSheetProps> = ({
  open,
  initialTab = 'fit',
  design,
  fitProfile,
  fit,
  locale,
  onUpdateFitProfile,
  onVoiceTailor,
  onRequestBespoke,
  onInspectFullTechPack,
  onOpenStudioCard,
  onOpenConnectAi,
  onClose,
}) => {
  const [tab, setTab] = useState<StylistSheetTab>(initialTab);
  const [flatSide, setFlatSide] = useState<'front' | 'back'>('front');
  const [copiedEmbed, setCopiedEmbed] = useState(false);

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const title = getLocalizedTitle(design, locale);
  const cleanHandle = design.authorHandle.replace(/^@/, '').toLowerCase();
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://fashiontalk.app';
  const slug = design.slug || design.id;
  const embedUrl = `${origin}/embed/look/${slug}`;
  const embedIframe = `<iframe src="${embedUrl}" width="100%" height="560" style="border:0;border-radius:16px" loading="lazy" title="Fashion Talk Fit Stylist"></iframe>`;

  const handleCopyEmbed = async () => {
    try {
      await navigator.clipboard.writeText(embedIframe);
      setCopiedEmbed(true);
      window.setTimeout(() => setCopiedEmbed(false), 1800);
    } catch {
      // ignore
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[72] bg-[#141312]/30 backdrop-blur-[6px] flex justify-end items-end md:items-stretch"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Atelier Stylist and Proportion Studio"
        onClick={(e) => e.stopPropagation()}
        className="atelier-sheet w-full md:max-w-[540px] max-h-[92dvh] md:max-h-full md:h-full rounded-t-3xl md:rounded-t-none md:rounded-l-3xl text-[#141312] flex flex-col overflow-hidden animate-sheet-up md:animate-drawer-right"
      >
        {/* Soft Editorial Sheet Header (Zero Harsh Lines!) */}
        <div className="px-6 sm:px-8 pt-6 pb-4 flex items-start justify-between gap-4 shrink-0">
          <div>
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#858076]">
              {pick(locale, {
                en: 'ATELIER STYLIST · PROPORTION & DRAPE',
                es: 'ESTILISTA DE ATELIER · PROPORCIÓN',
                zh: '工坊造型顾问 · 比例与垂感',
              })}
            </p>
            <h2 className="font-editorial text-2xl sm:text-3xl font-medium text-[#141312] mt-1 leading-tight">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-[#141312]/[0.05] hover:bg-[#141312]/[0.1] text-[#141312] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Close atelier stylist"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Soft Pill Segment Switcher */}
        <div className="px-6 sm:px-8 pb-4 shrink-0">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-full bg-[#141312]/[0.05]">
            {(
              [
                {
                  id: 'fit' as const,
                  label: pick(locale, { en: 'My Frame', es: 'Mi Altura', zh: '我的身形' }),
                },
                {
                  id: 'store-calc' as const,
                  label: pick(locale, { en: 'Any Store', es: 'Otra Tienda', zh: '测任意店铺' }),
                },
                {
                  id: 'craft' as const,
                  label: pick(locale, { en: 'Flat & Embed', es: 'Patrón y Embed', zh: '版型与嵌入' }),
                },
              ]
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`py-2 px-3 rounded-full text-xs transition-all cursor-pointer ${
                  tab === item.id
                    ? 'bg-white text-[#141312] font-medium shadow-[0_2px_10px_rgba(20,19,18,0.07)]'
                    : 'text-[#6E6960] hover:text-[#141312]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Sheet Body */}
        <div className="flex-1 overflow-y-auto px-6 sm:px-8 pb-10 space-y-6">
          {tab === 'fit' && (
            <div className="space-y-6 animate-page-enter">
              {/* Soft Tactile Body Calibration (ZERO Ugly Native Select Boxes!) */}
              <div className="p-5 rounded-2xl bg-white shadow-[0_8px_28px_-16px_rgba(20,19,18,0.08)] space-y-5">
                {/* Height Ruler */}
                <div className="space-y-2.5">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs text-[#6E6960]">
                      {pick(locale, { en: 'Your Height', es: 'Tu Altura', zh: '你的身高' })}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateFitProfile({
                          ...fitProfile,
                          unit: fitProfile.unit === 'cm' ? 'ft' : 'cm',
                        })
                      }
                      className="font-mono-tech text-xs font-medium text-[#141312] px-2.5 py-0.5 rounded-full bg-[#F6F4EF] hover:bg-[#EDEAE2] transition-colors cursor-pointer"
                      title="Toggle cm / ft"
                    >
                      {fitProfile.unit === 'ft'
                        ? `${cmToFeetInches(fitProfile.heightCm)} · ${fitProfile.heightCm} cm`
                        : `${fitProfile.heightCm} cm · ${cmToFeetInches(fitProfile.heightCm)}`}
                    </button>
                  </div>
                  <input
                    type="range"
                    min={150}
                    max={195}
                    value={fitProfile.heightCm}
                    onChange={(e) =>
                      onUpdateFitProfile({ ...fitProfile, heightCm: Number(e.target.value) })
                    }
                    className="atelier-slider"
                    aria-label="Your height in centimeters"
                  />
                </div>

                {/* Frame Chips */}
                <div className="space-y-2">
                  <span className="text-xs text-[#6E6960]">
                    {pick(locale, { en: 'Shoulder & Frame', es: 'Complexión', zh: '肩型与骨架' })}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {BUILD_OPTIONS.map((opt) => {
                      const active = fitProfile.build === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onUpdateFitProfile({ ...fitProfile, build: opt.id })}
                          className={`px-3 py-1.5 rounded-full text-xs transition-all cursor-pointer ${
                            active
                              ? 'bg-[#141312] text-white font-medium'
                              : 'bg-[#F6F4EF] text-[#5C5850] hover:bg-[#EDEAE2] hover:text-[#141312]'
                          }`}
                        >
                          {pick(locale, { en: opt.en, es: opt.es, zh: opt.zh })}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Silhouette Ease */}
                <div className="space-y-2">
                  <span className="text-xs text-[#6E6960]">
                    {pick(locale, { en: 'Preferred Drape', es: 'Caída Preferida', zh: '偏好松量' })}
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {FIT_PREFS.map((opt) => {
                      const active = fitProfile.fitPref === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onUpdateFitProfile({ ...fitProfile, fitPref: opt.id })}
                          className={`py-1.5 rounded-full text-xs transition-all cursor-pointer ${
                            active
                              ? 'bg-[#141312] text-white font-medium'
                              : 'bg-[#F6F4EF] text-[#5C5850] hover:bg-[#EDEAE2] hover:text-[#141312]'
                          }`}
                        >
                          {pick(locale, { en: opt.en, es: opt.es, zh: opt.zh })}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Honest Stylist Verdict Card */}
              <div className="p-5 rounded-2xl bg-white shadow-[0_8px_28px_-16px_rgba(20,19,18,0.08)] space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                      fit.returnRisk === 'low'
                        ? 'text-[#2E5A44]'
                        : fit.returnRisk === 'moderate'
                          ? 'text-[#8C5A1B]'
                          : 'text-[#B83324]'
                    }`}
                  >
                    {fit.returnRisk === 'low' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                    )}
                    <span>{fit.headline}</span>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-[#141312] text-[#FAF9F6] font-mono-tech text-[11px] whitespace-nowrap shrink-0">
                    SIZE {fit.recommendedSize}
                  </span>
                </div>

                <p className="text-[13px] text-[#3E3B35] leading-relaxed">{fit.verdictSummary}</p>

                <div className="space-y-1.5 text-xs">
                  {fit.watchOuts.map((w, idx) => (
                    <p key={idx} className="text-[#B83324] flex items-start gap-2 leading-relaxed">
                      <span className="mt-0.5 shrink-0">•</span>
                      <span>{w}</span>
                    </p>
                  ))}
                  {fit.positives.map((p, idx) => (
                    <p key={idx} className="text-[#5C5850] flex items-start gap-2 leading-relaxed">
                      <span className="text-[#2E5A44] mt-0.5 shrink-0">✓</span>
                      <span>{p}</span>
                    </p>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  {fit.autoTailorPrompt && fit.autoTailorLabel && (
                    <button
                      type="button"
                      onClick={() => {
                        onVoiceTailor(fit.autoTailorPrompt!);
                        onClose();
                      }}
                      className="flex-1 min-w-[180px] px-4 py-2.5 rounded-full bg-[#141312] hover:bg-[#B83324] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Scissors className="w-3.5 h-3.5" />
                      <span>{fit.autoTailorLabel}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onRequestBespoke();
                    }}
                    className="flex-1 min-w-[180px] px-4 py-2.5 rounded-full bg-[#F6F4EF] hover:bg-[#EDEAE2] text-[#141312] text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#B83324]" />
                    <span>
                      {pick(locale, {
                        en: `Request Fit from @${cleanHandle}`,
                        es: `Pedir Ajuste a @${cleanHandle}`,
                        zh: `发定制需求给 @${cleanHandle}`,
                      })}
                    </span>
                  </button>
                </div>
              </div>

              {/* Architectural Proportion Diagram */}
              <div className="rounded-2xl overflow-hidden bg-white shadow-[0_8px_28px_-16px_rgba(20,19,18,0.08)]">
                <div className="px-5 pt-4 flex items-center justify-between text-[11px] text-[#858076]">
                  <span className="inline-flex items-center gap-1.5 font-mono-tech uppercase tracking-wider">
                    <Ruler className="w-3.5 h-3.5 text-[#B83324]" />
                    {pick(locale, {
                      en: `Silhouette on ${formatHeight(fitProfile.heightCm, fitProfile.unit)}`,
                      es: `Silueta en ${formatHeight(fitProfile.heightCm, fitProfile.unit)}`,
                      zh: `${formatHeight(fitProfile.heightCm, fitProfile.unit)} 实穿比例对照`,
                    })}
                  </span>
                </div>
                <div className="h-[360px]">
                  <ProportionVisualizer
                    design={design}
                    profile={fitProfile}
                    fit={fit}
                    locale={locale}
                  />
                </div>
              </div>

              {/* Tactile Fabric & Everyday Styling */}
              <div className="p-5 rounded-2xl bg-white shadow-[0_8px_28px_-16px_rgba(20,19,18,0.08)] space-y-4">
                <p className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#858076]">
                  {pick(locale, { en: 'MATERIAL REALITY', es: 'REALIDAD DEL TEJIDO', zh: '面料触感真相' })}
                </p>
                <div className="grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <p className="text-[11px] text-[#858076]">
                      {pick(locale, { en: 'Weight & Drape', es: 'Peso y Caída', zh: '克重与垂感' })}
                    </p>
                    <p className="font-medium text-[#141312] mt-0.5">{fit.material.drapeLabel}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#858076]">
                      {pick(locale, { en: 'Opacity', es: 'Opacidad', zh: '透度' })}
                    </p>
                    <p className="font-medium text-[#141312] mt-0.5">{fit.material.opacityLabel}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#858076]">
                      {pick(locale, { en: 'Stretch', es: 'Elasticidad', zh: '弹力' })}
                    </p>
                    <p className="font-medium text-[#141312] mt-0.5">{fit.material.stretchLabel}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#858076]">
                      {pick(locale, { en: 'Climate', es: 'Clima', zh: '适穿温区' })}
                    </p>
                    <p className="font-medium text-[#141312] mt-0.5">{fit.material.climateRange}</p>
                  </div>
                </div>

                {fit.stylings.length > 0 && (
                  <div className="pt-3 border-t border-[#141312]/[0.06] space-y-2">
                    <p className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#858076]">
                      {pick(locale, { en: 'HOW TO WEAR IT', es: 'CÓMO COMBINARLO', zh: '日常穿搭思路' })}
                    </p>
                    {fit.stylings.map((st, idx) => (
                      <div key={idx} className="text-xs leading-relaxed text-[#5C5850]">
                        <span className="font-medium text-[#141312]">{st.context} — </span>
                        {st.advice}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'store-calc' && (
            <div className="p-5 rounded-2xl bg-white shadow-[0_8px_28px_-16px_rgba(20,19,18,0.08)]">
              <AnyGarmentFitCalc fitProfile={fitProfile} locale={locale} />
            </div>
          )}

          {tab === 'craft' && (
            <div className="space-y-6 animate-page-enter">
              {/* Technical Couture Flat Sketch */}
              <div className="p-5 rounded-2xl bg-white shadow-[0_8px_28px_-16px_rgba(20,19,18,0.08)] space-y-4">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#858076]">
                    <Layers className="w-3.5 h-3.5 text-[#B83324]" />
                    TECHNICAL FLAT · {design.issueCode}
                  </span>
                  <div className="inline-flex p-0.5 rounded-full bg-[#F6F4EF]">
                    <button
                      type="button"
                      onClick={() => setFlatSide('front')}
                      className={`px-3 py-1 rounded-full text-[11px] cursor-pointer transition-all ${
                        flatSide === 'front' ? 'bg-white text-[#141312] font-medium shadow-sm' : 'text-[#6E6960]'
                      }`}
                    >
                      {pick(locale, { en: 'Front', es: 'Frente', zh: '正面' })}
                    </button>
                    <button
                      type="button"
                      onClick={() => setFlatSide('back')}
                      className={`px-3 py-1 rounded-full text-[11px] cursor-pointer transition-all ${
                        flatSide === 'back' ? 'bg-white text-[#141312] font-medium shadow-sm' : 'text-[#6E6960]'
                      }`}
                    >
                      {pick(locale, { en: 'Back', es: 'Espalda', zh: '背面' })}
                    </button>
                  </div>
                </div>

                <div className="h-[310px] w-full rounded-xl bg-[#FAF9F6] p-3 overflow-hidden flex items-center justify-center [&_svg]:max-h-full [&_svg]:max-w-full [&_svg]:w-auto [&_svg]:h-full">
                  <GarmentIllustration
                    dna={design.dna}
                    view={flatSide}
                    backdropMood="paper"
                    showSpecs={true}
                    locale={locale}
                    className="w-full h-full"
                  />
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#141312]/[0.06] text-xs">
                  <span className="text-[#5C5850]">
                    {fit.material.weightGsm} gsm · {fit.material.drapeLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onInspectFullTechPack();
                    }}
                    className="font-medium text-[#141312] hover:text-[#B83324] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>{pick(locale, { en: 'Full Pattern Dossier', es: 'Ficha Completa', zh: '完整工艺档案' })}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Indie Studio 1-Line Return-Reducer Embed */}
              <div className="p-5 rounded-2xl bg-white shadow-[0_8px_28px_-16px_rgba(20,19,18,0.08)] space-y-4">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#141312]">
                    <Code2 className="w-4 h-4 text-[#B83324]" />
                    <span>
                      {pick(locale, {
                        en: 'Embed Fit Stylist on Your Store ($0)',
                        es: 'Inserta el Estilista en Tu Tienda ($0)',
                        zh: '一行代码嵌入你的独立站（$0）',
                      })}
                    </span>
                  </span>
                  <a
                    href={embedUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-[#6E6960] hover:text-[#141312] inline-flex items-center gap-0.5"
                  >
                    <span>{pick(locale, { en: 'Preview', es: 'Ver', zh: '预览' })}</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </a>
                </div>

                <p className="text-xs text-[#5C5850] leading-relaxed">
                  {pick(locale, {
                    en: 'Paste onto any Shopify, Webflow, or Squarespace product page so shoppers check proportions before buying — cutting returns at $0 token cost.',
                    es: 'Pega este código en Shopify o Webflow para que tus clientes verifiquen medidas antes de comprar.',
                    zh: '贴入 Shopify / Webflow 商品页，买家下单前可自助查看身高落点与面料实感，零算力费降低退货率。',
                  })}
                </p>

                <div className="p-4 rounded-xl bg-[#141312] text-[#FAF9F6] space-y-2.5">
                  <div className="flex items-center justify-between text-[10px] font-mono-tech text-[#A8A298]">
                    <span>SHOPIFY / WEBFLOW / HTML</span>
                    <button
                      type="button"
                      onClick={handleCopyEmbed}
                      className="text-white hover:text-[#F4A092] inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedEmbed ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedEmbed ? 'COPIED' : 'COPY'}</span>
                    </button>
                  </div>
                  <pre className="font-mono-tech text-[10.5px] text-[#E5E0D7] overflow-x-auto whitespace-pre">
                    {embedIframe}
                  </pre>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenStudioCard(cleanHandle);
                    }}
                    className="text-[#141312] font-medium hover:text-[#B83324] cursor-pointer"
                  >
                    {pick(locale, {
                      en: `Visit @${cleanHandle} Studio →`,
                      es: `Ver Estudio @${cleanHandle} →`,
                      zh: `访问 @${cleanHandle} 工作室 →`,
                    })}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenConnectAi();
                    }}
                    className="text-[#6E6960] hover:text-[#141312] cursor-pointer"
                  >
                    {pick(locale, {
                      en: 'Connect your own AI assistant →',
                      es: 'Conectar tu propia IA →',
                      zh: '连接我的个人 AI 助手 →',
                    })}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
};
