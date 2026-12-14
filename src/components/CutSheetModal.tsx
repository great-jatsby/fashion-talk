import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Building2,
  Check,
  Copy,
  Download,
  FileCode2,
  FileText,
  Heart,
  Layers,
  MapPin,
  Printer,
  Ruler,
  Scissors,
  X,
} from 'lucide-react';
import { pick } from '../data/i18n';
import { getLocalizedTitle } from '../data/lookLocalization';
import {
  buildSampleRoomRfqBrief,
  matchSampleRoomsForGarment,
  VerifiedSampleRoom,
} from '../data/sampleRooms';
import {
  buildProductionCutSheet,
  cmToInches,
  exportCutSheetMarkdown,
  GradedSize,
} from '../engine/cutSheetEngine';
import {
  buildCombinedTechFlatSvg,
  buildGarmentPatternDxf,
} from '../engine/dxfPatternExporter';
import { formatHemBlockLabel } from '../engine/microBatchEngine';
import { buildAgentSpecJson } from '../engine/shareCodec';
import { FashionDesign, HemBlockCode, Locale } from '../types/fashion';
import { GarmentIllustration } from './GarmentIllustration';
import type { SupportModalFocus } from './SupportProjectModal';

interface CutSheetModalProps {
  open: boolean;
  onClose: () => void;
  design: FashionDesign;
  locale: Locale;
  onOpenSupportModal?: (focus?: SupportModalFocus) => void;
  onNotify: (msg: string) => void;
}

const SIZES: GradedSize[] = ['XS', 'S', 'M', 'L', 'XL'];

