import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Download,
  Loader2,
  MessageCircle,
  Scissors,
  Share2,
  X,
} from 'lucide-react';
import { ENV_CONFIG } from '../config/creator';
import { pick } from '../data/i18n';
import { getLocalizedTitle } from '../data/lookLocalization';
import { evaluateAlterationFeasibility } from '../engine/alterationAdvisor';
import {
  buildBuyerToStudioFitOrderWhatsAppUrl,
  buildWhatsAppShareFitVerdictUrl,
} from '../engine/callingCardKit';
import { cmToFeetInches, formatBuildLabel } from '../engine/fitPhysics';
import { GLOBAL_SIZE_ROSETTA_TABLE } from '../engine/internationalSizeRosetta';
import { copyTextSafe, shareOrDownloadViralCardPng } from '../engine/nativeShare';
import { resolveArtDirectionVisual } from '../engine/visualDirector';
import { useEscapeKey } from '../hooks/useEscapeKey';
import {
  evaluateMultiSizeStoreTable,
  evaluateStoreGarmentVerdict,
  extractBuyerSelfHeightCm,
  formatSizeMatrixAsChartText,
  parseMultiSizeStoreTable,
  parseStoreSizeChartText,
  resolveActiveMultiSizeSelection,
  resolveStoreFitInitialViewer,
  STORE_CATEGORY_DEFAULT_LENGTH,
  StoreFitCategory,
  StoreFitSpec,
  USUAL_SIZE_TIERS,
  UsualSizeTier,
} from '../engine/storeFitVerdictEngine';
import { BodyBuild, FashionDesign, Locale, UserFitProfile } from '../types/fashion';
import { TailorRuleIcon } from './AtelierIcons';
import { GarmentImage } from './GarmentImage';
import { TwinProportionDiagram } from './TwinProportionDiagram';

interface StoreFitVerdictModalProps {
  open: boolean;
  onClose: () => void;
  locale: Locale;
  fitProfile: UserFitProfile;
  hasSavedFitProfile?: boolean;
  onUpdateFitProfile: (next: UserFitProfile) => void;
  catalogLooks: FashionDesign[];
  initialSpec?: StoreFitSpec | null;
  initialRawChartText?: string | null;
  onInspectLook: (look: FashionDesign) => void;
  onOpenStudioCard?: (handle: string) => void;
  onOpenFitPassport?: () => void;
  onOpenBestieDuel?: (spec: { heightACm: number; heightBCm: number; category: StoreFitCategory; garmentLengthCm: number }) => void;
  onNotify: (msg: string) => void;
}

const CATEGORIES: Array<{ id: StoreFitCategory; en: string; es: string; zh: string }> = [
  { id: 'coat', en: 'Coat', es: 'Abrigo', zh: '大衣' },
  { id: 'trench', en: 'Trench', es: 'Gabardina', zh: '风衣' },
  { id: 'dress', en: 'Dress', es: 'Vestido', zh: '连衣裙' },
  { id: 'blazer', en: 'Blazer', es: 'Blazer', zh: '西装' },
  { id: 'top', en: 'Knit / Top', es: 'Top / Punto', zh: '针织/衬衫' },
];

const QUICK_SIZE_CHART_SAMPLES = [
  {
    id: 'multi-size-table',
    badgeEn: 'XS–L Multi-Size Table ★',
    badgeEs: 'Tabla XS–L Completa ★',
    badgeZh: 'XS–L 整张尺码表自动选码 ★',
    raw: 'Double-Faced Wool Coat — XS: Bust 86cm Shoulder 40cm Back length 104cm / S: Bust 92cm Shoulder 42cm Back length 110cm / M: Bust 98cm Shoulder 44cm Back length 116cm / L: Bust 104cm Shoulder 46cm Back length 122cm. Model is 178cm.',
  },
  {
    id: 'runs-small-rosetta',
    badgeEn: '162cm Usually S · Runs-Small Dress ★',
    badgeEs: '162cm Usas S · Vestido Talla Pequeña ★',
    badgeZh: '162cm 平时穿S · 偏小码连衣裙防踩雷 ★',
    raw: 'Model (175cm, 52kg) wears size S. 162cm | usually S | Silk Slip Dress — XS: Bust 78cm Hip 84cm Back length 98cm / S: Bust 82cm Hip 88cm Back length 100cm / M: Bust 90cm Hip 97cm Back length 102cm / L: Bust 96cm Hip 103cm Back length 105cm',
  },
  {
    id: 'us-inch-dress',
    badgeEn: '51.5" Slip Gown (Inches)',
    badgeEs: 'Vestido 51.5" (Pulgadas)',
    badgeZh: '51.5 英寸海淘真丝长裙',
    raw: 'Bias silk maxi slip dress — Length: 51.5", Shoulder: 15.5", Model is 5\'10',
  },
];

const BUILDS: BodyBuild[] = ['petite', 'balanced', 'broad', 'curvy', 'tall'];

