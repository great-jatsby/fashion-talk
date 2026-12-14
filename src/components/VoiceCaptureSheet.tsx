import React from 'react';
import { createPortal } from 'react-dom';
import { Mic, MicOff, Send, Sparkles, X } from 'lucide-react';
import { pick } from '../data/i18n';
import { QUICK_REFINE_PROMPTS, QUICK_VOICE_IDEAS } from '../data/seedGallery';
import { Locale } from '../types/fashion';

interface VoiceCaptureSheetProps {
  open: boolean;
  isListening: boolean;
  isSupported: boolean;
  audioLevels: number[];
  transcript: string;
  error: string | null;
  hasExistingDesign: boolean;
  locale: Locale;
  onChangeTranscript: (text: string) => void;
  onToggleListening: () => void;
  onSubmit: (text?: string) => void;
  onClose: () => void;
}

export const VoiceCaptureSheet: React.FC<VoiceCaptureSheetProps> = ({
  open,
  isListening,
  isSupported,
  audioLevels,
  transcript,
  error,
  hasExistingDesign,
  locale,
  onChangeTranscript,
  onToggleListening,
  onSubmit,
  onClose,
}) => {
  if (!open) return null;

  const suggestions = hasExistingDesign
    ? (QUICK_REFINE_PROMPTS[locale] ?? QUICK_REFINE_PROMPTS.en).slice(0, 4)
    : (QUICK_VOICE_IDEAS[locale] ?? QUICK_VOICE_IDEAS.en).slice(0, 3);

  return createPortal(
    <div
      className="fixed inset-0 z-[70] bg-[#111110]/45 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-5"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg max-h-[90dvh] overflow-y-auto bg-[#111110] text-[#F7F5F0] rounded-t-3xl sm:rounded-3xl border-t sm:border border-white/12 shadow-2xl p-6 pb-safe sm:p-7 space-y-5 animate-sheet-up sm:animate-modal-pop"
      >
        {/* Top Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full ${
                isListening ? 'bg-[#C83E2B] animate-pulse' : 'bg-[#6E6A62]'
              }`}
            />
            <span className="font-mono-tech text-[10.5px] uppercase tracking-[0.2em] text-[#CFC9BD]">
              {isListening
                ? pick(locale, {
                    en: 'VOICE CAPTURE · LISTENING LIVE',
                    es: 'CAPTURA DE VOZ · ESCUCHANDO',
                    zh: 'VOICE CAPTURE · 正在聆听你的时装灵感',
                  })
                : pick(locale, {
                    en: 'VOICE ATELIER · SPEAK YOUR SILHOUETTE',
                    es: 'ATELIER POR VOZ · HABLA TU SILUETA',
                    zh: 'VOICE ATELIER · 开口讲出你的设计',
                  })}
            </span>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full border border-white/15 hover:border-white flex items-center justify-center text-[#CFC9BD] hover:text-white transition-colors cursor-pointer"
            aria-label="Close voice sheet"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Center Acoustic Aura + Mic Instrument */}
        <div className="flex flex-col items-center py-3 space-y-4">
          <div className="relative flex items-center justify-center">
            {isListening && (
              <>
                <span className="absolute w-24 h-24 rounded-full border border-[#C83E2B]/60 animate-voice-ring" />
                <span className="absolute w-24 h-24 rounded-full border border-[#C83E2B]/35 animate-voice-ring-slow" />
              </>
            )}
            <button
              type="button"
              onClick={onToggleListening}
              className={`relative z-10 w-20 h-20 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                isListening
                  ? 'bg-[#C83E2B] text-white shadow-[0_0_40px_rgba(200,62,43,0.45)] scale-105'
                  : 'bg-[#F7F5F0] text-[#111110] hover:bg-[#C83E2B] hover:text-white'
              }`}
              aria-label={isListening ? 'Stop listening' : 'Start listening'}
            >
              {isListening ? <MicOff className="w-7 h-7" /> : <Mic className="w-7 h-7" />}
            </button>
          </div>

          <div className="flex items-center justify-center gap-1.5 h-8 w-44">
            {audioLevels.map((lvl, idx) => (
              <span
                key={idx}
                className={`w-1.5 rounded-full transition-all duration-100 ${
                  isListening ? 'bg-[#C83E2B]' : 'bg-white/20'
                }`}
                style={{
                  height: `${Math.round((isListening ? lvl : 0.24) * 30)}px`,
                }}
              />
            ))}
          </div>

          <p className="text-xs text-[#A5A096] text-center">
            {isListening
              ? pick(locale, {
                  en: 'Describe silhouette, mood, fabric, or edits naturally, then confirm below.',
                  es: 'Describe silueta, tono, tejido o cambios con naturalidad y confirma abajo.',
                  zh: '自然描述颜色、材质、领型或氛围，说完点下方确认按钮',
                })
              : pick(locale, {
                  en: 'Tap the mic to speak, or edit your vision below.',
                  es: 'Pulsa el micrófono para hablar o escribe tu idea abajo.',
                  zh: '点击麦克风开始说话，或直接在下方编辑口述稿',
                })}
          </p>
        </div>

        {(error || !isSupported) && (
          <p className="text-[11px] text-amber-200 bg-amber-950/60 border border-amber-700/50 rounded-xl px-3.5 py-2.5">
            {error ||
              pick(locale, {
                en: 'Native browser speech recognition is unavailable here — type below or tap a spark.',
                es: 'El dictado del navegador no está disponible aquí: escribe abajo o toca una sugerencia.',
                zh: '当前浏览器不支持原生语音识别，你可以直接输入文字或点下方灵感句。',
              })}
          </p>
        )}

        {/* Live Editable Transcript Card */}
        <div className="space-y-2.5">
          <textarea
            rows={3}
            value={transcript}
            onChange={(e) => onChangeTranscript(e.target.value)}
            placeholder={pick(locale, {
              en: 'Your spoken brief appears live here… e.g. "Rain-night ink-teal translucent trench with Mandarin collar"',
              es: 'Tu descripción hablada aparecerá aquí… ej. «Gabardina de seda verde tinta con cuello Mao»',
              zh: '你的原声语录会实时出现在这里… 例如：「雨夜东京感的墨青色半透明风衣，宋代立领加金属拉链」',
            })}
            className="w-full resize-none rounded-2xl bg-white/[0.06] border border-white/14 focus:border-[#C83E2B] px-4 py-3 text-sm text-[#F7F5F0] placeholder:text-white/40 focus:outline-none leading-relaxed"
          />

          <div className="space-y-1.5">
            <div className="flex items-center gap-1 text-[10px] font-mono-tech text-[#8E897E] uppercase">
              <Sparkles className="w-3 h-3 text-[#C83E2B]" />
              <span>
                {pick(locale, {
                  en: 'TAP A SPOKEN SPARK',
                  es: 'TOCA UNA IDEA',
                  zh: '一键填入灵感试说',
                })}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {suggestions.map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onSubmit(item)}
                  className="text-left text-[11px] px-3 py-1.5 rounded-full bg-white/[0.07] hover:bg-[#C83E2B] border border-white/12 text-[#E6E1D6] hover:text-white transition-colors cursor-pointer line-clamp-1 max-w-full"
                >
                  {hasExistingDesign ? `+ ${item}` : `“${item}”`}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-3 rounded-full border border-white/15 hover:border-white text-xs font-medium text-[#CFC9BD] transition-colors cursor-pointer"
          >
            {pick(locale, { en: 'Cancel', es: 'Cancelar', zh: '取消' })}
          </button>
          <button
            type="button"
            disabled={!transcript.trim()}
            onClick={() => onSubmit()}
            className="flex-1 py-3 rounded-full bg-[#C83E2B] hover:bg-[#A12F1F] disabled:opacity-40 text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>
              {hasExistingDesign
                ? pick(locale, {
                    en: 'Apply Voice Edit',
                    es: 'Aplicar Edición por Voz',
                    zh: '说完了，立即迭代设计',
                  })
                : pick(locale, {
                    en: 'Generate Couture Draft',
                    es: 'Generar Silueta',
                    zh: '说完了，生成高定草案',
                  })}
            </span>
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};
