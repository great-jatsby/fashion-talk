import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, CheckCircle2, Scale, X } from 'lucide-react';
import { pick } from '../data/i18n';
import { getLocalizedTitle } from '../data/lookLocalization';
import { evaluateGarmentFit, formatBuildLabel, formatHeight } from '../engine/fitPhysics';
import { resolveArtDirectionVisual } from '../engine/visualDirector';
import { FashionDesign, Locale, UserFitProfile } from '../types/fashion';

interface CompareFitModalProps {
  open: boolean;
  primaryLook: FashionDesign;
  allLooks: FashionDesign[];
  fitProfile: UserFitProfile;
  locale: Locale;
  onSelectLook: (look: FashionDesign) => void;
  onClose: () => void;
}

/**
 * V9 Soft Borderless Side-by-Side Editorial Diptych Comparison.
 */
export const CompareFitModal: React.FC<CompareFitModalProps> = ({
  open,
  primaryLook,
  allLooks,
  fitProfile,
  locale,
  onSelectLook,
  onClose,
}) => {
  const candidates = allLooks.filter((l) => l.id !== primaryLook.id);
  const [secondaryId, setSecondaryId] = useState<string>(() => candidates[0]?.id ?? primaryLook.id);

  useEffect(() => {
    if (!candidates.some((c) => c.id === secondaryId) && candidates[0]) {
      setSecondaryId(candidates[0].id);
    }
  }, [primaryLook.id, candidates, secondaryId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const secondaryLook =
    candidates.find((c) => c.id === secondaryId) ?? candidates[0] ?? primaryLook;

  const leftFit = evaluateGarmentFit(primaryLook, fitProfile, locale);
  const rightFit = evaluateGarmentFit(secondaryLook, fitProfile, locale);
  const leftVis = resolveArtDirectionVisual(primaryLook);
  const rightVis = resolveArtDirectionVisual(secondaryLook);

  const renderColumn = (
    look: FashionDesign,
    fit: ReturnType<typeof evaluateGarmentFit>,
    vis: ReturnType<typeof resolveArtDirectionVisual>,
    isSecondary: boolean,
  ) => {
    const title = getLocalizedTitle(look, locale);
    const riskColor =
      fit.returnRisk === 'low'
        ? 'text-[#2E5A44]'
        : fit.returnRisk === 'moderate'
          ? 'text-[#8C5A1B]'
          : 'text-[#B83324]';

    return (
      <div className="rounded-2xl bg-white shadow-[0_12px_36px_-20px_rgba(20,19,18,0.1)] p-5 flex flex-col gap-5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[#858076]">
            {isSecondary
              ? pick(locale, { en: 'COMPARE WITH', es: 'COMPARAR CON', zh: '对比款式' })
              : pick(locale, { en: 'CURRENT PIECE', es: 'PRENDA ACTUAL', zh: '当前试穿款' })}
          </span>
          {isSecondary ? (
            <select
              value={secondaryLook.id}
              onChange={(e) => setSecondaryId(e.target.value)}
              className="text-xs bg-[#F6F4EF] rounded-full px-3 py-1 text-[#141312] max-w-[210px] truncate focus:outline-none cursor-pointer"
              aria-label="Choose second garment to compare"
            >
              {candidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.issueCode} · {getLocalizedTitle(c, locale)}
                </option>
              ))}
            </select>
          ) : (
            <span className="font-mono-tech text-[10.5px] text-[#5C5850]">{look.issueCode}</span>
          )}
        </div>

        <div className="grid grid-cols-12 gap-4 items-center">
          <div className="col-span-4 aspect-[3/4] rounded-[4px] bg-[#EAE5DC] overflow-hidden editorial-print-shadow">
            <img
              src={vis.imageUrl}
              alt={title}
              style={{ filter: vis.cssFilter }}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="col-span-8 space-y-2 min-w-0">
            <p className="text-xs text-[#858076]">{look.authorHandle}</p>
            <h4 className="font-editorial text-2xl font-medium text-[#141312] leading-tight">
              {title}
            </h4>
            <div className="flex items-center gap-2 pt-1">
              <span className="px-2.5 py-0.5 rounded-full bg-[#141312] text-white font-mono-tech text-[10.5px]">
                SIZE {fit.recommendedSize}
              </span>
              <span className={`text-xs font-medium inline-flex items-center gap-1 ${riskColor}`}>
                {fit.returnRisk === 'low' ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5" />
                )}
                <span>{fit.confidenceScore}%</span>
              </span>
            </div>
          </div>
        </div>

        <div className="space-y-2.5 text-xs flex-1 pt-2 border-t border-[#141312]/[0.06]">
          <div className="flex items-center justify-between">
            <span className="text-[#858076]">
              {pick(locale, { en: 'Verdict', es: 'Evaluación', zh: '适配评估' })}
            </span>
            <span className={`font-medium ${riskColor}`}>{fit.headline}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#858076]">
              {pick(locale, { en: 'Hem on You', es: 'Largo en Ti', zh: '实穿衣长落点' })}
            </span>
            <span className="font-medium text-[#141312]">
              {fit.hemZoneBuyerLabel} ({fit.hemDeltaCm >= 0 ? `+${fit.hemDeltaCm}` : fit.hemDeltaCm} cm)
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#858076]">
              {pick(locale, { en: 'Fabric Weight', es: 'Peso Tejido', zh: '面料克重' })}
            </span>
            <span className="font-medium text-[#141312]">
              {fit.material.weightGsm} gsm · {fit.material.drapeLabel}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#858076]">
              {pick(locale, { en: 'Climate', es: 'Clima', zh: '适用温区' })}
            </span>
            <span className="font-medium text-[#141312]">{fit.material.climateRange}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#858076]">
              {pick(locale, { en: 'Stretch', es: 'Elasticidad', zh: '弹性余量' })}
            </span>
            <span className="font-medium text-[#141312]">{fit.material.stretchLabel}</span>
          </div>
        </div>

        {isSecondary && (
          <button
            type="button"
            onClick={() => {
              onSelectLook(look);
              onClose();
            }}
            className="w-full py-2.5 rounded-full bg-[#F6F4EF] hover:bg-[#141312] hover:text-white text-xs font-medium text-[#141312] transition-colors cursor-pointer"
          >
            {pick(locale, {
              en: 'Step Into This Piece',
              es: 'Cambiar a Esta Prenda',
              zh: '切换至该款式细看',
            })}
          </button>
        )}
      </div>
    );
  };

  const betterMatch =
    leftFit.confidenceScore >= rightFit.confidenceScore ? primaryLook : secondaryLook;

  return createPortal(
    <div
      className="fixed inset-0 z-[76] bg-[#141312]/35 backdrop-blur-[6px] flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Compare Garment Fit Side by Side"
        onClick={(e) => e.stopPropagation()}
        className="gallery-modal w-full max-w-4xl max-h-[92vh] overflow-y-auto animate-modal-pop"
      >
        <div className="px-6 sm:px-8 pt-6 pb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-[#B83324]" />
            <span className="font-mono-tech text-[10.5px] uppercase tracking-[0.18em] text-[#5C5850]">
              {pick(locale, {
                en: `SILHOUETTE COMPARISON · ${formatHeight(fitProfile.heightCm, fitProfile.unit)} · ${formatBuildLabel(fitProfile.build, locale)}`,
                es: `COMPARADOR · ${formatHeight(fitProfile.heightCm, fitProfile.unit)} · ${formatBuildLabel(fitProfile.build, locale)}`,
                zh: `双款同身形对比 · ${formatHeight(fitProfile.heightCm, fitProfile.unit)} · ${formatBuildLabel(fitProfile.build, locale)}`,
              })}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-[#141312]/[0.05] hover:bg-[#141312]/[0.1] flex items-center justify-center cursor-pointer"
            aria-label="Close comparison"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 sm:px-8 pb-8 space-y-5">
          <div className="px-5 py-3.5 rounded-2xl bg-[#EDEAE2]/80 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[#5C5850]">
              {pick(locale, {
                en: 'More natural proportion match for your frame:',
                es: 'Mejor ajuste proporcional para tu complexión:',
                zh: '按你的身高与肩型，比例更自然的选择：',
              })}
            </span>
            <span className="font-medium text-[#2E5A44]">
              {getLocalizedTitle(betterMatch, locale)} ({Math.max(leftFit.confidenceScore, rightFit.confidenceScore)}%)
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {renderColumn(primaryLook, leftFit, leftVis, false)}
            {renderColumn(secondaryLook, rightFit, rightVis, true)}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};
