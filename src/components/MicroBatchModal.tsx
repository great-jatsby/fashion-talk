import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  Ruler,
  Scissors,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { pick } from '../data/i18n';
import { getLocalizedTitle } from '../data/lookLocalization';
import {
  pledgeMicroBatchSlotInConvex,
  subscribeMicroBatchForDesign,
} from '../engine/convexBridge';
import { cmToFeetInches, formatBuildLabel } from '../engine/fitPhysics';
import {
  buildBackerPreviewSlot,
  formatHemBlockLabel,
  resolveMicroBatchForDesign,
} from '../engine/microBatchEngine';
import { resolveArtDirectionVisual } from '../engine/visualDirector';
import { copyTextSafe } from '../engine/nativeShare';
import {
  BodyBuild,
  FashionDesign,
  Locale,
  MicroBatchDrop,
  MicroBatchPledge,
  UserFitProfile,
} from '../types/fashion';
import { GarmentImage } from './GarmentImage';

interface MicroBatchModalProps {
  open: boolean;
  design: FashionDesign;
  fitProfile: UserFitProfile;
  authorHandle: string;
  locale: Locale;
  onUpdateFitProfile: (next: UserFitProfile) => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

const BUILDS: BodyBuild[] = ['petite', 'balanced', 'broad', 'curvy', 'tall'];

/**
 * V3.0 Niche-Sizing & Subculture Group-Bespoke Modal ("同身形零库存小单拼单定制"):
 * - Lets 12–15 shoppers with underserved heights (e.g. 156cm Petite or 180cm Tall) co-back a
 *   low-MOQ sample-room bolt cut at ~40% below solo bespoke pricing.
 * - Pre-locks every backer's exact size (XS–XL) & Pre-Cut Hem Block (-6cm / 0cm / +6cm)
 *   BEFORE fabric is cut — slashing studio inventory risk & size returns to <2%!
 */
export const MicroBatchModal: React.FC<MicroBatchModalProps> = ({
  open,
  design,
  fitProfile,
  authorHandle,
  locale,
  onUpdateFitProfile,
  onNotify,
  onClose,
}) => {
  const [tab, setTab] = useState<'join' | 'factory-manifest'>('join');
  const [liveDrop, setLiveDrop] = useState<MicroBatchDrop | null>(null);
  const [livePledges, setLivePledges] = useState<MicroBatchPledge[]>([]);
  const [localOptimisticPledges, setLocalOptimisticPledges] = useState<MicroBatchPledge[]>([]);
  const [backerEmail, setBackerEmail] = useState('');
  const [backerNote, setBackerNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [reservedDone, setReservedDone] = useState(false);
  const [copiedManifest, setCopiedManifest] = useState(false);

  const designSlug = design.slug || design.id;

  useEffect(() => {
    if (!open) return;
    setReservedDone(false);
    const unsub = subscribeMicroBatchForDesign(designSlug, (state) => {
      setLiveDrop(state.drop);
      setLivePledges(state.pledges);
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      unsub();
      window.removeEventListener('keydown', onKey);
    };
  }, [open, designSlug, onClose]);

  const combinedPledges = useMemo(() => {
    if (livePledges.length > 0) return livePledges;
    return localOptimisticPledges;
  }, [livePledges, localOptimisticPledges]);

  const resolved = useMemo(
    () => resolveMicroBatchForDesign(design, locale, liveDrop, combinedPledges),
    [design, locale, liveDrop, combinedPledges],
  );

  const slotPreview = useMemo(
    () => buildBackerPreviewSlot(design, fitProfile.heightCm, fitProfile.build, locale),
    [design, fitProfile.heightCm, fitProfile.build, locale],
  );

  if (!open) return null;

  const title = getLocalizedTitle(design, locale);
  const visual = resolveArtDirectionVisual(design);
  const primaryHex = design.dna.palette[0]?.hex || '#1F3A3D';

  const handleReserveSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || reservedDone) return;
    setSubmitting(true);
    try {
      const cleanBacker = authorHandle.startsWith('@') ? authorHandle : `@${authorHandle}`;
      const baselineBefore = resolved.drop.pledgedCount;
      const res = await pledgeMicroBatchSlotInConvex({
        designSlug,
        studioHandle: resolved.drop.studioHandle,
        titleEn: design.titleEn || design.title,
        titleZh: design.title,
        targetPledges: resolved.drop.targetPledges,
        baselineCount: baselineBefore,
        unitPriceUsd: resolved.drop.unitPriceUsd,
        bespokeSoloPriceUsd: resolved.drop.bespokeSoloPriceUsd,
        sampleRoomId: resolved.matchedRoom.id,
        backerHandle: cleanBacker,
        backerEmail: backerEmail.trim() || undefined,
        heightCm: fitProfile.heightCm,
        build: fitProfile.build,
        recommendedSize: slotPreview.recommendedSize,
        hemBlock: slotPreview.hemBlock,
        note: backerNote.trim() || undefined,
      });

      if (!res) {
        // Offline / local fallback so guests always experience instant reservation
        setLocalOptimisticPledges((prev) => [
          {
            id: `local-mb-${Date.now()}`,
            dropSlug: resolved.drop.dropSlug,
            designSlug,
            backerHandle: cleanBacker,
            heightCm: fitProfile.heightCm,
            build: fitProfile.build,
            recommendedSize: slotPreview.recommendedSize,
            hemBlock: slotPreview.hemBlock,
            note: backerNote.trim() || undefined,
            createdAt: Date.now(),
          },
          ...prev,
        ]);
      }

      setReservedDone(true);
      onNotify(
        pick(locale, {
          en: `Height-calibrated slot reserved (${fitProfile.heightCm}cm · Size ${slotPreview.recommendedSize})!`,
          es: `Plaza reservada (${fitProfile.heightCm}cm · Talla ${slotPreview.recommendedSize}).`,
          zh: `已锁定你的身高专版拼单名额（${fitProfile.heightCm}cm · ${slotPreview.recommendedSize} 码）！`,
        }),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCutOrder = async () => {
    if (await copyTextSafe(resolved.factoryCutManifestText)) {
      setCopiedManifest(true);
      window.setTimeout(() => setCopiedManifest(false), 1800);
      onNotify(
        pick(locale, {
          en: 'Zero-inventory factory cut-order manifest copied!',
          es: 'Orden de corte copiada.',
          zh: '零库存样衣房排料裁剪总单（含各身高衣长分档与总米数）已复制！',
        }),
      );
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[88] bg-black/58 backdrop-blur-[8px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Group-Bespoke Micro-Batch Co-Run"
        onClick={(e) => e.stopPropagation()}
        className="gallery-modal w-full sm:max-w-3xl max-h-[93dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-5 sm:p-7 space-y-5 animate-modal-pop"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10.5px] uppercase tracking-[0.16em] text-[var(--signal-sage)]">
              <Users className="w-3.5 h-3.5" />
              <span>
                {pick(locale, {
                  en: 'V3.0 GROUP-BESPOKE MICRO-BATCH · ZERO UNSOLD INVENTORY',
                  es: 'MICRO-LOTE COMPARTIDO A MEDIDA · CERO STOCK SOBRANTE',
                  zh: 'V3.0 同身形零库存小单共创 · 开剪前预锁衣长',
                })}
              </span>
            </span>
            <h2 className="text-lg sm:text-xl font-semibold tracking-[-0.02em]">
              {title} · {resolved.drop.pledgedCount}/{resolved.drop.targetPledges}{' '}
              {pick(locale, { en: 'Backed', es: 'Reservados', zh: '已拼成' })}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full ft-wash flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Close group-bespoke modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Progress & Shared Bolt Economics Card */}
        <div className="rounded-2xl ft-card p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2.5">
              <span className="text-2xl font-semibold">
                ${resolved.drop.unitPriceUsd}
              </span>
              <span className="text-xs ft-muted line-through">
                ${resolved.drop.bespokeSoloPriceUsd}{' '}
                {pick(locale, { en: '1-of-1 Bespoke', es: 'A Medida Solo', zh: '单件定制价' })}
              </span>
              <span className="px-2.5 py-0.5 rounded-full ft-wash text-[11px] font-semibold text-[var(--signal-sage)]">
                -{resolved.savingsPercent}%{' '}
                {pick(locale, { en: 'Shared Bolt Cut', es: 'Ahorro Lote', zh: '整匹共享排料省' })}
              </span>
            </div>

            <span className="font-mono-tech text-xs font-medium text-[var(--signal-vermilion)]">
              {resolved.remainingSlots === 0
                ? pick(locale, {
                    en: '✓ FUNDED — READY TO CUT BOLT',
                    es: '✓ COMPLETO — LISTO PARA CORTE',
                    zh: '✓ 已满团 —— 准备进样衣房开裁',
                  })
                : pick(locale, {
                    en: `${resolved.remainingSlots} slots left to cut bolt`,
                    es: `Faltan ${resolved.remainingSlots} plazas`,
                    zh: `仅差 ${resolved.remainingSlots} 件即可开匹排料`,
                  })}
            </span>
          </div>

          <div className="w-full h-2 rounded-full ft-wash overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${resolved.progressPercent}%`,
                backgroundColor:
                  resolved.remainingSlots === 0 ? 'var(--signal-sage)' : 'var(--signal-vermilion)',
              }}
            />
          </div>

          <p className="text-xs ft-secondary leading-relaxed">{resolved.storyLocalized}</p>
        </div>

        {/* Mode Switcher: Backer Height-Lock Reservation vs Studio Factory Cut-Order Manifest */}
        <div className="grid grid-cols-2 p-1 rounded-full ft-wash text-xs font-medium">
          <button
            type="button"
            onClick={() => setTab('join')}
            className={`py-2 rounded-full inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === 'join' ? 'ft-pill-active' : 'ft-secondary'
            }`}
          >
            <Ruler className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
            <span>
              {pick(locale, {
                en: '1 · Lock My Height & Hem Slot',
                es: '1 · Reservar Mi Altura y Largo',
                zh: '1 · 按我的身高锁定预裁名额',
              })}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTab('factory-manifest')}
            className={`py-2 rounded-full inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === 'factory-manifest' ? 'ft-pill-active' : 'ft-secondary'
            }`}
          >
            <Building2 className="w-3.5 h-3.5 text-[var(--signal-sage)]" />
            <span>
              {pick(locale, {
                en: '2 · Factory Cut-Order & Bolt Rollup',
                es: '2 · Orden de Corte y Metraje',
                zh: '2 · 样衣房零库存排料裁剪总单',
              })}
            </span>
          </button>
        </div>

        {tab === 'join' ? (
          <form
            onSubmit={(e) => void handleReserveSlot(e)}
            className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start"
          >
            <div className="md:col-span-4 w-full min-w-0">
              <div className="w-full aspect-[3/4] max-h-[300px] md:max-h-none rounded-2xl overflow-hidden ft-wash relative">
                <GarmentImage
                  src={visual.imageUrl}
                  alt={title}
                  label={title}
                  primaryHex={primaryHex}
                  className="w-full h-full object-cover object-top"
                />
                <span className="absolute bottom-2.5 left-2.5 right-2.5 px-2.5 py-1 rounded-xl bg-[#141416]/82 backdrop-blur-md text-white text-[10.5px] font-medium truncate">
                  {locale === 'zh' ? resolved.matchedRoom.cityZh : resolved.matchedRoom.name}
                </span>
              </div>
            </div>

            <div className="md:col-span-8 w-full min-w-0 space-y-4">
              <div className="rounded-2xl ft-card p-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold">
                    {pick(locale, {
                      en: `Your Height: ${fitProfile.heightCm} cm (${cmToFeetInches(fitProfile.heightCm)})`,
                      es: `Tu Altura: ${fitProfile.heightCm} cm`,
                      zh: `你的身高：${fitProfile.heightCm} cm（${cmToFeetInches(fitProfile.heightCm)}）`,
                    })}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full ft-wash text-[11px] font-semibold text-[var(--signal-sage)]">
                    {slotPreview.confidenceAfterPreCut}%{' '}
                    {pick(locale, { en: 'Pre-Cut Fit', es: 'Ajuste', zh: '预裁合身度' })}
                  </span>
                </div>

                <input
                  type="range"
                  min={148}
                  max={196}
                  value={fitProfile.heightCm}
                  onChange={(e) =>
                    onUpdateFitProfile({ ...fitProfile, heightCm: Number(e.target.value) })
                  }
                  className="atelier-slider"
                />

                <div className="flex flex-wrap gap-1.5">
                  {BUILDS.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => onUpdateFitProfile({ ...fitProfile, build: b })}
                      className={`px-2.5 py-1 rounded-full text-[11px] cursor-pointer ${
                        fitProfile.build === b ? 'ft-pill-active' : 'ft-pill'
                      }`}
                    >
                      {formatBuildLabel(b, locale)}
                    </button>
                  ))}
                </div>

                {/* Assigned Pre-Cut Pattern Block Banner */}
                <div className="p-3 rounded-xl ft-wash flex items-start gap-2.5 text-xs">
                  <Scissors className="w-4 h-4 text-[var(--signal-vermilion)] shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="font-semibold">
                      Size {slotPreview.recommendedSize} · {slotPreview.hemBlockLabel}
                    </p>
                    <p className="text-[11px] ft-secondary">
                      {pick(locale, {
                        en: 'Pre-assigned before the bolt is cut — eliminates post-purchase tailoring & return shipping.',
                        es: 'Asignado antes de cortar el rollo: elimina arreglos posteriores y devoluciones.',
                        zh: '在开匹裁剪前直接按此分档落刀——省去买后改裤脚/改衣长烦恼，从源头消灭尺码退货。',
                      })}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="email"
                  value={backerEmail}
                  onChange={(e) => setBackerEmail(e.target.value)}
                  placeholder={pick(locale, {
                    en: 'Email for batch cut alert (optional)',
                    es: 'Email para aviso de corte (opcional)',
                    zh: '成团开剪通知邮箱（选填）',
                  })}
                  className="px-3.5 py-2.5 rounded-xl ft-card text-xs focus:outline-none"
                />
                <input
                  type="text"
                  value={backerNote}
                  onChange={(e) => setBackerNote(e.target.value)}
                  placeholder={pick(locale, {
                    en: 'Sleeve / wrist note (optional)',
                    es: 'Nota de manga / muñeca (opcional)',
                    zh: '袖长或穿着偏好备注（选填）',
                  })}
                  className="px-3.5 py-2.5 rounded-xl ft-card text-xs focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-[11px] ft-muted inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[var(--signal-sage)]" />
                  <span>
                    {pick(locale, {
                      en: '$0 upfront charge · Studio invoices only when batch hits target',
                      es: '$0 pago hoy · Solo se confirma al completar el lote',
                      zh: '当前 $0 预付 · 满团开剪前由独立工作室直接确认尾款',
                    })}
                  </span>
                </span>

                <button
                  type="submit"
                  disabled={submitting || reservedDone}
                  className="px-5 py-2.5 rounded-full ft-btn-primary disabled:opacity-50 text-xs font-medium inline-flex items-center gap-2 cursor-pointer"
                >
                  {submitting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : reservedDone ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[var(--signal-sage)]" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {reservedDone
                      ? pick(locale, {
                          en: 'Slot Locked in Batch!',
                          es: '¡Plaza Reservada!',
                          zh: '已锁定本批预裁名额！',
                        })
                      : pick(locale, {
                          en: `Reserve Size ${slotPreview.recommendedSize} Slot ($0 Today)`,
                          es: `Reservar Talla ${slotPreview.recommendedSize} ($0 Hoy)`,
                          zh: `免费锁定 ${slotPreview.recommendedSize} 码预裁名额`,
                        })}
                  </span>
                </button>
              </div>
            </div>
          </form>
        ) : (
          /* TAB 2: STUDIO & SAMPLE-ROOM ZERO-INVENTORY CUT-ORDER MANIFEST */
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-4 rounded-2xl ft-card">
                <p className="font-mono-tech text-[10px] uppercase ft-muted">
                  {pick(locale, { en: 'Total 145cm Bolt Needed', es: 'Metraje Total 145cm', zh: '整批 145cm 门幅总耗料' })}
                </p>
                <p className="font-editorial text-3xl mt-1">
                  {resolved.totalShellBoltMeters} m
                </p>
                <p className="text-[11px] ft-secondary mt-0.5">
                  {pick(locale, {
                    en: 'Includes -6% nested marker saving',
                    es: 'Incluye ahorro de tizada -6%',
                    zh: '已计入多码混排省料 6%',
                  })}
                </p>
              </div>

              <div className="p-4 rounded-2xl ft-card">
                <p className="font-mono-tech text-[10px] uppercase ft-muted">
                  {pick(locale, { en: 'Assigned Sample Room', es: 'Taller Asignado', zh: '匹配快反样衣房' })}
                </p>
                <p className="text-sm font-semibold mt-1.5 truncate">
                  {resolved.matchedRoom.name}
                </p>
                <p className="text-[11px] ft-secondary mt-0.5">
                  MOQ {resolved.matchedRoom.batchRange} ·{' '}
                  {locale === 'zh' ? resolved.matchedRoom.leadDaysZh : resolved.matchedRoom.leadDaysEn}
                </p>
              </div>

              <div className="p-4 rounded-2xl ft-card">
                <p className="font-mono-tech text-[10px] uppercase ft-muted">
                  {pick(locale, { en: 'Pre-Validated Return Risk', es: 'Riesgo de Devolución', zh: '预校验尺码退货率' })}
                </p>
                <p className="font-editorial text-3xl text-[var(--signal-sage)] mt-1">
                  &lt; 2%
                </p>
                <p className="text-[11px] ft-secondary mt-0.5">
                  {pick(locale, {
                    en: 'vs 32% industry blind S/M/L average',
                    es: 'frente al 32% promedio online',
                    zh: '远低于传统盲买 32% 退货率',
                  })}
                </p>
              </div>
            </div>

            <div className="rounded-2xl ft-card p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold">
                  {pick(locale, {
                    en: 'Live Size × Height Hem-Block Cut Breakdown',
                    es: 'Desglose de Corte por Talla y Largo',
                    zh: '实时尺码 × 身高衣长分档排料明细',
                  })}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyCutOrder()}
                  className="px-3.5 py-1.5 rounded-full ft-btn-primary text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedManifest ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>
                    {copiedManifest
                      ? pick(locale, { en: 'Copied!', es: '¡Copiado!', zh: '裁剪单已复制' })
                      : pick(locale, {
                          en: 'Copy Factory Cut Order',
                          es: 'Copiar Orden de Corte',
                          zh: '复制样衣房排料裁剪单',
                        })}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {resolved.sizeMatrix.map((row) => (
                  <div
                    key={row.key}
                    className="px-3.5 py-2.5 rounded-xl ft-wash flex items-center justify-between text-xs"
                  >
                    <span className="font-medium">
                      Size {row.size} · {formatHemBlockLabel(row.hemBlock, locale)}
                    </span>
                    <span className="px-2 py-0.5 rounded-full ft-card font-mono-tech font-semibold">
                      {row.count} pcs
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
};