export const CutSheetModal: React.FC<CutSheetModalProps> = ({
  open,
  onClose,
  design,
  locale,
  onOpenSupportModal,
  onNotify,
}) => {
  const [unit, setUnit] = useState<'cm' | 'in'>('cm');
  const [targetMoq, setTargetMoq] = useState<number>(10);
  const [cadSize, setCadSize] = useState<GradedSize>('M');
  const [cadHemBlock, setCadHemBlock] = useState<HemBlockCode>('standard_0cm');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const sheet = useMemo(() => buildProductionCutSheet(design, locale), [design, locale]);
  const matchedRooms = useMemo(
    () => matchSampleRoomsForGarment(design, { targetMoq, locale }).slice(0, 3),
    [design, targetMoq, locale],
  );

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

  const handleCopyMarkdown = async () => {
    const md = exportCutSheetMarkdown(design, sheet, locale);
    try {
      await navigator.clipboard.writeText(md);
      setCopiedKey('md');
      setTimeout(() => setCopiedKey(null), 1800);
      onNotify(
        pick(locale, {
          en: 'Production Cut-Sheet Markdown copied for pattern maker.',
          es: 'Ficha técnica copiada en Markdown.',
          zh: '制版生产工艺单（Markdown）已复制，可直接发给打版师。',
        }),
      );
    } catch {
      onNotify('Copy failed');
    }
  };

  const handleCopyJson = async () => {
    const json = buildAgentSpecJson(design);
    try {
      await navigator.clipboard.writeText(json);
      setCopiedKey('json');
      setTimeout(() => setCopiedKey(null), 1800);
      onNotify(
        pick(locale, {
          en: 'Structured Garment DNA JSON copied for your AI agent.',
          es: 'JSON de diseño copiado para tu agente IA.',
          zh: '结构化服装 DNA JSON 已复制，可直接发给你的个人 AI。',
        }),
      );
    } catch {
      onNotify('Copy failed');
    }
  };

  const handleCopyRfq = async (room: VerifiedSampleRoom) => {
    const rfq = buildSampleRoomRfqBrief(design, sheet, room, targetMoq, locale);
    try {
      await navigator.clipboard.writeText(rfq);
      setCopiedKey(room.id);
      setTimeout(() => setCopiedKey(null), 1800);
      onNotify(
        pick(locale, {
          en: `Sample-Room RFQ copied for ${room.name}!`,
          es: `Solicitud RFQ copiada para ${room.name}.`,
          zh: `已生成并复制发往「${room.cityZh}」的小单打版询价单（含 XS–XL 推码尺寸与单耗）！`,
        }),
      );
    } catch {
      onNotify('Copy failed');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadDxf = () => {
    const summary = buildGarmentPatternDxf(design, {
      size: cadSize,
      hemBlock: cadHemBlock,
      seamAllowanceCm: 1.5,
    });
    const blob = new Blob([summary.dxfContent], { type: 'application/dxf;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = summary.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify(
      pick(locale, {
        en: `Downloaded 1:1 cm CAD Pattern (${summary.fileName}) for CLO3D / Gerber / Illustrator!`,
        es: `Patrón CAD 1:1 cm (${summary.fileName}) descargado.`,
        zh: `已导出 1:1 厘米级 CAD 纸样底版（${summary.fileName}，可直接拖入 CLO3D / 格柏 / Illustrator）！`,
      }),
    );
  };

  const handleDownloadVectorSvg = () => {
    const svg = buildCombinedTechFlatSvg(design);
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const slugBase = (design.slug || design.issueCode).toLowerCase().replace(/[^a-z0-9-]+/g, '-');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slugBase}-tech-flats.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify(
      pick(locale, {
        en: 'Vector Front + Back Tech Flats (.SVG) downloaded!',
        es: 'Bocetos vectoriales (.SVG) descargados.',
        zh: '前/后片矢量平面款式图（.SVG）已下载！',
      }),
    );
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[82] bg-black/58 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Atelier Production Cut-Sheet"
        onClick={(e) => e.stopPropagation()}
        className="gallery-modal w-full max-w-[1040px] max-h-[92vh] overflow-y-auto animate-modal-pop"
      >
        {/* Top Studio Masthead */}
        <div className="sticky top-0 z-20 bg-[var(--surface)] px-6 sm:px-8 py-5 flex items-center justify-between gap-4 border-b border-[var(--whisper-line)]">
          <div className="min-w-0">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] ft-muted">
              {pick(locale, {
                en: `ATELIER PRODUCTION CUT-SHEET · ${sheet.styleRef}`,
                es: `FICHA DE PRODUCCIÓN · ${sheet.styleRef}`,
                zh: `独立工作室打版工艺单 · ${sheet.styleRef}`,
              })}
            </p>
            <h2 className="font-editorial text-2xl sm:text-3xl font-medium truncate">
              {title}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrint}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full ft-pill text-xs cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{pick(locale, { en: 'Print A4', es: 'Imprimir A4', zh: '打印 A4' })}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full ft-wash flex items-center justify-center cursor-pointer"
              aria-label="Close cut-sheet"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 sm:p-8 space-y-8">
          {/* Top Summary Strip: Front & Back Technical Flats + Key Yardage Metrics */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-5 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[#FAF9F6] text-[#141312] p-4 ring-1 ring-[var(--whisper-line)] flex flex-col items-center">
                <span className="font-mono-tech text-[9.5px] uppercase tracking-[0.16em] text-[#858076] mb-2">
                  {pick(locale, { en: 'FRONT FLAT', es: 'DELANTERO', zh: '前片平面款式图' })}
                </span>
                <div className="w-full aspect-[3/4]">
                  <GarmentIllustration dna={design.dna} view="front" />
                </div>
              </div>
              <div className="rounded-2xl bg-[#FAF9F6] text-[#141312] p-4 ring-1 ring-[var(--whisper-line)] flex flex-col items-center">
                <span className="font-mono-tech text-[9.5px] uppercase tracking-[0.16em] text-[#858076] mb-2">
                  {pick(locale, { en: 'BACK FLAT', es: 'ESPALDA', zh: '后片平面款式图' })}
                </span>
                <div className="w-full aspect-[3/4]">
                  <GarmentIllustration dna={design.dna} view="back" />
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col justify-between gap-4">
              {/* Quick Production Numbers */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-2xl ft-card p-4">
                  <p className="font-mono-tech text-[10px] uppercase tracking-wider ft-muted">
                    {pick(locale, { en: 'Shell Yardage', es: 'Metraje Principal', zh: '主料预估单耗' })}
                  </p>
                  <p className="font-editorial text-3xl mt-1">
                    {sheet.estimatedShellMeters} m
                  </p>
                  <p className="text-[11px] ft-secondary mt-0.5">
                    {pick(locale, { en: 'at 145cm bolt width', es: 'ancho 145cm', zh: '按 145cm 门幅计' })}
                  </p>
                </div>

                <div className="rounded-2xl ft-card p-4">
                  <p className="font-mono-tech text-[10px] uppercase tracking-wider ft-muted">
                    {pick(locale, { en: 'Lining Allowance', es: 'Forro', zh: '里布用料' })}
                  </p>
                  <p className="font-editorial text-3xl mt-1">
                    {sheet.liningMeters > 0 ? `${sheet.liningMeters} m` : 'Unlined'}
                  </p>
                  <p className="text-[11px] ft-secondary mt-0.5">
                    {sheet.liningMeters > 0
                      ? pick(locale, { en: 'Cupro Bemberg 65gsm', es: 'Cupro 65gsm', zh: '宾霸铜氨丝里布' })
                      : pick(locale, { en: 'French seam interior', es: 'Costura francesa', zh: '无里全包边工艺' })}
                  </p>
                </div>

                <div className="rounded-2xl ft-card p-4">
                  <p className="font-mono-tech text-[10px] uppercase tracking-wider ft-muted">
                    {pick(locale, { en: 'Colorway Chips', es: 'Paleta', zh: '色卡标准' })}
                  </p>
                  <div className="flex items-center gap-1.5 mt-2.5">
                    {design.dna.palette.map((sw) => (
                      <div key={sw.hex} className="flex flex-col items-center gap-1">
                        <span
                          className="w-6 h-6 rounded-full ring-1 ring-current/20"
                          style={{ backgroundColor: sw.hex }}
                          title={`${sw.nameEn} ${sw.hex}`}
                        />
                        <span className="font-mono-tech text-[8.5px] ft-muted">{sw.hex}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Seam Finish + Construction Spec */}
              <div className="rounded-2xl ft-wash p-5 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-medium">
                  <Scissors className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
                  <span>
                    {pick(locale, {
                      en: 'Sample Room Construction & Seam Spec',
                      es: 'Especificación de Confección y Costuras',
                      zh: '样衣房车缝与止口工艺规范',
                    })}
                  </span>
                </div>
                <ul className="space-y-1.5 text-xs ft-secondary leading-relaxed">
                  {sheet.constructionSteps.map((step, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="font-mono-tech text-[10px] ft-muted mt-0.5">
                        0{i + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* V3.5 Open Couture 1:1 Scale CAD (.DXF) & Vector (.SVG) Pattern Block Exporter */}
              <div className="rounded-2xl ft-card p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold inline-flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-[var(--signal-sage)]" />
                    <span>
                      {pick(locale, {
                        en: '1:1 CAD Starter Pattern Block (.DXF / CLO3D / Gerber)',
                        es: 'Bloque Base CAD 1:1 (.DXF / CLO3D / Gerber)',
                        zh: '1:1 厘米级开源 CAD 纸样底版导出（.DXF / CLO3D / 格柏）',
                      })}
                    </span>
                  </span>
                  <span className="font-mono-tech text-[10px] text-[var(--signal-sage)]">
                    0 SERVER BYTES · ON-DEVICE
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {SIZES.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setCadSize(sz)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-mono-tech cursor-pointer ${
                        cadSize === sz ? 'ft-pill-active' : 'ft-pill'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}

                  <span className="mx-1 ft-muted">·</span>

                  {(['petite_-6cm', 'standard_0cm', 'tall_+6cm'] as const).map((hb) => (
                    <button
                      key={hb}
                      type="button"
                      onClick={() => setCadHemBlock(hb)}
                      className={`px-2.5 py-1 rounded-full text-[11px] cursor-pointer ${
                        cadHemBlock === hb ? 'ft-pill-active' : 'ft-pill'
                      }`}
                    >
                      {hb === 'petite_-6cm'
                        ? 'Petite -6cm'
                        : hb === 'tall_+6cm'
                          ? 'Tall +6cm'
                          : 'Standard 0cm'}
                    </button>
                  ))}
                </div>

                <p className="text-[11px] ft-secondary">
                  {formatHemBlockLabel(cadHemBlock, locale)} · 1.5cm seam allowance (`CUT_LINE`, `SEW_LINE`, `GRAINLINE`)
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadDxf}
                    className="px-4 py-2 rounded-full ft-btn-primary text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>
                      {pick(locale, {
                        en: `Download ${cadSize} Pattern (.DXF)`,
                        es: `Descargar Patrón ${cadSize} (.DXF)`,
                        zh: `导出 ${cadSize} 码 1:1 纸样 (.DXF)`,
                      })}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadVectorSvg}
                    className="px-3.5 py-2 rounded-full ft-pill text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>
                      {pick(locale, {
                        en: 'Vector Flats (.SVG)',
                        es: 'Planos (.SVG)',
                        zh: '矢量款式图 (.SVG)',
                      })}
                    </span>
                  </button>
                </div>
              </div>

              {/* Export Actions */}
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleCopyMarkdown}
                  className="px-4 py-2.5 rounded-full ft-btn-primary text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedKey === 'md' ? <Check className="w-3.5 h-3.5" /> : <FileText className="w-3.5 h-3.5" />}
                  <span>
                    {pick(locale, {
                      en: 'Copy Pattern-Maker Tech Pack',
                      es: 'Copiar Tech Pack (MD)',
                      zh: '复制打版工艺单 (Markdown)',
                    })}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyJson}
                  className="px-4 py-2.5 rounded-full ft-pill text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedKey === 'json' ? <Check className="w-3.5 h-3.5 text-[var(--signal-sage)]" /> : <FileCode2 className="w-3.5 h-3.5" />}
                  <span>
                    {pick(locale, {
                      en: 'Copy AI Agent JSON',
                      es: 'Copiar JSON para IA',
                      zh: '复制 AI Agent 结构化 JSON',
                    })}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Graded Measurement Spec Table (XS – XL) */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Ruler className="w-4 h-4 text-[var(--signal-vermilion)]" />
                <h3 className="font-editorial text-2xl font-medium">
                  {pick(locale, {
                    en: 'Graded Measurement Spec (XS – XL)',
                    es: 'Tabla de Medidas Escaladas (XS – XL)',
                    zh: '全码数推码尺寸表（XS – XL）',
                  })}
                </h3>
              </div>

              <div className="inline-flex items-center p-0.5 rounded-full ft-wash text-[11px] font-mono-tech">
                <button
                  type="button"
                  onClick={() => setUnit('cm')}
                  className={`px-3 py-1 rounded-full cursor-pointer ${
                    unit === 'cm' ? 'ft-pill-active' : 'ft-muted'
                  }`}
                >
                  cm
                </button>
                <button
                  type="button"
                  onClick={() => setUnit('in')}
                  className={`px-3 py-1 rounded-full cursor-pointer ${
                    unit === 'in' ? 'ft-pill-active' : 'ft-muted'
                  }`}
                >
                  in
                </button>
              </div>
            </div>

            <div className="rounded-2xl ft-card overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--whisper-line)] text-[10.5px] font-mono-tech uppercase tracking-wider ft-muted">
                    <th className="py-3.5 px-4">Code</th>
                    <th className="py-3.5 px-4">
                      {pick(locale, { en: 'Point of Measure', es: 'Punto de Medida', zh: '测量部位' })}
                    </th>
                    {SIZES.map((sz) => (
                      <th key={sz} className="py-3.5 px-4 text-right">
                        {sz}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--whisper-line)]">
                  {sheet.measurements.map((row) => (
                    <tr key={row.code} className="hover:bg-[var(--ink)]/[0.03] transition-colors">
                      <td className="py-3 px-4 font-mono-tech text-[var(--signal-vermilion)] font-medium">
                        {row.code}
                      </td>
                      <td className="py-3 px-4 font-medium">{row.label}</td>
                      {SIZES.map((sz) => (
                        <td key={sz} className="py-3 px-4 text-right font-mono-tech ft-secondary">
                          {unit === 'cm' ? `${row.valuesCm[sz]}` : `${cmToInches(row.valuesCm[sz])}"`}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* V2.5 Verified Low-MOQ Patternmaker & Sample-Room Matcher */}
          <section className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[var(--signal-vermilion)]" />
                <h3 className="font-editorial text-2xl font-medium">
                  {pick(locale, {
                    en: 'Matched Low-MOQ Patternmakers & Sample Rooms',
                    es: 'Talleres de Patronaje y Muestras (Bajo MOQ)',
                    zh: '认证低起订量打版师与小单快反样衣房匹配',
                  })}
                </h3>
              </div>

              <div className="inline-flex items-center gap-1 p-0.5 rounded-full ft-wash text-[11px]">
                {[
                  { moq: 1, labelEn: '1 pc Proto', labelZh: '1 件头样' },
                  { moq: 10, labelEn: '10 pcs Drop', labelZh: '10 件首单' },
                  { moq: 25, labelEn: '25 pcs Batch', labelZh: '25 件小批' },
                ].map((opt) => (
                  <button
                    key={opt.moq}
                    type="button"
                    onClick={() => setTargetMoq(opt.moq)}
                    className={`px-2.5 py-1 rounded-full cursor-pointer ${
                      targetMoq === opt.moq ? 'ft-pill-active' : 'ft-muted'
                    }`}
                  >
                    {locale === 'zh' ? opt.labelZh : opt.labelEn}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {matchedRooms.map(({ room, compatibilityScore, matchReason }) => (
                <div
                  key={room.id}
                  className="rounded-2xl ft-card p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded-full ft-wash text-[10.5px] font-mono-tech text-[var(--signal-sage)]">
                        {compatibilityScore}% MATCH · MOQ {room.minMoq}
                      </span>
                      <span className="font-mono-tech text-[10px] ft-muted">
                        {locale === 'zh' ? room.leadDaysZh : room.leadDaysEn}
                      </span>
                    </div>
                    <h4 className="text-sm font-semibold leading-snug">{room.name}</h4>
                    <p className="text-[11px] ft-muted inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3" />
                      <span>
                        {pick(locale, {
                          en: room.cityEn,
                          es: room.cityEs,
                          zh: room.cityZh,
                        })}
                      </span>
                    </p>
                    <p className="text-xs ft-secondary leading-relaxed">
                      {pick(locale, {
                        en: room.craftHighlightEn,
                        es: room.craftHighlightEs,
                        zh: room.craftHighlightZh,
                      })}
                    </p>
                    <p className="text-[10.5px] font-mono-tech ft-muted">{matchReason}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleCopyRfq(room)}
                    className="w-full py-2 rounded-full ft-pill-active text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copiedKey === room.id ? (
                      <Check className="w-3.5 h-3.5 text-[var(--signal-sage)]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {copiedKey === room.id
                        ? pick(locale, { en: 'RFQ Copied!', es: '¡Copiado!', zh: '询价单已复制' })
                        : pick(locale, {
                            en: 'Copy Sample RFQ Brief',
                            es: 'Copiar Solicitud RFQ',
                            zh: '一键复制样衣询价单',
                          })}
                    </span>
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Bill of Materials (BOM) */}
          <section className="space-y-3">
            <h3 className="font-editorial text-2xl font-medium">
              {pick(locale, {
                en: 'Bill of Materials (BOM)',
                es: 'Lista de Materiales (BOM)',
                zh: '面辅料采购清单（BOM）',
              })}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {sheet.bom.map((item) => (
                <div
                  key={`${item.code}-${item.component}`}
                  className="rounded-2xl ft-card p-4 flex items-start justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <span className="font-mono-tech text-[10px] ft-muted">{item.code}</span>
                    <p className="text-xs font-medium">{item.component}</p>
                    <p className="text-[11.5px] ft-secondary">{item.spec}</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full ft-wash font-mono-tech text-[10.5px] shrink-0">
                    {item.quantity}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Zero-Paywall Public-Good Gratitude & Studio Pro Strip */}
          {onOpenSupportModal && (
            <div className="rounded-2xl ft-wash p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-start gap-2.5">
                <Heart className="w-4 h-4 text-[var(--signal-vermilion)] fill-current shrink-0 mt-0.5" />
                <p className="ft-secondary leading-relaxed">
                  {pick(locale, {
                    en: '1:1 .DXF pattern blocks & XS–XL grading run 100% free as an open public good ($0 server bytes). Saved patternmaking hours today?',
                    es: 'Los patrones .DXF 1:1 y escalado XS–XL son 100% gratuitos como bien público. ¿Te ahorró horas de patronaje?',
                    zh: '1:1 .DXF 纸样与 XS–XL 放码表作为开源公益基础设施永久免费开放。如果今天帮你省下了打版时间：',
                  })}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSupportModal('patron');
                }}
                className="px-3.5 py-2 rounded-full ft-pill-active text-[11.5px] font-medium whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
              >
                {pick(locale, {
                  en: 'Support ($5) or Studio Pro →',
                  es: 'Apoyar ($5) o Studio Pro →',
                  zh: '添一卷亚麻布 ($5) 或开通 Pro →',
                })}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
};
