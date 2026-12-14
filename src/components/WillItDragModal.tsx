import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Heart,
  Loader2,
  Ruler,
  Scissors,
  X,
} from 'lucide-react';
import { CREATOR_CONFIG } from '../config/creator';
import { pick } from '../data/i18n';
import { getLocalizedTitle } from '../data/lookLocalization';
import { cmToFeetInches, evaluateGarmentFit } from '../engine/fitPhysics';
import { renderWillItDragCard } from '../engine/posterRenderer';
import { resolveArtDirectionVisual } from '../engine/visualDirector';
import { FashionDesign, Locale } from '../types/fashion';
import { GarmentImage } from './GarmentImage';
import type { SupportModalFocus } from './SupportProjectModal';

interface WillItDragModalProps {
  open: boolean;
  design: FashionDesign;
  defaultHeightCm?: number;
  locale: Locale;
  onAutoTailorHem?: (prompt: string) => void;
  onOpenSupportModal?: (focus?: SupportModalFocus) => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

/**
 * V2.0 "Will It Drag?" (158cm vs 175cm) Viral Vertical Fit Comparison Card:
 * Lets shoppers & creators compare how the exact same garment drapes across two real heights
 * side-by-side, auto-tailor the hem in 1 click, or export a 1080x1350 (4:5) social card.
 */
export const WillItDragModal: React.FC<WillItDragModalProps> = ({
  open,
  design,
  defaultHeightCm = 158,
  locale,
  onAutoTailorHem,
  onOpenSupportModal,
  onNotify,
  onClose,
}) => {
  const [heightA, setHeightA] = useState<number>(
    defaultHeightCm <= 166 ? defaultHeightCm : 158,
  );
  const [heightB, setHeightB] = useState<number>(
    defaultHeightCm >= 172 ? defaultHeightCm : 175,
  );
  const [exporting, setExporting] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);

  const fitA = useMemo(
    () =>
      evaluateGarmentFit(
        design,
        {
          heightCm: heightA,
          unit: 'cm',
          build: heightA <= 161 ? 'petite' : 'balanced',
          fitPref: 'relaxed',
        },
        locale,
      ),
    [design, heightA, locale],
  );

  const fitB = useMemo(
    () =>
      evaluateGarmentFit(
        design,
        {
          heightCm: heightB,
          unit: 'cm',
          build: heightB >= 176 ? 'tall' : 'balanced',
          fitPref: 'relaxed',
        },
        locale,
      ),
    [design, heightB, locale],
  );

  if (!open) return null;

  const title = getLocalizedTitle(design, locale);
  const visual = resolveArtDirectionVisual(design);
  const primaryHex = design.dna.palette[0]?.hex || '#1F3A3D';

  const calcClearanceCm = (hCm: number, hemRatio: number) =>
    Math.max(0, Math.round((1 - Math.min(1, hemRatio)) * (hCm * 0.81)));

  const clearA = calcClearanceCm(heightA, fitA.hemRatioBuyer);
  const clearB = calcClearanceCm(heightB, fitB.hemRatioBuyer);
  const dragsA = fitA.hemRatioBuyer >= 0.94 || clearA <= 5;
  const dragsB = fitB.hemRatioBuyer >= 0.94 || clearB <= 5;

  const shareUrl = `${CREATOR_CONFIG.canonicalOrigin}/look/${design.slug || design.id}`;

  const buildViralCaption = () =>
    pick(locale, {
      en: `Will "${title}" drag on ${heightA}cm (${cmToFeetInches(heightA)}) vs ${heightB}cm (${cmToFeetInches(heightB)})?\n• ${heightA}cm: Size ${fitA.recommendedSize} · ${fitA.hemZoneBuyerLabel} (${clearA}cm floor clearance)\n• ${heightB}cm: Size ${fitB.recommendedSize} · ${fitB.hemZoneBuyerLabel} (${clearB}cm floor clearance)\nTest your height free → ${shareUrl}`,
      es: `¿Arrastrará "${title}" en ${heightA}cm vs ${heightB}cm?\n• ${heightA}cm: Talla ${fitA.recommendedSize} · ${fitA.hemZoneBuyerLabel} (${clearA}cm al suelo)\n• ${heightB}cm: Talla ${fitB.recommendedSize} · ${fitB.hemZoneBuyerLabel} (${clearB}cm al suelo)\nPruébalo en tu altura → ${shareUrl}`,
      zh: `同一件「${title}」，${heightA}cm 小个子 vs ${heightB}cm 高个子上身差多少？\n• ${heightA}cm：建议 ${fitA.recommendedSize} 码 · 衣摆落点「${fitA.hemZoneBuyerLabel}」（离地约 ${clearA}cm）\n• ${heightB}cm：建议 ${fitB.recommendedSize} 码 · 衣摆落点「${fitB.hemZoneBuyerLabel}」（离地约 ${clearB}cm）\n免费实测你的真实身高比例 → ${shareUrl}`,
    });