export const StoreFitVerdictModal: React.FC<StoreFitVerdictModalProps> = ({
  open,
  onClose,
  locale,
  fitProfile,
  hasSavedFitProfile = false,
  onUpdateFitProfile,
  catalogLooks,
  initialSpec,
  initialRawChartText,
  onInspectLook,
  onOpenStudioCard,
  onOpenFitPassport,
  onOpenBestieDuel,
  onNotify,
}) => {
  const initialViewer = useMemo(
    () =>
      resolveStoreFitInitialViewer(
        initialSpec,
        fitProfile,
        hasSavedFitProfile,
        initialRawChartText,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [initialSpec, initialRawChartText],
  );
  const [category, setCategory] = useState<StoreFitCategory>(initialSpec?.category ?? 'coat');
  const [garmentLengthCm, setGarmentLengthCm] = useState<number>(
    initialSpec?.garmentLengthCm ?? 120,
  );
  const [modelHeightCm, setModelHeightCm] = useState<number>(initialSpec?.modelHeightCm ?? 178);
  const [viewerHeightCm, setViewerHeightCm] = useState<number>(initialViewer.activeHeightCm);
  const [viewerBuild, setViewerBuild] = useState<BodyBuild>(initialViewer.activeBuild);
  const [shoulderCm, setShoulderCm] = useState<number | undefined>(initialSpec?.shoulderCm);
  const [garmentBustCm, setGarmentBustCm] = useState<number | undefined>(
    initialSpec?.garmentBustCm,
  );
  const [viewerBustCm, setViewerBustCm] = useState<number | undefined>(initialSpec?.viewerBustCm);
  const [garmentWaistCm, setGarmentWaistCm] = useState<number | undefined>(
    initialSpec?.garmentWaistCm,
  );
  const [viewerWaistCm, setViewerWaistCm] = useState<number | undefined>(
    initialSpec?.viewerWaistCm,
  );
  const [garmentHipCm, setGarmentHipCm] = useState<number | undefined>(initialSpec?.garmentHipCm);
  const [viewerHipCm, setViewerHipCm] = useState<number | undefined>(initialSpec?.viewerHipCm);
  const [usualSize, setUsualSize] = useState<UsualSizeTier | undefined>(
    () => initialSpec?.usualSize ?? fitProfile.usualSize,
  );
  const [hasStretch, setHasStretch] = useState<boolean>(initialSpec?.hasStretch ?? false);
  const [pasteText, setPasteText] = useState(
    () =>
      initialRawChartText ??
      (initialSpec?.sizeMatrix ? formatSizeMatrixAsChartText(initialSpec.sizeMatrix) : ''),
  );
  const [manualPinnedSizeLabel, setManualPinnedSizeLabel] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedTicket, setCopiedTicket] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initialRawChartText !== undefined && initialRawChartText !== null) {
      setPasteText(initialRawChartText);
      setManualPinnedSizeLabel(null);
    } else if (initialSpec?.sizeMatrix && initialSpec.sizeMatrix.length >= 2) {
      setPasteText(formatSizeMatrixAsChartText(initialSpec.sizeMatrix));
      setManualPinnedSizeLabel(null);
    } else if (initialSpec) {
      setPasteText('');
      setManualPinnedSizeLabel(null);
    }
    if (initialSpec) {
      setCategory(initialSpec.category);
      setGarmentLengthCm(initialSpec.garmentLengthCm);
      setModelHeightCm(initialSpec.modelHeightCm);
      setShoulderCm(initialSpec.shoulderCm);
      setGarmentBustCm(initialSpec.garmentBustCm);
      setViewerBustCm(initialSpec.viewerBustCm);
      setGarmentWaistCm(initialSpec.garmentWaistCm);
      setViewerWaistCm(initialSpec.viewerWaistCm);
      setGarmentHipCm(initialSpec.garmentHipCm);
      setViewerHipCm(initialSpec.viewerHipCm);
      setUsualSize(initialSpec.usualSize ?? fitProfile.usualSize);
      setHasStretch(initialSpec.hasStretch);
      const resolved = resolveStoreFitInitialViewer(
        initialSpec,
        fitProfile,
        hasSavedFitProfile,
        initialRawChartText,
      );
      setViewerHeightCm(resolved.activeHeightCm);
      setViewerBuild(resolved.activeBuild);
    } else {
      setViewerHeightCm(fitProfile.heightCm);
      setViewerBuild(fitProfile.build);
      setUsualSize(fitProfile.usualSize);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialSpec, initialRawChartText]);

  useEscapeKey(open, onClose);

  const siteOrigin =
    typeof window !== 'undefined' && window.location.origin.startsWith('http')
      ? window.location.origin
      : ENV_CONFIG.siteUrl;

  const multiSizeSummary = useMemo(
    () =>
      pasteText.trim()
        ? evaluateMultiSizeStoreTable(
            pasteText,
            {
              heightCm: viewerHeightCm,
              build: viewerBuild,
              unit: fitProfile.unit,
              bustCm: viewerBustCm,
              waistCm: viewerWaistCm,
              hipCm: viewerHipCm,
              usualSize,
              usualSizeOverridesText: true,
              heightOverridesText: true,
            },
            catalogLooks,
            locale,
            siteOrigin,
            {
              categoryOverride: category,
              modelHeightOverride: modelHeightCm,
              hasStretchOverride: hasStretch,
              studioHandle: initialSpec?.studioHandle,
              studioName: initialSpec?.studioName,
              studioWhatsapp: initialSpec?.studioWhatsapp,
            },
          )
        : null,
    [
      pasteText,
      viewerHeightCm,
      viewerBuild,
      viewerBustCm,
      viewerWaistCm,
      viewerHipCm,
      usualSize,
      fitProfile.unit,
      catalogLooks,
      locale,
      siteOrigin,
      category,
      modelHeightCm,
      hasStretch,
      initialSpec?.studioHandle,
      initialSpec?.studioName,
      initialSpec?.studioWhatsapp,
    ],
  );

  const verdict = useMemo(
    () =>
      evaluateStoreGarmentVerdict(
        {
          category,
          garmentLengthCm,
          modelHeightCm,
          viewerHeightCm,
          viewerBuild,
          shoulderCm,
          garmentBustCm,
          viewerBustCm,
          garmentWaistCm,
          viewerWaistCm,
          garmentHipCm,
          viewerHipCm,
          usualSize,
          hasStretch,
          label: initialSpec?.label,
          studioHandle: initialSpec?.studioHandle,
          studioName: initialSpec?.studioName,
          studioWhatsapp: initialSpec?.studioWhatsapp,
          sizeMatrix: multiSizeSummary ? multiSizeSummary.rows : undefined,
        },
        catalogLooks,
        locale,
        fitProfile.unit,
        siteOrigin,
      ),
    [
      category,
      garmentLengthCm,
      modelHeightCm,
      viewerHeightCm,
      viewerBuild,
      fitProfile.unit,
      shoulderCm,
      garmentBustCm,
      viewerBustCm,
      garmentWaistCm,
      viewerWaistCm,
      garmentHipCm,
      viewerHipCm,
      usualSize,
      hasStretch,
      initialSpec?.label,
      initialSpec?.studioHandle,
      initialSpec?.studioName,
      initialSpec?.studioWhatsapp,
      multiSizeSummary,
      catalogLooks,
      locale,
      siteOrigin,
    ],
  );

  const activeMultiSelection = useMemo(
    () =>
      multiSizeSummary
        ? resolveActiveMultiSizeSelection(multiSizeSummary, manualPinnedSizeLabel, locale)
        : null,
    [multiSizeSummary, manualPinnedSizeLabel, locale],
  );

  // Invariant I-29b: Keep active garment metrics synchronized with winningRow
  // whenever the user slides height, bust, hip, or frame in auto-winner mode!
  useEffect(() => {
    if (!activeMultiSelection || !activeMultiSelection.isAutoWinner) return;
    setGarmentLengthCm(activeMultiSelection.activeRow.garmentLengthCm);
    setShoulderCm(activeMultiSelection.activeRow.shoulderCm);
    setGarmentBustCm(activeMultiSelection.activeRow.garmentBustCm);
    setGarmentWaistCm(activeMultiSelection.activeRow.garmentWaistCm);
    setGarmentHipCm(activeMultiSelection.activeRow.garmentHipCm);
  }, [activeMultiSelection]);

  if (!open) return null;

  const applyParsedSpec = (raw: string) => {
    setPasteText(raw);
    setManualPinnedSizeLabel(null);
    const parsed = parseStoreSizeChartText(raw, {
      heightCm: viewerHeightCm,
      build: viewerBuild,
    });
    const explicitSelfH = extractBuyerSelfHeightCm(raw);
    const nextHeightCm =
      explicitSelfH !== undefined && parsed.viewerHeightCm !== undefined
        ? parsed.viewerHeightCm
        : viewerHeightCm;
    const nextBuild =
      explicitSelfH !== undefined && parsed.viewerBuild !== undefined
        ? parsed.viewerBuild
        : viewerBuild;
    if (explicitSelfH !== undefined) {
      setViewerHeightCm(nextHeightCm);
      setViewerBuild(nextBuild);
    }
    if (parsed.category) setCategory(parsed.category);
    if (parsed.modelHeightCm !== undefined) setModelHeightCm(parsed.modelHeightCm);
    if (parsed.hasStretch !== undefined) setHasStretch(parsed.hasStretch);
    if (parsed.viewerBustCm !== undefined) setViewerBustCm(parsed.viewerBustCm);
    if (parsed.viewerWaistCm !== undefined) setViewerWaistCm(parsed.viewerWaistCm);
    if (parsed.viewerHipCm !== undefined) setViewerHipCm(parsed.viewerHipCm);
    const nextUsualSize = parsed.usualSize !== undefined ? parsed.usualSize : usualSize;
    if (parsed.usualSize !== undefined) setUsualSize(parsed.usualSize);

    const multi = parseMultiSizeStoreTable(raw);
    if (multi.length >= 2) {
      const summary = evaluateMultiSizeStoreTable(
        raw,
        {
          heightCm: nextHeightCm,
          build: nextBuild,
          unit: fitProfile.unit,
          bustCm: parsed.viewerBustCm ?? viewerBustCm,
          waistCm: parsed.viewerWaistCm ?? viewerWaistCm,
          hipCm: parsed.viewerHipCm ?? viewerHipCm,
          usualSize: nextUsualSize,
          usualSizeOverridesText: true,
          heightOverridesText: true,
        },
        catalogLooks,
        locale,
        siteOrigin,
        {
          categoryOverride: parsed.category ?? category,
          modelHeightOverride: parsed.modelHeightCm ?? modelHeightCm,
          hasStretchOverride: parsed.hasStretch ?? hasStretch,
          studioHandle: initialSpec?.studioHandle,
          studioName: initialSpec?.studioName,
          studioWhatsapp: initialSpec?.studioWhatsapp,
        },
      );
      if (summary) {
        setGarmentLengthCm(summary.winningRow.garmentLengthCm);
        setShoulderCm(summary.winningRow.shoulderCm);
        setGarmentBustCm(summary.winningRow.garmentBustCm);
        setGarmentWaistCm(summary.winningRow.garmentWaistCm);
        setGarmentHipCm(summary.winningRow.garmentHipCm);
        return;
      }
    }

    if (parsed.garmentLengthCm !== undefined) setGarmentLengthCm(parsed.garmentLengthCm);
    if (parsed.shoulderCm !== undefined) setShoulderCm(parsed.shoulderCm);
    if (parsed.garmentBustCm !== undefined) setGarmentBustCm(parsed.garmentBustCm);
    if (parsed.garmentWaistCm !== undefined) setGarmentWaistCm(parsed.garmentWaistCm);
    if (parsed.garmentHipCm !== undefined) setGarmentHipCm(parsed.garmentHipCm);
  };

  const handleDownloadVerdictPng = async () => {
    if (exportingPng) return;
    setExportingPng(true);
    try {
      const { renderStoreFitVerdictPng } = await import('../engine/viralCardRenderer');
      const winBadge =
        activeMultiSelection && activeMultiSelection.activeRow.garmentLengthCm === garmentLengthCm
          ? activeMultiSelection.verdictCardBadge
          : null;
      const png = await renderStoreFitVerdictPng(verdict, locale, winBadge);
      if (!png) return;
      const outcome = await shareOrDownloadViralCardPng({
        pngDataUrl: png,
        filename: `fashion-talk-fit-verdict-${viewerHeightCm}cm-${garmentLengthCm}cm.png`,
        title: verdict.headline,
        text: verdict.summary,
        shareUrl: verdict.shareUrl,
      });
      if (outcome === 'downloaded') {
        onNotify(
          pick(locale, {
            en: '4:5 Proportion Verdict PNG saved & /fit link copied to clipboard!',
            es: 'Tarjeta visual 4:5 PNG guardada y enlace copiado.',
            zh: '4:5 落点对比图已保存，实测链接已同步复制！',
          }),
        );
      }
    } finally {
      setExportingPng(false);
    }
  };

  const handleCopyShareLink = async () => {
    await copyTextSafe(verdict.shareUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
    onNotify(
      pick(locale, {
        en: 'Group-chat fit verdict link copied! Friends can test this exact piece on their height.',
        es: '¡Enlace de veredicto copiado para compartir con tus amigas!',
        zh: '买前实测对比链接已复制！发给闺蜜即可测同一件衣服在她身上的落点。',
      }),
    );
  };

  const badgeStyles =
    verdict.decision === 'buy'
      ? 'bg-[var(--signal-sage)]/12 text-[var(--signal-sage)] border-[var(--signal-sage)]/30'
      : verdict.decision === 'tailor'
        ? 'bg-[var(--signal-ochre)]/14 text-[var(--signal-ochre)] border-[var(--signal-ochre)]/30'
        : 'bg-[var(--signal-vermilion)]/12 text-[var(--signal-vermilion)] border-[var(--signal-vermilion)]/30';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/55 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="store-fit-verdict-title"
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
                en: 'ANY-STORE BUY OR TAILOR VERDICT · /FIT',
                es: 'VEREDICTO UNIVERSAL DE TALLA · /FIT',
                zh: '全网网购衣长防踩雷判决器 · /FIT',
              })}
            </span>
            <h2 id="store-fit-verdict-title" className="font-editorial text-2xl sm:text-3xl leading-tight">
              {pick(locale, {
                en: 'Will That Store Piece Actually Fit Your Height?',
                es: '¿Cómo Te Quedará Esa Prenda en Tu Altura Real?',
                zh: '把任意网店尺码表贴进来，3 秒算出买还是退',
              })}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close verdict calculator"
            className="w-8 h-8 rounded-full ft-wash flex items-center justify-center ft-muted hover:text-[var(--ink)] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 1-Paste Magic Store Size-Chart Parser + Sample Pills */}
        <div className="p-3.5 rounded-2xl ft-wash space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11.5px] font-medium inline-flex items-center gap-1.5">
              <ClipboardPaste className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
              {pick(locale, {
                en: 'Paste any store size-chart line (cm or inches)',
                es: 'Pega cualquier línea de guía de tallas (cm o pulgadas)',
                zh: '直接粘贴淘宝 / Zara / COS / 海淘尺码表（自动识别 cm 与英寸）',
              })}
            </span>
            <button
              type="button"
              onClick={async () => {
                try {
                  if (!navigator.clipboard?.readText) {
                    throw new Error('Clipboard unavailable');
                  }
                  const clip = await navigator.clipboard.readText();
                  if (clip && clip.trim()) {
                    applyParsedSpec(clip);
                    onNotify(
                      pick(locale, {
                        en: 'Size chart pasted & graded instantly!',
                        es: '¡Tabla de tallas pegada y calculada!',
                        zh: '已自动读取剪贴板尺码表并完成选码！',
                      }),
                    );
                  } else {
                    onNotify(
                      pick(locale, {
                        en: 'Clipboard is empty — copy a store size chart first or tap a sample below.',
                        es: 'Portapapeles vacío — copia una guía de tallas primero.',
                        zh: '剪贴板为空，请先复制商品尺码表或点击下方示例。',
                      }),
                    );
                  }
                } catch {
                  onNotify(
                    pick(locale, {
                      en: 'Press Cmd/Ctrl+V in the box below to paste your size chart.',
                      es: 'Pulsa Cmd/Ctrl+V en el cuadro para pegar la tabla.',
                      zh: '请在下方输入框按 Cmd/Ctrl+V（或长按粘贴）尺码表。',
                    }),
                  );
                }
              }}
              className="px-2.5 py-1 rounded-full ft-card text-[11px] font-medium text-[var(--signal-vermilion)] hover:text-[var(--ink)] inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <ClipboardPaste className="w-3 h-3" />
              <span>
                {pick(locale, {
                  en: 'Paste Clipboard',
                  es: 'Pegar',
                  zh: '一键粘贴剪贴板',
                })}
              </span>
            </button>
          </div>
          <textarea
            rows={2}
            value={pasteText}
            onChange={(e) => applyParsedSpec(e.target.value)}
            placeholder={pick(locale, {
              en: 'Paste multi-line store size table (XS–XL, Bust/Shoulder/Back Length) or single line (118cm / 46.5")…',
              es: 'Pega toda la tabla de tallas (XS–XL) o una línea (Largo: 118cm, Modelo 178cm)…',
              zh: '直接粘贴整张尺码表（支持多行表格、胸围/肩宽/衣长矩阵、cm/英寸）或单行衣长…',
            })}
            className="w-full px-3.5 py-2 rounded-xl ft-card text-[12.5px] placeholder:text-[var(--ink-muted)] focus:outline-none resize-y leading-relaxed"
          />
          <div className="flex flex-wrap items-center gap-1.5">
            {QUICK_SIZE_CHART_SAMPLES.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => applyParsedSpec(sample.raw)}
                className="px-2.5 py-1 rounded-full ft-card text-[11px] ft-secondary hover:text-[var(--ink)] cursor-pointer"
              >
                {pick(locale, {
                  en: sample.badgeEn,
                  es: sample.badgeEs,
                  zh: sample.badgeZh,
                })}
              </button>
            ))}
          </div>

          {multiSizeSummary && (
            <div
              className={`p-3 rounded-xl ft-card border space-y-2 animate-page-enter ${
                multiSizeSummary.winningRow.totalBindDeficitCm > 0
                  ? 'border-[var(--signal-vermilion)]/35'
                  : 'border-[var(--signal-sage)]/35'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span
                  className={`font-semibold ${
                    multiSizeSummary.winningRow.totalBindDeficitCm > 0
                      ? 'text-[var(--signal-vermilion)]'
                      : 'text-[var(--signal-sage)]'
                  }`}
                >
                  {multiSizeSummary.winningRow.totalBindDeficitCm > 0
                    ? pick(locale, {
                        en: `Closest Listed Size: Size ${multiSizeSummary.winningSizeLabel} (${multiSizeSummary.winningRow.garmentLengthCm}cm · Still Tight — Skip / Size Up)`,
                        es: `Talla Más Cercana: ${multiSizeSummary.winningSizeLabel} (${multiSizeSummary.winningRow.garmentLengthCm}cm · Sigue Estrecha)`,
                        zh: `表中最接近尺码：${multiSizeSummary.winningSizeLabel} 码（衣长 ${multiSizeSummary.winningRow.garmentLengthCm}cm · 围度仍偏紧，建议放弃或选更大码）`,
                      })
                    : pick(locale, {
                        en: `★ Best Size for ${viewerHeightCm}cm: Size ${multiSizeSummary.winningSizeLabel} (${multiSizeSummary.winningRow.garmentLengthCm}cm · ${multiSizeSummary.winningRow.verdict.confidenceScore}% Match)`,
                        es: `★ Mejor Talla para ${viewerHeightCm}cm: ${multiSizeSummary.winningSizeLabel} (${multiSizeSummary.winningRow.garmentLengthCm}cm · ${multiSizeSummary.winningRow.verdict.confidenceScore}%)`,
                        zh: `★ ${viewerHeightCm}cm 最佳尺码：${multiSizeSummary.winningSizeLabel} 码（衣长 ${multiSizeSummary.winningRow.garmentLengthCm}cm · ${multiSizeSummary.winningRow.verdict.confidenceScore}% 契合）`,
                      })}
                </span>
                <span className="font-mono-tech text-[10.5px] ft-muted">
                  {multiSizeSummary.rows.length}{' '}
                  {pick(locale, { en: 'sizes graded', es: 'tallas', zh: '个尺码已对比' })}
                </span>
              </div>
              {multiSizeSummary.sizeDriftNotice && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--signal-ochre)]/14 text-[var(--signal-ochre)] border border-[var(--signal-ochre)]/30 text-[11px] font-medium">
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                  <span>{multiSizeSummary.sizeDriftNotice.badge}</span>
                </div>
              )}
              <div className="flex flex-wrap items-center gap-1.5">
                {multiSizeSummary.rows.map((row) => {
                  const isWinner = row.sizeLabel === multiSizeSummary.winningSizeLabel;
                  const isSelected =
                    activeMultiSelection?.activeRow.sizeLabel === row.sizeLabel &&
                    garmentLengthCm === row.garmentLengthCm;
                  return (
                    <button
                      key={row.sizeLabel}
                      type="button"
                      onClick={() => {
                        setManualPinnedSizeLabel(isWinner ? null : row.sizeLabel);
                        setGarmentLengthCm(row.garmentLengthCm);
                        setShoulderCm(row.shoulderCm);
                        setGarmentBustCm(row.garmentBustCm);
                        setGarmentWaistCm(row.garmentWaistCm);
                        setGarmentHipCm(row.garmentHipCm);
                      }}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-mono-tech cursor-pointer inline-flex items-center gap-1 ${
                        isSelected ? 'ft-btn-primary' : 'ft-pill'
                      }`}
                    >
                      <span>{row.sizeLabel}</span>
                      {isWinner && <span className="text-[#E0A458]">★</span>}
                      <span className="opacity-75">
                        {row.garmentLengthCm}cm
                        {row.garmentBustCm ? ` · B${row.garmentBustCm}` : ''}
                        {row.garmentHipCm ? ` · H${row.garmentHipCm}` : ''} · {row.verdict.confidenceScore}%
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Category Pills + Sliders */}
        <div className="space-y-4">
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Listed Garment Length */}
            <div className="p-3.5 rounded-2xl ft-card space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="ft-secondary">
                  {pick(locale, { en: 'Store Garment Length', es: 'Largo de Prenda', zh: '商品标注衣长' })}
                </span>
                <span className="font-mono-tech font-semibold">
                  {garmentLengthCm} cm ({(garmentLengthCm / 2.54).toFixed(1)}&quot;)
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1 pt-0.5">
                {[58, 74, 98, 114, 128].map((cmVal) => (
                  <button
                    key={cmVal}
                    type="button"
                    onClick={() => setGarmentLengthCm(cmVal)}
                    className={`px-2 py-0.5 rounded-full font-mono-tech text-[10.5px] cursor-pointer ${
                      garmentLengthCm === cmVal ? 'ft-btn-primary' : 'ft-wash ft-secondary'
                    }`}
                  >
                    {cmVal}cm
                  </button>
                ))}
              </div>
              <input
                type="range"
                min={36}
                max={155}
                value={garmentLengthCm}
                onChange={(e) => setGarmentLengthCm(Number(e.target.value))}
                className="atelier-slider"
                aria-label="Store garment length in cm"
              />
            </div>

            {/* Your Real Height */}
            <div className="p-3.5 rounded-2xl ft-card space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="ft-secondary">
                  {pick(locale, { en: 'Your Height', es: 'Tu Estatura', zh: '你的真实身高' })}
                </span>
                <span className="font-mono-tech font-semibold">
                  {viewerHeightCm} cm ({cmToFeetInches(viewerHeightCm)})
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1 pt-0.5">
                {[155, 160, 165, 170, 175, 180].map((hVal) => (
                  <button
                    key={hVal}
                    type="button"
                    onClick={() => {
                      setViewerHeightCm(hVal);
                      onUpdateFitProfile({ ...fitProfile, heightCm: hVal });
                    }}
                    className={`px-2 py-0.5 rounded-full font-mono-tech text-[10.5px] cursor-pointer ${
                      viewerHeightCm === hVal ? 'ft-btn-primary' : 'ft-wash ft-secondary'
                    }`}
                  >
                    {hVal}cm
                  </button>
                ))}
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
                className="atelier-slider"
                aria-label="Your height in cm"
              />
              {initialViewer.sharedHeightCm && initialViewer.sharedHeightCm !== viewerHeightCm && (
                <button
                  type="button"
                  onClick={() => setViewerHeightCm(initialViewer.sharedHeightCm!)}
                  className="text-[11px] text-[var(--signal-vermilion)] hover:underline cursor-pointer"
                >
                  {pick(locale, {
                    en: `Switch to shared link’s ${initialViewer.sharedHeightCm}cm height →`,
                    es: `Probar la estatura del enlace (${initialViewer.sharedHeightCm}cm) →`,
                    zh: `切换查看分享链接中的 ${initialViewer.sharedHeightCm}cm 落点 →`,
                  })}
                </button>
              )}
            </div>
          </div>

          {/* Zero-Tape Usual Size Rosetta Selector + Instant 7-Region Equivalence */}
          <div className="px-3 py-2 rounded-2xl ft-wash space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11.5px] ft-secondary">
                {pick(locale, {
                  en: 'Usual Size (No Tape Needed):',
                  es: 'Tu Talla Habitual (Sin Cinta):',
                  zh: '常穿尺码（免软尺自动防卡码）：',
                })}
              </span>
              <div className="flex items-center gap-1">
                {USUAL_SIZE_TIERS.map((tier) => {
                  const active = usualSize === tier;
                  return (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => {
                        const nextTier = usualSize === tier ? undefined : tier;
                        setUsualSize(nextTier);
                        onUpdateFitProfile({
                          ...fitProfile,
                          heightCm: viewerHeightCm,
                          build: viewerBuild,
                          usualSize: nextTier,
                        });
                      }}
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono-tech cursor-pointer ${
                        active
                          ? 'ft-btn-primary font-semibold'
                          : 'ft-card ft-secondary hover:text-[var(--ink)]'
                      }`}
                    >
                      {tier}
                    </button>
                  );
                })}
              </div>
            </div>
            {usualSize && (() => {
              const row = GLOBAL_SIZE_ROSETTA_TABLE[usualSize];
              return (
                <p className="font-mono-tech text-[10.5px] ft-muted">
                  {row.us} · {row.uk} · {row.euFr} · {row.it} · {row.cn} · {row.jp}
                </p>
              );
            })()}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {BUILDS.map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => {
                    setViewerBuild(b);
                    onUpdateFitProfile({ ...fitProfile, heightCm: viewerHeightCm, build: b });
                  }}
                  className={`px-2.5 py-1 rounded-full text-[11px] cursor-pointer ${
                    viewerBuild === b ? 'ft-pill-active font-medium' : 'ft-pill'
                  }`}
                >
                  {formatBuildLabel(b, locale)}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setViewerBustCm((cur) => (cur === undefined ? 88 : undefined))}
                className={`px-3 py-1 rounded-full text-[11px] cursor-pointer ${
                  viewerBustCm !== undefined ? 'ft-pill-active font-medium' : 'ft-pill'
                }`}
              >
                {viewerBustCm !== undefined
                  ? pick(locale, {
                      en: `My Bust: ${viewerBustCm}cm ×`,
                      es: `Busto: ${viewerBustCm}cm ×`,
                      zh: `净胸围 ${viewerBustCm}cm ×`,
                    })
                  : pick(locale, {
                      en: '+ Bust Ease',
                      es: '+ Pecho',
                      zh: '+ 测胸围',
                    })}
              </button>
              <button
                type="button"
                onClick={() => setViewerHipCm((cur) => (cur === undefined ? 96 : undefined))}
                className={`px-3 py-1 rounded-full text-[11px] cursor-pointer ${
                  viewerHipCm !== undefined ? 'ft-pill-active font-medium' : 'ft-pill'
                }`}
              >
                {viewerHipCm !== undefined
                  ? pick(locale, {
                      en: `My Hip: ${viewerHipCm}cm ×`,
                      es: `Cadera: ${viewerHipCm}cm ×`,
                      zh: `净臀围 ${viewerHipCm}cm ×`,
                    })
                  : pick(locale, {
                      en: '+ Hip Ease',
                      es: '+ Cadera',
                      zh: '+ 测臀围',
                    })}
              </button>
              <button
                type="button"
                onClick={() => setHasStretch((v) => !v)}
                className={`px-3 py-1 rounded-full text-[11px] cursor-pointer ${
                  hasStretch ? 'ft-btn-primary' : 'ft-pill'
                }`}
              >
                {hasStretch
                  ? pick(locale, { en: 'Stretch / Knit', es: 'Con Elasticidad', zh: '含弹力/针织' })
                  : pick(locale, { en: 'Woven Non-Stretch', es: 'Sin Elasticidad', zh: '梭织无弹力' })}
              </button>
            </div>
          </div>

          {viewerBustCm !== undefined && (
            <div className="p-3.5 rounded-2xl ft-card space-y-2 animate-page-enter">
              <div className="flex items-center justify-between text-xs">
                <span className="ft-secondary">
                  {pick(locale, {
                    en: 'Your Full Bust / Chest Circumference (Optional)',
                    es: 'Tu Contorno de Busto / Pecho (Opcional)',
                    zh: '你的净胸围（开启胸围 × 衣长防紧绷选码）',
                  })}
                </span>
                <span className="font-mono-tech font-semibold">
                  {viewerBustCm} cm ({(viewerBustCm / 2.54).toFixed(1)}&quot;)
                </span>
              </div>
              <input
                type="range"
                min={70}
                max={135}
                value={viewerBustCm}
                onChange={(e) => setViewerBustCm(Number(e.target.value))}
                className="atelier-slider"
                aria-label="Your bust circumference in cm"
              />
            </div>
          )}

          {viewerHipCm !== undefined && (
            <div className="p-3.5 rounded-2xl ft-card space-y-2 animate-page-enter">
              <div className="flex items-center justify-between text-xs">
                <span className="ft-secondary">
                  {pick(locale, {
                    en: 'Your Full Hip Circumference (Optional Dress / Coat Contour)',
                    es: 'Tu Contorno de Cadera (Opcional para Vestidos / Abrigos)',
                    zh: '你的净臀围（开启连衣裙 / 大衣梨形防卡胯选码）',
                  })}
                </span>
                <span className="font-mono-tech font-semibold">
                  {viewerHipCm} cm ({(viewerHipCm / 2.54).toFixed(1)}&quot;)
                </span>
              </div>
              <input
                type="range"
                min={74}
                max={145}
                value={viewerHipCm}
                onChange={(e) => setViewerHipCm(Number(e.target.value))}
                className="atelier-slider"
                aria-label="Your hip circumference in cm"
              />
            </div>
          )}
        </div>

        {/* Live Vector Twin Silhouette & Hem-Line Ruler (Store Model vs You) */}
        <TwinProportionDiagram
          garmentLengthCm={garmentLengthCm}
          category={category}
          locale={locale}
          badgeText={
            activeMultiSelection
              ? activeMultiSelection.verdictCardBadge
              : `${verdict.relativeDropCm >= 0 ? `+${verdict.relativeDropCm}` : verdict.relativeDropCm}cm vs ${modelHeightCm}cm`
          }
          left={{
            heightCm: modelHeightCm,
            title: pick(locale, {
              en: `MODEL · ${modelHeightCm}cm`,
              es: `MODELO · ${modelHeightCm}cm`,
              zh: `官图模特 · ${modelHeightCm}cm`,
            }),
            sublabel: verdict.modelZoneLabel,
            accentHex: '#6E6960',
          }}
          right={{
            heightCm: viewerHeightCm,
            title: pick(locale, {
              en: `YOU · ${viewerHeightCm}cm (${cmToFeetInches(viewerHeightCm)})`,
              es: `TÚ · ${viewerHeightCm}cm`,
              zh: `你的上身 · ${viewerHeightCm}cm`,
            }),
            sublabel: verdict.buyerZoneLabel,
            accentHex:
              verdict.decision === 'buy'
                ? '#2D5944'
                : verdict.decision === 'tailor'
                  ? '#8C5A1B'
                  : '#A64636',
          }}
        />

        {/* Verdict Hero Card */}
        <div className={`p-4 sm:p-5 rounded-2xl border space-y-3 ${badgeStyles}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 font-semibold text-sm sm:text-base">
              {verdict.decision === 'buy' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              )}
              <span>{verdict.headline}</span>
            </div>
            <span className="font-mono-tech text-xs px-2.5 py-0.5 rounded-full bg-black/8">
              {verdict.floorClearanceCm >= 0
                ? pick(locale, {
                    en: `${verdict.floorClearanceCm}cm floor clearance`,
                    es: `${verdict.floorClearanceCm}cm al suelo`,
                    zh: `离地 ${verdict.floorClearanceCm}cm`,
                  })
                : pick(locale, {
                    en: `Drags ${Math.abs(verdict.floorClearanceCm)}cm`,
                    es: `Arrastra ${Math.abs(verdict.floorClearanceCm)}cm`,
                    zh: `拖地 ${Math.abs(verdict.floorClearanceCm)}cm`,
                  })}
            </span>
          </div>

          <p className="text-[13px] text-[var(--ink)] leading-relaxed">{verdict.summary}</p>

          {verdict.bustNote && (
            <p className="text-xs ft-secondary leading-relaxed">{verdict.bustNote}</p>
          )}

          {verdict.hipNote && (
            <p className="text-xs ft-secondary leading-relaxed">{verdict.hipNote}</p>
          )}

          {verdict.shoulderNote && (
            <p className="text-xs ft-secondary leading-relaxed">{verdict.shoulderNote}</p>
          )}

          {verdict.tailorTicket && (() => {
            const advisory = evaluateAlterationFeasibility(
              verdict.spec.category,
              verdict.spec.garmentLengthCm,
              verdict.goldenTargetCm,
              locale,
            );
            const warnTone =
              advisory.feasibility === 'structural_warning'
                ? 'text-[var(--signal-vermilion)]'
                : advisory.feasibility === 'moderate'
                  ? 'text-[var(--signal-ochre)]'
                  : 'text-[var(--signal-sage)]';
            return (
              <div className="pt-1.5 space-y-2 border-t border-[var(--whisper-line)]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-mono-tech text-[var(--ink)] inline-flex items-center gap-1.5">
                    <Scissors className="w-3.5 h-3.5 shrink-0" />
                    {verdict.tailorTicket}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      if (await copyTextSafe(advisory.tailorShopInstruction)) {
                        setCopiedTicket(true);
                        window.setTimeout(() => setCopiedTicket(false), 2000);
                        onNotify(
                          pick(locale, {
                            en: 'Tailor shop alteration note copied!',
                            es: '¡Nota para tu sastre copiada!',
                            zh: '给裁缝师傅的改衣说明已复制！',
                          }),
                        );
                      }
                    }}
                    className="px-3 py-1 rounded-full ft-card text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedTicket ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>
                      {pick(locale, {
                        en: 'Copy Note for Tailor',
                        es: 'Copiar Nota Sastre',
                        zh: '复制给裁缝的说明',
                      })}
                    </span>
                  </button>
                </div>
                {advisory.hemTrimCm > 0 && (
                  <div className="p-2.5 rounded-xl ft-card space-y-0.5 text-[11.5px]">
                    <p className={`font-mono-tech text-[11px] font-semibold ${warnTone}`}>
                      {advisory.badgeLabel}
                    </p>
                    <p className="ft-secondary leading-snug">{advisory.proportionRiskNote}</p>
                  </div>
                )}
              </div>
            );
          })()}
        </div>

        {/* Studio-Branded Buyer Order & Calling Card Concierge Bar (When opened via /fit?studio=...) */}
        {(initialSpec?.studioHandle || initialSpec?.studioWhatsapp) && (() => {
          const partnerName =
            initialSpec?.studioName ||
            (initialSpec?.studioHandle ? `@${initialSpec.studioHandle}` : 'Studio');
          const studioOrderWaUrl = buildBuyerToStudioFitOrderWhatsAppUrl({
            studioWhatsapp: initialSpec?.studioWhatsapp,
            studioName: partnerName,
            category,
            garmentLengthCm,
            viewerHeightCm,
            usualSize,
            recommendedSizeLabel: activeMultiSelection?.activeRow.sizeLabel,
            decision: verdict.decision,
            tailorTicket: verdict.tailorTicket,
            fitShareUrl: verdict.shareUrl,
            locale,
          });
          return (
            <div className="p-3.5 rounded-2xl ft-card border border-[#1E7E48]/30 flex flex-wrap items-center justify-between gap-3 animate-page-enter">
              <div className="space-y-0.5 min-w-0">
                <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#1E7E48]">
                  {pick(locale, {
                    en: 'STUDIO FIT CONCIERGE · PRE-QUALIFIED SIZE HANDOFF',
                    es: 'CONCIERGE DE TALLA DEL ESTUDIO',
                    zh: '工作室直达测码单 · 一键带身高尺码咨询下单',
                  })}
                </span>
                <p className="text-xs font-semibold truncate">
                  {partnerName}
                  {initialSpec?.studioHandle ? ` (@${initialSpec.studioHandle})` : ''}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {studioOrderWaUrl && (
                  <a
                    href={studioOrderWaUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3.5 py-2 rounded-full bg-[#1E7E48] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity"
                  >
                    <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {pick(locale, {
                        en: `Send My ${viewerHeightCm}cm Fit on WhatsApp ↗`,
                        es: `Enviar Mi Talla (${viewerHeightCm}cm) por WhatsApp ↗`,
                        zh: `带 ${viewerHeightCm}cm 实测结果发 WhatsApp ↗`,
                      })}
                    </span>
                  </a>
                )}
                {initialSpec?.studioHandle && onOpenStudioCard && (
                  <button
                    type="button"
                    onClick={() => onOpenStudioCard(initialSpec.studioHandle!)}
                    className="px-3.5 py-2 rounded-full ft-pill text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>
                      {pick(locale, {
                        en: `View @${initialSpec.studioHandle} Card →`,
                        es: `Ver @${initialSpec.studioHandle} →`,
                        zh: `查看 @${initialSpec.studioHandle} 名片 →`,
                      })}
                    </span>
                  </button>
                )}
              </div>
            </div>
          );
        })()}

        {/* Better-Fitting Indie Studio Alternatives */}
        {verdict.betterIndieMatches.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold ft-secondary">
                {pick(locale, {
                  en: `Pre-Calibrated Indie Pieces for ${viewerHeightCm}cm`,
                  es: `Piezas Independientes Calibradas para ${viewerHeightCm}cm`,
                  zh: `天然契合 ${viewerHeightCm}cm 身高的独立设计师单品`,
                })}
              </span>
              {onOpenFitPassport && (
                <button
                  type="button"
                    onClick={() => {
                      onClose();
                      onOpenFitPassport();
                    }}
                    className="text-[11.5px] font-medium text-[var(--signal-vermilion)] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>
                      {pick(locale, {
                        en: 'My Full cm Passport →',
                        es: 'Mi Pasaporte cm →',
                        zh: '查看完整黄金衣长护照 →',
                      })}
                    </span>
                  </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {verdict.betterIndieMatches.map((m) => {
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
                    <div className="w-11 h-14 rounded-xl overflow-hidden shrink-0 ft-wash">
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
                        {m.recommendedSize} · {m.fitScore}% Fit · {m.design.authorHandle}
                      </p>
                    </div>
                    <ArrowUpRight className="w-4 h-4 ft-muted group-hover:text-[var(--ink)] shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Viral Group-Chat & 4:5 Visual Verdict PNG Share Footer */}
        <div className="pt-2 border-t border-[var(--whisper-line)] flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={buildWhatsAppShareFitVerdictUrl({
                shareUrl: verdict.shareUrl,
                headline: verdict.headline,
                garmentLengthCm,
                viewerHeightCm,
                usualSize,
                locale,
              })}
              target="_blank"
              rel="noreferrer"
              className="px-4 py-2.5 rounded-full bg-[#1E7E48] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>
                {pick(locale, {
                  en: 'Send to WhatsApp',
                  es: 'Enviar a WhatsApp',
                  zh: '发到 WhatsApp',
                })}
              </span>
            </a>

            <button
              type="button"
              onClick={() => void handleCopyShareLink()}
              className="px-4 py-2.5 rounded-full ft-btn-primary text-xs font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
              <span>
                {pick(locale, {
                  en: 'Copy Group-Chat Link (/fit)',
                  es: 'Copiar Enlace (/fit)',
                  zh: '复制闺蜜群实测链接 (/fit)',
                })}
              </span>
            </button>

            <button
              type="button"
              disabled={exportingPng}
              onClick={() => void handleDownloadVerdictPng()}
              className="px-4 py-2.5 rounded-full ft-pill text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              {exportingPng ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>
                {pick(locale, {
                  en: 'Save 4:5 Verdict Card',
                  es: 'Guardar Tarjeta 4:5 PNG',
                  zh: '保存 4:5 落点对比图',
                })}
              </span>
            </button>

            {onOpenBestieDuel && (
              <button
                type="button"
                onClick={() => {
                  const friendDefault = viewerHeightCm <= 165 ? 174 : 158;
                  onClose();
                  onOpenBestieDuel({
                    heightACm: viewerHeightCm,
                    heightBCm: friendDefault,
                    category,
                    garmentLengthCm,
                  });
                }}
                className="px-3.5 py-2.5 rounded-full ft-pill text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>
                  {pick(locale, {
                    en: 'Duel With Friend →',
                    es: 'Duelo con Amiga →',
                    zh: '和闺蜜比同款落点 →',
                  })}
                </span>
              </button>
            )}
          </div>
          <span className="text-[11px] ft-muted">
            {pick(locale, {
              en: '178cm model vs your height · $0 AI tokens',
              es: 'Modelo 178cm vs tu altura · $0 tokens IA',
              zh: '官图模特 vs 你的身高 · 零 Token 物理换算',
            })}
          </span>
        </div>
      </div>
    </div>
  );
};
