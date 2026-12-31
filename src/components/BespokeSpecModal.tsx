import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, Loader2, Scissors, Send, X } from 'lucide-react';
import { pick } from '../data/i18n';
import { getLocalizedTitle } from '../data/lookLocalization';
import { submitStudioInquiryToConvex } from '../engine/convexBridge';
import {
  buildBespokeSpecText,
  FitEvaluationResult,
  formatBuildLabel,
  formatHeight,
} from '../engine/fitPhysics';
import { copyTextSafe } from '../engine/nativeShare';
import { FashionDesign, Locale, UserFitProfile } from '../types/fashion';

interface BespokeSpecModalProps {
  open: boolean;
  design: FashionDesign | null;
  profile: UserFitProfile;
  fit: FitEvaluationResult | null;
  defaultEmail?: string;
  defaultName?: string;
  locale: Locale;
  onSubmitted?: (studioHandle: string) => void;
  onClose: () => void;
}

/**
 * Turns a high-return-risk sizing mismatch into a structured Bespoke Alteration
 * Inquiry sent straight to the indie studio — saving returns & winning made-to-measure sales.
 */
export const BespokeSpecModal: React.FC<BespokeSpecModalProps> = ({
  open,
  design,
  profile,
  fit,
  defaultEmail,
  defaultName,
  locale,
  onSubmitted,
  onClose,
}) => {
  const [buyerName, setBuyerName] = useState(defaultName || '');
  const [buyerEmail, setBuyerEmail] = useState(defaultEmail || '');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!open || !design || !fit) return null;

  const title = getLocalizedTitle(design, locale);
  const studioHandle = design.authorHandle.replace(/^@/, '');
  const specSummary = buildBespokeSpecText(design, profile, fit, note || undefined);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await submitStudioInquiryToConvex({
        studioHandle,
        designSlug: design.slug || design.id,
        designTitle: title,
        buyerName: buyerName.trim() || 'Guest Buyer',
        buyerEmail: buyerEmail.trim() || undefined,
        heightCm: profile.heightCm,
        build: profile.build,
        recommendedSize: fit.recommendedSize,
        alterationSummary: note.trim() || fit.autoTailorPrompt || design.voiceQuote,
        fitScoreBefore: fit.confidenceScore,
      });
      setSent(true);
      onSubmitted?.(studioHandle);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopySpec = async () => {
    if (await copyTextSafe(specSummary)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[75] bg-[#141312]/35 backdrop-blur-[6px] flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Send bespoke alteration request to studio"
        onClick={(e) => e.stopPropagation()}
        className="gallery-modal w-full max-w-lg animate-modal-pop overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 pt-6 pb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Scissors className="w-4 h-4 text-[#B83324]" />
            <span className="font-mono-tech text-[10.5px] uppercase tracking-[0.18em] text-[#5C5850]">
              {pick(locale, {
                en: 'BESPOKE STUDIO TICKET',
                es: 'SOLICITUD DE AJUSTE AL ATELIER',
                zh: '工作室定制改款规格单',
              })}
            </span>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-[#141312]/[0.05] hover:bg-[#141312]/[0.1] flex items-center justify-center text-[#141312] cursor-pointer transition-colors"
            aria-label="Close bespoke modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {sent ? (
          <div className="p-8 space-y-5 text-center">
            <div className="w-11 h-11 mx-auto rounded-full bg-[#2E5A44] text-white flex items-center justify-center">
              <Check className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <p className="font-mono-tech text-[10.5px] uppercase tracking-widest text-[#2E5A44]">
                SENT TO @{studioHandle}
              </p>
              <h3 className="font-editorial text-2xl font-medium text-[#111110]">
                {pick(locale, {
                  en: 'Your bespoke fit ticket is with the studio.',
                  es: 'Tu ficha de ajuste ya fue enviada al estudio.',
                  zh: '你的身形改款规格单已送达工作室。',
                })}
              </h3>
              <p className="text-xs text-[#57534C] max-w-sm mx-auto leading-relaxed">
                {pick(locale, {
                  en: 'No guesswork or return loop — the designer receives your exact height calibration, size recommendation, and alteration notes.',
                  es: 'Sin devoluciones innecesarias: el estudio recibe tu altura calibrada, talla base y notas exactas.',
                  zh: '无需反复拉扯沟通或退换货，设计师将直接看到你的身高比例、推荐尺码与精确修改要求。',
                })}
              </p>
            </div>
            <div className="flex justify-center gap-3 pt-2">
              <button
                onClick={handleCopySpec}
                className="px-4 py-2.5 rounded-full bg-[#F6F4EF] hover:bg-[#EDEAE2] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#2E5A44]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>
                  {copied
                    ? pick(locale, { en: 'Copied Spec', es: 'Copiado', zh: '已复制规格单' })
                    : pick(locale, { en: 'Copy for Tailor / DM', es: 'Copiar Ficha', zh: '复制发给裁缝/私信' })}
                </span>
              </button>
              <button
                onClick={() => {
                  setSent(false);
                  onClose();
                }}
                className="px-5 py-2.5 rounded-full bg-[#141312] text-white text-xs font-medium cursor-pointer"
              >
                {pick(locale, { en: 'Done', es: 'Listo', zh: '完成' })}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-5">
            {/* Structured Spec Summary Block */}
            <div className="p-4 rounded-2xl bg-white shadow-[0_6px_20px_-14px_rgba(20,19,18,0.08)] space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-editorial text-lg font-medium text-[#141312]">{title}</span>
                <span className="font-mono-tech text-[10.5px] text-[#5C5850]">@{studioHandle}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#141312]/[0.06] text-[11px]">
                <div>
                  <span className="text-[#767168] block">
                    {pick(locale, { en: 'Your Frame', es: 'Tu Altura', zh: '你的身形' })}
                  </span>
                  <span className="font-mono-tech text-[#111110]">
                    {formatHeight(profile.heightCm, profile.unit)} · {formatBuildLabel(profile.build, locale)}
                  </span>
                </div>
                <div>
                  <span className="text-[#767168] block">
                    {pick(locale, { en: 'Recommended Base', es: 'Talla Base', zh: '基础尺码' })}
                  </span>
                  <span className="font-mono-tech text-[#111110]">
                    SIZE {fit.recommendedSize} ({fit.confidenceScore}%)
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-mono-tech text-[10px] uppercase text-[#767168] mb-1">
                  {pick(locale, { en: 'YOUR NAME', es: 'TU NOMBRE', zh: '你的称呼' })}
                </label>
                <input
                  type="text"
                  required
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="Elena"
                  className="w-full px-4 py-2.5 rounded-2xl bg-white text-xs text-[#141312] focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-mono-tech text-[10px] uppercase text-[#767168] mb-1">
                  {pick(locale, { en: 'CONTACT EMAIL', es: 'CORREO', zh: '联系邮箱' })}
                </label>
                <input
                  type="email"
                  value={buyerEmail}
                  onChange={(e) => setBuyerEmail(e.target.value)}
                  placeholder="you@domain.com"
                  className="w-full px-4 py-2.5 rounded-2xl bg-white text-xs text-[#141312] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block font-mono-tech text-[10px] uppercase text-[#767168] mb-1">
                {pick(locale, {
                  en: 'ALTERATION / FIT REQUEST',
                  es: 'AJUSTE SOLICITADO',
                  zh: '修改 / 定制说明',
                })}
              </label>
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={
                  fit.autoTailorPrompt ||
                  pick(locale, {
                    en: 'e.g. Shorten hem by 6cm for 163cm height, keep relaxed sleeve drape…',
                    es: 'ej. Acortar 6cm para 163cm, mantener caída relajada de manga…',
                    zh: '例如：按 163cm 身高衣长改短 6cm，保留袖口自然垂感…',
                  })
                }
                className="w-full px-4 py-3 rounded-2xl bg-white text-xs text-[#141312] focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={handleCopySpec}
                className="px-4 py-2.5 rounded-full bg-white hover:bg-[#EDEAE2] text-xs text-[#5C5850] hover:text-[#141312] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#2E5A44]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : pick(locale, { en: 'Copy Spec', es: 'Copiar', zh: '复制规格' })}</span>
              </button>

              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 rounded-full bg-[#141312] hover:bg-[#B83324] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {submitting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>
                  {pick(locale, {
                    en: `Send to @${studioHandle}`,
                    es: `Enviar a @${studioHandle}`,
                    zh: `发送给 @${studioHandle}`,
                  })}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body,
  );
};