  const handleDownloadCard = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const pngUrl = await renderWillItDragCard(design, heightA, heightB, locale);
      const a = document.createElement('a');
      a.href = pngUrl;
      a.download = `will-it-drag-${design.slug || design.issueCode.toLowerCase()}-${heightA}vs${heightB}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      onNotify(
        pick(locale, {
          en: `Saved 4:5 "${heightA}cm vs ${heightB}cm" comparison card!`,
          es: `Tarjeta 4:5 (${heightA}cm vs ${heightB}cm) descargada.`,
          zh: `4:5 竖版「${heightA}cm vs ${heightB}cm 拖地实测卡」已保存！`,
        }),
      );
    } finally {
      setExporting(false);
    }
  };

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(buildViralCaption());
      setCopiedCaption(true);
      window.setTimeout(() => setCopiedCaption(false), 1800);
      onNotify(
        pick(locale, {
          en: 'Comparison caption copied for TikTok / IG / RedNote / X!',
          es: 'Texto copiado para TikTok / IG / X.',
          zh: '对比实测文案已复制，可直接发小红书 / TikTok / IG / X！',
        }),
      );
    } catch {
      // ignore
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[88] bg-black/55 backdrop-blur-[8px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Will It Drag Height Comparison"
        onClick={(e) => e.stopPropagation()}
        className="gallery-modal w-full sm:max-w-3xl max-h-[93dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-5 sm:p-7 space-y-5 animate-modal-pop"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono-tech uppercase tracking-[0.16em] text-[var(--signal-vermilion)]">
              <Ruler className="w-3.5 h-3.5" />
              <span>
                {pick(locale, {
                  en: 'WILL IT DRAG? · DUAL-HEIGHT PROPORTION GAUGE',
                  es: '¿ARRASTRARÁ? · COMPARADOR DE ALTURA',
                  zh: '小个子会拖地吗？· 双身高真实衣摆对比卡',
                })}
              </span>
            </span>
            <h2 className="text-lg sm:text-xl font-semibold tracking-[-0.02em]">
              {title} · {heightA}cm vs {heightB}cm
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full ft-wash flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Close comparison"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Preset Height Quick Pairs */}
        <div className="flex flex-wrap items-center gap-2">
          {[
            { a: 158, b: 175, labelEn: "158cm (5'2\") vs 175cm (5'9\")", labelZh: '158cm 小个子 vs 175cm 高挑' },
            { a: 153, b: 170, labelEn: "153cm (5'0\") vs 170cm (5'7\")", labelZh: '153cm 娇小 vs 170cm 标准' },
            { a: 163, b: 182, labelEn: "163cm (5'4\") vs 182cm (6'0\")", labelZh: '163cm 通勤 vs 182cm 秀场' },
          ].map((pair) => {
            const active = heightA === pair.a && heightB === pair.b;
            return (
              <button
                key={`${pair.a}-${pair.b}`}
                type="button"
                onClick={() => {
                  setHeightA(pair.a);
                  setHeightB(pair.b);
                }}
                className={`px-3 py-1.5 rounded-full text-xs cursor-pointer ${
                  active ? 'ft-pill-active' : 'ft-pill'
                }`}
              >
                {locale === 'zh' ? pair.labelZh : pair.labelEn}
              </button>
            );
          })}
        </div>

        {/* Visual Stage: Garment Thumbnail + Side-by-Side Vertical Hem Gauge */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
          <div className="md:col-span-4 w-full min-w-0">
            <div className="w-full aspect-[3/4] max-h-[320px] md:max-h-none rounded-2xl overflow-hidden ft-wash relative">
              <GarmentImage
                src={visual.imageUrl}
                alt={title}
                label={title}
                primaryHex={primaryHex}
                className="w-full h-full object-cover object-top"
              />
              <span className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-full bg-[#141416]/82 backdrop-blur-md text-white text-[10.5px] font-medium">
                {pick(locale, {
                  en: 'Studio Photo: 180cm Model',
                  es: 'Foto Estudio: Modelo 180cm',
                  zh: '官方拍摄参考：180cm 模特',
                })}
              </span>
            </div>
          </div>

          <div className="md:col-span-8 w-full min-w-0 rounded-2xl ft-card p-4 sm:p-5 flex flex-col justify-between space-y-4">
            {/* Dual Height Sliders */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold">
                    {heightA} cm ({cmToFeetInches(heightA)})
                  </span>
                  <span className="ft-muted">Size {fitA.recommendedSize}</span>
                </div>
                <input
                  type="range"
                  min={148}
                  max={175}
                  value={heightA}
                  onChange={(e) => setHeightA(Number(e.target.value))}
                  aria-label="Frame A height"
                  className="atelier-slider"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold">
                    {heightB} cm ({cmToFeetInches(heightB)})
                  </span>
                  <span className="ft-muted">Size {fitB.recommendedSize}</span>
                </div>
                <input
                  type="range"
                  min={165}
                  max={195}
                  value={heightB}
                  onChange={(e) => setHeightB(Number(e.target.value))}
                  aria-label="Frame B height"
                  className="atelier-slider"
                />
              </div>
            </div>

            {/* Visual Proportion Bars Anchored to Floor Line */}
            <div className="relative h-56 rounded-2xl ft-wash px-4 pt-5 pb-8 flex items-end justify-around overflow-hidden">
              {/* Ankle Alert Dashed Line */}
              <div
                className="absolute inset-x-4 border-t border-dashed border-[var(--signal-vermilion)]/40 pointer-events-none flex justify-end"
                style={{ bottom: '22%' }}
              >
                <span className="text-[10px] font-mono-tech text-[var(--signal-vermilion)] -mt-4 bg-[var(--surface)] px-1.5 rounded">
                  {pick(locale, { en: 'Ankle Line', es: 'Tobillo', zh: '脚踝警戒线' })}
                </span>
              </div>

              {/* Floor Solid Line */}
              <div
                className="absolute inset-x-4 border-t border-[var(--ink)]/25 pointer-events-none"
                style={{ bottom: '12%' }}
              />

              {[
                { hCm: heightA, fit: fitA, clearCm: clearA, drags: dragsA },
                { hCm: heightB, fit: fitB, clearCm: clearB, drags: dragsB },
              ].map((col, idx) => {
                const bodyScalePct = Math.min(100, Math.max(76, Math.round((col.hCm / 182) * 100)));
                const garmentFillPct = Math.min(100, Math.max(28, Math.round(col.fit.hemRatioBuyer * 100)));
                return (
                  <div
                    key={idx}
                    className="relative z-10 flex flex-col items-center h-full justify-end w-32"
                  >
                    <div
                      className="w-16 rounded-t-2xl bg-[var(--ink)]/[0.07] relative flex flex-col justify-start items-center overflow-hidden transition-all duration-300"
                      style={{ height: `${bodyScalePct}%` }}
                    >
                      <div
                        className="w-full rounded-b-lg transition-all duration-300 border-b-[3px]"
                        style={{
                          height: `${garmentFillPct}%`,
                          backgroundColor: primaryHex,
                          opacity: 0.88,
                          borderBottomColor: col.drags ? '#B54332' : '#2E6A4F',
                        }}
                      />
                    </div>
                    <div className="mt-1.5 text-center">
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                          col.drags ? 'text-[var(--signal-vermilion)]' : 'text-[var(--signal-sage)]'
                        }`}
                      >
                        {col.drags ? (
                          <AlertTriangle className="w-3 h-3" />
                        ) : (
                          <CheckCircle2 className="w-3 h-3" />
                        )}
                        <span>
                          {col.drags
                            ? pick(locale, {
                                en: `Ankle / Drag (${col.clearCm}cm)`,
                                es: `Riesgo (${col.clearCm}cm)`,
                                zh: `近脚踝易压个 (${col.clearCm}cm)`,
                              })
                            : pick(locale, {
                                en: `${col.clearCm}cm Clear`,
                                es: `Libre ${col.clearCm}cm`,
                                zh: `离地 ${col.clearCm}cm 安全`,
                              })}
                        </span>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Plain-Language Takeaway + 1-Click Auto-Shorten Rescue */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <p className="ft-secondary leading-relaxed">
                {pick(locale, {
                  en: `On ${heightA}cm, the hem lands at ${fitA.hemZoneBuyerLabel} (${fitA.confidenceScore}% match) vs ${fitB.hemZoneBuyerLabel} on ${heightB}cm.`,
                  es: `En ${heightA}cm el bajo cae en ${fitA.hemZoneBuyerLabel} (${fitA.confidenceScore}%) frente a ${fitB.hemZoneBuyerLabel} en ${heightB}cm.`,
                  zh: `${heightA}cm 上身衣摆落在「${fitA.hemZoneBuyerLabel}」（${fitA.confidenceScore}% 匹配），而 ${heightB}cm 落在「${fitB.hemZoneBuyerLabel}」。`,
                })}
              </p>

              {onAutoTailorHem && (fitA.autoTailorPrompt || dragsA) && (
                <button
                  type="button"
                  onClick={() => {
                    const rescuePrompt =
                      fitA.autoTailorPrompt ||
                      pick(locale, {
                        en: `Shorten hem proportion cleanly for a ${heightA}cm petite frame`,
                        es: `Acortar el bajo para favorecer una altura de ${heightA}cm`,
                        zh: `针对 ${heightA}cm 身形将衣长改短为利落不压个的中长比例`,
                      });
                    onAutoTailorHem(rescuePrompt);
                    onClose();
                  }}
                  className="px-3.5 py-2 rounded-full ft-pill-active text-xs font-medium inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Scissors className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
                  <span>
                    {pick(locale, {
                      en: `Tailor for ${heightA}cm →`,
                      es: `Ajustar a ${heightA}cm →`,
                      zh: `一键改为 ${heightA}cm 黄金衣长 →`,
                    })}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Shareable 4:5 Viral PNG Export & Caption Row */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => void handleCopyCaption()}
            className="px-4 py-2.5 rounded-full ft-pill text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copiedCaption ? (
              <Check className="w-3.5 h-3.5 text-[var(--signal-sage)]" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>
              {pick(locale, {
                en: 'Copy Viral Caption (TikTok / IG / RedNote)',
                es: 'Copiar Texto Social',
                zh: '复制小红书 / TikTok 对比文案',
              })}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void handleDownloadCard()}
            disabled={exporting}
            className="px-5 py-2.5 rounded-full ft-btn-primary text-xs font-medium inline-flex items-center gap-2 cursor-pointer"
          >
            {exporting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span>
              {pick(locale, {
                en: 'Download 4:5 Comparison Card PNG',
                es: 'Descargar Tarjeta 4:5 PNG',
                zh: '下载 4:5 双身高实测对比卡 PNG',
              })}
            </span>
          </button>
        </div>

        {onOpenSupportModal && (
          <div className="pt-2 border-t border-[var(--whisper-line)] flex items-center justify-between gap-2 text-[11.5px] ft-muted">
            <span className="truncate">
              {pick(locale, {
                en: 'Free tracker-free fit physics — sustained by community patrons.',
                es: 'Física de tallas 100% gratuita sostenida por la comunidad.',
                zh: '零广告追踪的开源身形引擎，由社区赞助与独立工作室共同维持。',
              })}
            </span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSupportModal('patron');
              }}
              className="text-[var(--signal-vermilion)] font-medium hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <Heart className="w-3 h-3 fill-current" />
              <span>{pick(locale, { en: 'Support · Pro', es: 'Apoyar · Pro', zh: '支持 / Pro' })}</span>
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
};
