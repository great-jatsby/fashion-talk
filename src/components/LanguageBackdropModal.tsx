import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Check, Globe, Moon, Palette, Ruler, Sun, X } from 'lucide-react';
import { pick } from '../data/i18n';
import { Locale, StudioBackdrop } from '../types/fashion';

interface LanguageBackdropModalProps {
  open: boolean;
  locale: Locale;
  backdrop: StudioBackdrop;
  unit: 'cm' | 'ft';
  onChangeLocale: (next: Locale) => void;
  onChangeBackdrop: (next: StudioBackdrop) => void;
  onChangeUnit: (next: 'cm' | 'ft') => void;
  onClose: () => void;
}

const LANGUAGES: Array<{
  id: Locale;
  title: string;
  subtitle: string;
  badge: string;
}> = [
  {
    id: 'en',
    title: 'English',
    subtitle: 'Global Default · Studio & Fit Specs',
    badge: 'EN',
  },
  {
    id: 'es',
    title: 'Español',
    subtitle: 'Edición Internacional · Diseño y Tallas',
    badge: 'ES',
  },
  {
    id: 'zh',
    title: '简体中文',
    subtitle: '设计点拆解 · 改款与工作室名片',
    badge: '中',
  },
];

const BACKDROPS: Array<{
  id: StudioBackdrop;
  swatch: string;
  ring: string;
  en: string;
  es: string;
  zh: string;
  descEn: string;
  descEs: string;
  descZh: string;
}> = [
  {
    id: 'stone',
    swatch: '#F2F1ED',
    ring: '#CFCBC2',
    en: 'Neutral Museum Stone',
    es: 'Piedra Neutra de Museo',
    zh: '博物馆中性灰（推荐）',
    descEn: 'Balanced Munsell tone — never glares or steals color from pale or dark fabrics.',
    descEs: 'Tono neutro sin reflejos: respeta tejidos blancos, avena y oscuros.',
    descZh: '零偏黄反光，既不刺眼也不抢夺浅色亚麻或深色面料的真实色彩。',
  },
  {
    id: 'darkroom',
    swatch: '#141416',
    ring: '#3A3A40',
    en: 'Curator Darkroom',
    es: 'Cámara Oscura',
    zh: '暗房观片黑',
    descEn: 'Low-glare charcoal lightbox so silhouettes and dye swatches glow.',
    descEs: 'Modo oscuro de bajo contraste para resaltar fotografías y tintes.',
    descZh: '低眩光暗房灯箱模式，夜间讨论设计与对比色卡时色彩更纯粹。',
  },
  {
    id: 'paper',
    swatch: '#FAF8F4',
    ring: '#E2DDD3',
    en: 'Warm Daylight Paper',
    es: 'Papel Luz de Día',
    zh: '柔和日光画册纸',
    descEn: 'Soft archival cotton paper for bright daytime lookbook browsing.',
    descEs: 'Papel editorial suave para lectura diurna.',
    descZh: '温和棉感画册纸底，适合白天长时浏览作品集。',
  },
];

/**
 * V1.2 Language & Studio Viewing Preferences Modal:
 * Replaces blind 1-button language cycling with an intentional, calm modal
 * combining Language (EN/ES/ZH), Museum Viewing Backdrop, and Height Unit.
 */
