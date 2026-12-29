import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, Download, QrCode, X } from 'lucide-react';
import { pick } from '../data/i18n';
import { CALLING_CARD_THEMES } from '../engine/callingCardKit';
import { copyTextSafe } from '../engine/nativeShare';
import { buildQrSvgMarkup } from '../engine/qrMatrix';
import { CallingCardTheme, Locale } from '../types/fashion';

export interface StudioQrPassModalProps {
  open: boolean;
  studioName: string;
  handle: string;
  specialty: string;
  location: string;
  cardUrl: string;
  theme?: CallingCardTheme;
  locale: Locale;
  onDownloadCardPng?: () => void;
  onClose: () => void;
}

/**
 * Offline Zero-Dependency Studio QR Pass (`$0` API / `0` Network Leak):
 * Lets designers, tailors, and boutique owners display a high-contrast scannable
 * Calling Card QR Pass at pop-up booths, trunk shows, showrooms, or client fittings.
 */
export const StudioQrPassModal: React.FC<StudioQrPassModalProps> = ({
  open,
  studioName,
  handle,
  specialty,
  location,
  cardUrl,
  theme = 'ivory',
  locale,
  onDownloadCardPng,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const safeQrTarget = useMemo(() => {
    const trimmed = cardUrl.trim();
    const byteLen = new TextEncoder().encode(trimmed).length;
    if (byteLen > 0 && byteLen <= 445) return trimmed;
    try {
      const u = new URL(trimmed);
      return `${u.origin}/@${encodeURIComponent(handle.replace(/^@+/, ''))}`;
    } catch {
      return `https://fashiontalk.app/@${encodeURIComponent(handle.replace(/^@+/, ''))}`;
    }
  }, [cardUrl, handle]);

  const qrSvgDataUri = useMemo(() => {
    const svg = buildQrSvgMarkup(safeQrTarget, {
      darkColor: '#141316',
      lightColor: '#FFFFFF',
      marginModules: 4,
    });
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }, [safeQrTarget]);

  if (!open) return null;

  const spec = CALLING_CARD_THEMES[theme] ?? CALLING_CARD_THEMES.ivory;
  const cleanHandle = handle.replace(/^@+/, '');

  const handleCopy = async () => {
    const ok = await copyTextSafe(cardUrl);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[95] bg-[#141316]/56 backdrop-blur-[6px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Studio QR Pass"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-[28px] p-6 shadow-2xl space-y-4 animate-page-enter"
        style={{
          backgroundColor: spec.bg,
          color: spec.ink,
          border: `1px solid ${spec.border}`,
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <span
              className="font-mono-tech text-[10px] uppercase tracking-[0.16em] inline-flex items-center gap-1"
              style={{ color: spec.accent }}
            >
              <QrCode className="w-3 h-3" />
              <span>
                {pick(locale, {
                  en: 'STUDIO QR PASS · OFFLINE READY',
                  es: 'PASE QR DE ESTUDIO · SIN CONEXIÓN',
                  zh: '工作室现场扫码名片 · 离线可用',
                })}
              </span>
            </span>
            <h3 className="font-couture text-2xl font-medium leading-tight truncate">
              {studioName}
            </h3>
            <p className="text-xs truncate" style={{ color: spec.muted }}>
              @{cleanHandle} · {location}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR Pass"
            className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-opacity hover:opacity-80"
            style={{ backgroundColor: spec.surface, color: spec.ink }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* High-Contrast White Quiet-Zone QR Stage (100% Scannable on Light & Noir Cards) */}
        <div className="rounded-2xl bg-white p-4 shadow-inner ring-1 ring-black/10 flex flex-col items-center gap-2">
          <img
            src={qrSvgDataUri}
            alt={`QR Code for ${studioName} (@${cleanHandle})`}
            className="w-56 h-56 block select-none"
          />
          <span className="font-mono-tech text-[10.5px] text-[#5C5954] text-center truncate max-w-full px-2">
            {cleanHandle}.fashiontalk.app
          </span>
        </div>

        <p className="text-[11.5px] text-center leading-relaxed" style={{ color: spec.muted }}>
          {pick(locale, {
            en: `${specialty} — Buyers scan with any phone camera to view your card, check height fit, or message on WhatsApp.`,
            es: `${specialty} — Escanea con la cámara para abrir tu tarjeta, guía de altura y WhatsApp.`,
            zh: `${specialty} —— 客人用手机相机或微信扫一扫，直达你的数字名片、身高测码与 WhatsApp 咨询。`,
          })}
        </p>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="flex-1 px-4 py-2.5 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-opacity hover:opacity-90"
            style={{
              backgroundColor: spec.isDark ? '#FAF9F6' : '#141316',
              color: spec.isDark ? '#141316' : '#FFFFFF',
            }}
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>
              {copied
                ? pick(locale, { en: 'Link Copied!', es: '¡Copiado!', zh: '链接已复制！' })
                : pick(locale, { en: 'Copy Card Link', es: 'Copiar Enlace', zh: '复制名片链接' })}
            </span>
          </button>

          {onDownloadCardPng && (
            <button
              type="button"
              onClick={onDownloadCardPng}
              className="px-4 py-2.5 rounded-full text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-opacity hover:opacity-85"
              style={{ backgroundColor: spec.surface, color: spec.ink }}
            >
              <Download className="w-3.5 h-3.5" />
              <span>{pick(locale, { en: 'Save PNG', es: 'Guardar PNG', zh: '存名片图' })}</span>
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default StudioQrPassModal;
