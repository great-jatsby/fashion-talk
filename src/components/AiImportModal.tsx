import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, CheckCircle2, Code2, Wand2, X } from 'lucide-react';
import { pick } from '../data/i18n';
import { AI_DEMO_PACKETS, parseAiPacketToDesign } from '../engine/aiPacketParser';
import { buildProductionCutSheet } from '../engine/cutSheetEngine';
import { resolveArtDirectionVisual } from '../engine/visualDirector';
import { FashionDesign, Locale } from '../types/fashion';
import { GarmentIllustration } from './GarmentIllustration';

interface AiImportModalProps {
  open: boolean;
  onClose: () => void;
  authorHandle: string;
  locale: Locale;
  onMaterializeDesign: (design: FashionDesign) => void;
}

/**
 * V12 Direction B Instant "Paste from Claude / ChatGPT / Cursor" Materializer:
 * Paste ANY Garment DNA JSON or plain-language AI outfit answer -> live Flat Sketch,
 * 3:4 Editorial Preview, Graded Size M Spec & Yardage in <2ms ($0 platform token burn).
 */
export const AiImportModal: React.FC<AiImportModalProps> = ({
  open,
  onClose,
  authorHandle,
  locale,
  onMaterializeDesign,
}) => {
  const [rawText, setRawText] = useState(AI_DEMO_PACKETS[0].payload);
  const [previewView, setPreviewView] = useState<'flat' | 'photo'>('flat');

  const parsed = useMemo(
    () => parseAiPacketToDesign(rawText, authorHandle, locale),
    [rawText, authorHandle, locale],
  );

  const previewSheet = useMemo(
    () => (parsed ? buildProductionCutSheet(parsed.design, locale) : null),
    [parsed, locale],
  );

  const visual = useMemo(
    () => (parsed ? resolveArtDirectionVisual(parsed.design) : null),
    [parsed],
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

  return createPortal(
    <div
      className="fixed inset-0 z-50 bg-[#141312]/55 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Materialize AI Garment Design"
        onClick={(e) => e.stopPropagation()}
        className="gallery-modal w-full max-w-[1040px] max-h-[92vh] overflow-y-auto animate-modal-pop"
      >
        {/* Header */}
        <div className="sticky top-0 z-20 bg-[#FAF9F6]/94 backdrop-blur-xl px-6 sm:px-8 py-5 flex items-center justify-between gap-4 border-b border-[#141312]/[0.06]">
          <div className="min-w-0">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#B83324]">
              {pick(locale, {
                en: 'OPEN GARMENT DNA MATERIALIZER · $0 TOKEN BURN',
                es: 'MATERIALIZADOR DE ADN TEXTIL · $0 TOKENS',
                zh: '个人 AI 设计一键物化 · 零平台算力成本',
              })}
            </p>
            <h2 className="font-editorial text-2xl sm:text-3xl font-medium text-[#141312]">
              {pick(locale, {
                en: 'Paste from Claude, ChatGPT, or Cursor',
                es: 'Pega desde Claude, ChatGPT o Cursor',
                zh: '粘贴 Claude / ChatGPT / Cursor 聊出的服装方案',
              })}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-[#141312]/[0.05] hover:bg-[#141312] hover:text-white text-[#141312] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Close AI materializer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body Split */}
        <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch">
          {/* Left: Raw AI Output Input + Instant Demo Packets */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            <div className="space-y-2">
              <p className="font-mono-tech text-[10px] uppercase tracking-wider text-[#858076]">
                {pick(locale, {
                  en: 'TRY AN INSTANT AI SAMPLE OR PASTE YOUR OWN',
                  es: 'PRUEBA UN EJEMPLO DE IA O PEGA EL TUYO',
                  zh: '一键体验各平台 AI 输出样例，或直接粘贴你的对话结果',
                })}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {AI_DEMO_PACKETS.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => setRawText(sample.payload)}
                    className="px-3 py-1.5 rounded-full bg-white hover:bg-[#141312] hover:text-white text-[11px] text-[#141312] shadow-[0_2px_10px_rgba(20,19,18,0.05)] transition-colors cursor-pointer"
                  >
                    {sample.agentLabel}
                  </button>
                ))}
              </div>
            </div>

            <textarea
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              rows={13}
              placeholder={pick(locale, {
                en: 'Paste Garment DNA JSON, a ChatGPT/Claude outfit paragraph, or a Fashion Talk link…',
                es: 'Pega un JSON de ADN textil o un texto de ChatGPT/Claude…',
                zh: '直接粘贴 Garment DNA JSON、ChatGPT/Claude 的穿搭/设计回复，或 Fashion Talk 分享链接…',
              })}
              className="w-full flex-1 rounded-2xl bg-white p-4 font-mono-tech text-[11.5px] leading-relaxed text-[#141312] placeholder:text-[#858076] shadow-[0_10px_30px_-20px_rgba(20,19,18,0.1)] focus:outline-none focus:ring-2 focus:ring-[#141312]/15 resize-none"
            />

            {parsed && (
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#2E5A44]/10 text-[#2E5A44] font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {parsed.sourceKind === 'garment_dna_json'
                      ? 'Garment DNA v2 JSON'
                      : parsed.sourceKind === 'share_link'
                        ? 'Fashion Talk Share Code'
                        : 'AI Prose Parsed Live'}
                  </span>
                </span>
                {parsed.extractedSummary.slice(1).map((item, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-1 rounded-full bg-[#EDEAE2] text-[#5C5850]"
                  >
                    {item}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Right: Live Materialized Garment Preview (Flat Sketch / Photo + Graded Specs) */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-4 rounded-3xl bg-white p-5 shadow-[0_16px_48px_-24px_rgba(20,19,18,0.12)]">
            {parsed && visual && previewSheet ? (
              <>
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[#858076]">
                      {pick(locale, {
                        en: 'LIVE MATERIALIZED PREVIEW',
                        es: 'VISTA PREVIA EN VIVO',
                        zh: '实时解析立体预览',
                      })}
                    </span>
                    <div className="inline-flex rounded-full bg-[#F6F4EF] p-0.5 text-[10.5px]">
                      <button
                        type="button"
                        onClick={() => setPreviewView('flat')}
                        className={`px-2.5 py-0.5 rounded-full cursor-pointer ${
                          previewView === 'flat' ? 'bg-white text-[#141312] font-medium shadow-xs' : 'text-[#6E6960]'
                        }`}
                      >
                        {pick(locale, { en: 'Flat Blueprint', es: 'Plano', zh: '打版平面图' })}
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewView('photo')}
                        className={`px-2.5 py-0.5 rounded-full cursor-pointer ${
                          previewView === 'photo' ? 'bg-white text-[#141312] font-medium shadow-xs' : 'text-[#6E6960]'
                        }`}
                      >
                        {pick(locale, { en: 'Editorial Look', es: 'Editorial', zh: '上身参考' })}
                      </button>
                    </div>
                  </div>

                  <div className="relative mx-auto w-full max-w-[240px] aspect-[3/4] rounded-[6px] overflow-hidden bg-[#FAF8F3] editorial-print-shadow flex items-center justify-center">
                    {previewView === 'flat' ? (
                      <div className="w-full h-full p-4">
                        <GarmentIllustration dna={parsed.design.dna} view="front" />
                      </div>
                    ) : (
                      <>
                        <img
                          src={visual.imageUrl}
                          alt={parsed.design.titleEn}
                          style={{ filter: visual.cssFilter }}
                          className="w-full h-full object-cover object-top"
                        />
                        {visual.tintOpacity > 0 && (
                          <div
                            className="absolute inset-0 pointer-events-none mix-blend-soft-light"
                            style={{ backgroundColor: visual.tintColor, opacity: visual.tintOpacity }}
                          />
                        )}
                      </>
                    )}
                  </div>

                  <div className="space-y-1.5 text-center">
                    <h3 className="font-editorial text-2xl font-medium text-[#141312] leading-tight">
                      {locale === 'zh' ? parsed.design.title : parsed.design.titleEn}
                    </h3>
                    <div className="flex items-center justify-center gap-1.5">
                      {parsed.design.dna.palette.map((sw) => (
                        <span
                          key={sw.hex}
                          className="w-3.5 h-3.5 rounded-full shadow-[inset_0_0_0_1px_rgba(20,19,18,0.14)]"
                          style={{ backgroundColor: sw.hex }}
                          title={`${sw.nameEn} ${sw.hex}`}
                        />
                      ))}
                      <span className="text-[11px] text-[#6E6960] ml-1">
                        {parsed.design.dna.fabrics[0]?.weightGsm ?? 220} gsm ·{' '}
                        {previewSheet.estimatedShellMeters}m bolt
                      </span>
                    </div>
                  </div>

                  {/* Auto-Graded Size M Spec Summary */}
                  <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                    {previewSheet.measurements.slice(0, 3).map((m) => (
                      <div key={m.code} className="rounded-xl bg-[#F6F4EF] p-2">
                        <p className="font-mono-tech text-[9px] text-[#858076] uppercase">
                          Size M · {m.code}
                        </p>
                        <p className="font-mono-tech text-xs font-medium text-[#141312] mt-0.5">
                          {m.valuesCm.M} cm
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onMaterializeDesign(parsed.design);
                    onClose();
                  }}
                  className="w-full py-3 rounded-full bg-[#141312] hover:bg-[#B83324] text-white text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Wand2 className="w-4 h-4" />
                  <span>
                    {pick(locale, {
                      en: 'Materialize in Atelier (Cut-Sheet + Pins + Fit)',
                      es: 'Abrir en el Atelier (Ficha + Ajuste)',
                      zh: '一键物化进工坊（平面图 + 工艺单 + 试穿）',
                    })}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center gap-2 py-12 text-[#858076]">
                <Code2 className="w-7 h-7 opacity-40" />
                <p className="text-xs">
                  {pick(locale, {
                    en: 'Paste any AI outfit description or Garment DNA JSON on the left to materialize it live.',
                    es: 'Pega un texto o JSON a la izquierda para previsualizar.',
                    zh: '在左侧粘贴任意 AI 服装描述或 JSON，即可实时生成打版图与参数。',
                  })}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};