export const LanguageBackdropModal: React.FC<LanguageBackdropModalProps> = ({
  open,
  locale,
  backdrop,
  unit,
  onChangeLocale,
  onChangeBackdrop,
  onChangeUnit,
  onClose,
}) => {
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
      className="fixed inset-0 z-[82] bg-black/42 backdrop-blur-[6px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={pick(locale, {
          en: 'Language and Viewing Backdrop',
          es: 'Idioma y Fondo del Estudio',
          zh: '语言与观片底色设置',
        })}
        onClick={(e) => e.stopPropagation()}
        className="gallery-modal w-full sm:max-w-md max-h-[88dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-4 sm:p-6 pb-5 sm:pb-6 space-y-3.5 sm:space-y-5 animate-sheet-up sm:animate-modal-pop"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-[var(--signal-vermilion)]" />
            <h2 className="text-[15px] sm:text-base font-semibold tracking-[-0.015em]">
              {pick(locale, {
                en: 'Language & Viewing Room',
                es: 'Idioma y Sala de Visión',
                zh: '语言与观片空间偏好',
              })}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full ft-wash flex items-center justify-center ft-press cursor-pointer"
            aria-label="Close preferences"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 1. Language Selection */}
        <div className="space-y-2">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] ft-muted">
            {pick(locale, { en: 'Language', es: 'Idioma', zh: '界面语言 / Language' })}
          </p>
          <div className="grid grid-cols-1 gap-1.5 sm:gap-2">
            {LANGUAGES.map((lang) => {
              const active = locale === lang.id;
              return (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => onChangeLocale(lang.id)}
                  className={`w-full px-3.5 py-2 sm:px-4 sm:py-2.5 rounded-2xl flex items-center justify-between gap-3 text-left cursor-pointer ${
                    active ? 'ft-pill-active' : 'ft-pill'
                  }`}
                >
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full ft-wash text-[11px] sm:text-xs font-semibold flex items-center justify-center shrink-0">
                      {lang.badge}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[13px] sm:text-sm font-semibold leading-tight">{lang.title}</p>
                      <p className="text-[11px] ft-muted truncate mt-0.5">{lang.subtitle}</p>
                    </div>
                  </div>
                  {active && <Check className="w-4 h-4 text-[var(--signal-sage)] shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Adaptive Viewing Backdrop (Chromatic Protection for Garments!) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] ft-muted inline-flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5" />
              <span>
                {pick(locale, {
                  en: 'Studio Backdrop (Color Fidelity)',
                  es: 'Fondo del Estudio (Fidelidad de Color)',
                  zh: '观片底色（保护服装真实色彩）',
                })}
              </span>
            </p>
            {backdrop === 'darkroom' ? (
              <Moon className="w-3.5 h-3.5 ft-muted" />
            ) : (
              <Sun className="w-3.5 h-3.5 ft-muted" />
            )}
          </div>

          <div className="grid grid-cols-1 gap-1.5 sm:gap-2">
            {BACKDROPS.map((b) => {
              const active = backdrop === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => onChangeBackdrop(b.id)}
                  className={`w-full px-3.5 py-2 sm:px-4 sm:py-2.5 rounded-2xl flex items-start justify-between gap-3 text-left cursor-pointer ${
                    active ? 'ft-pill-active' : 'ft-pill'
                  }`}
                >
                  <div className="flex items-start gap-2.5 sm:gap-3 min-w-0">
                    <span
                      className="w-6 h-6 sm:w-7 sm:h-7 rounded-full shrink-0 mt-0.5"
                      style={{
                        backgroundColor: b.swatch,
                        boxShadow: `0 0 0 1.5px ${b.ring}`,
                      }}
                    />
                    <div className="min-w-0">
                      <p className="text-[12.5px] sm:text-[13px] font-semibold leading-snug">
                        {pick(locale, { en: b.en, es: b.es, zh: b.zh })}
                      </p>
                      <p className="text-[11px] ft-muted leading-snug line-clamp-1 sm:line-clamp-2 mt-0.5">
                        {pick(locale, { en: b.descEn, es: b.descEs, zh: b.descZh })}
                      </p>
                    </div>
                  </div>
                  {active && <Check className="w-4 h-4 text-[var(--signal-sage)] shrink-0 mt-1" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Quick Measurement Unit Toggle */}
        <div className="flex items-center justify-between pt-2 border-t border-[var(--whisper-line)]">
          <span className="text-xs ft-secondary inline-flex items-center gap-1.5">
            <Ruler className="w-3.5 h-3.5" />
            <span>
              {pick(locale, {
                en: 'Fit & Height Unit',
                es: 'Unidad de Medida',
                zh: '身高与尺码单位',
              })}
            </span>
          </span>

          <div className="inline-flex rounded-full p-0.5 ft-wash text-xs">
            <button
              type="button"
              onClick={() => onChangeUnit('cm')}
              className={`px-3 py-1 rounded-full cursor-pointer ${
                unit === 'cm' ? 'ft-pill-active' : 'ft-muted'
              }`}
            >
              cm
            </button>
            <button
              type="button"
              onClick={() => onChangeUnit('ft')}
              className={`px-3 py-1 rounded-full cursor-pointer ${
                unit === 'ft' ? 'ft-pill-active' : 'ft-muted'
              }`}
            >
              ft / in
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-full ft-btn-primary text-xs font-medium cursor-pointer"
        >
          {pick(locale, { en: 'Done', es: 'Listo', zh: '完成设置' })}
        </button>
      </div>
    </div>,
    document.body,
  );
};
