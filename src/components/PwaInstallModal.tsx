import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { pick } from '../data/i18n';
import { Locale } from '../types/fashion';
import { BrandMark } from './BrandMark';

interface PwaInstallModalProps {
  open: boolean;
  isIosSafari: boolean;
  locale: Locale;
  onClose: () => void;
}

export const PwaInstallModal: React.FC<PwaInstallModalProps> = ({
  open,
  isIosSafari,
  locale,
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
      className="fixed inset-0 z-[80] bg-[#141312]/35 backdrop-blur-[6px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Install Fashion Talk App"
        onClick={(e) => e.stopPropagation()}
        className="gallery-modal w-full max-w-md animate-modal-pop overflow-hidden"
      >
        <div className="px-6 pt-6 pb-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BrandMark variant="badge" className="w-7 h-7" />
            <span className="font-mono-tech text-[10.5px] uppercase tracking-[0.18em] text-[#5C5850]">
              {pick(locale, {
                en: 'INSTALL WEB APP (PWA)',
                es: 'INSTALAR APP WEB (PWA)',
                zh: '安装到桌面 (PWA)',
              })}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-[#141312]/[0.05] hover:bg-[#141312]/[0.1] flex items-center justify-center cursor-pointer"
            aria-label="Close install guide"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 pb-7 space-y-5">
          <div className="space-y-2">
            <h3 className="font-editorial text-2xl sm:text-3xl font-medium text-[#141312]">
              {pick(locale, {
                en: 'Keep Fashion Talk on your Home Screen.',
                es: 'Añade Fashion Talk a tu pantalla de inicio.',
                zh: '把 Fashion Talk 安装到主屏幕，像原生 App 一样随时打开。',
              })}
            </h3>
            <p className="text-xs text-[#5C5850] leading-relaxed">
              {pick(locale, {
                en: 'Runs full-screen with offline Atelier Fit Physics and instant any-store length checks while shopping — no app store required.',
                es: 'Funciona a pantalla completa con física de ajuste offline sin descargar nada de la tienda.',
                zh: '无需应用商店下载，全屏沉浸运行，逛街时可离线使用任意店铺衣长测算与画册浏览。',
              })}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-white shadow-[0_6px_22px_-16px_rgba(20,19,18,0.08)] space-y-3 text-xs text-[#141312]">
            {isIosSafari ? (
              <>
                <div className="flex items-start gap-2.5">
                  <Share className="w-4 h-4 text-[#B83324] shrink-0 mt-0.5" />
                  <p>
                    {pick(locale, {
                      en: '1. Tap the Share button at the bottom of Safari.',
                      es: '1. Toca el botón Compartir en la parte inferior de Safari.',
                      zh: '1. 点击 Safari 底部的「分享」按钮。',
                    })}
                  </p>
                </div>
                <div className="flex items-start gap-2.5">
                  <Smartphone className="w-4 h-4 text-[#B83324] shrink-0 mt-0.5" />
                  <p>
                    {pick(locale, {
                      en: '2. Scroll down and tap “Add to Home Screen”, then tap Add.',
                      es: '2. Desliza y toca «Añadir a pantalla de inicio», luego Añadir.',
                      zh: '2. 向下滚动点击「添加到主屏幕」，再点右上角「添加」。',
                    })}
                  </p>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-start gap-2.5">
                  <Download className="w-4 h-4 text-[#B83324] shrink-0 mt-0.5" />
                  <p>
                    {pick(locale, {
                      en: 'In Chrome / Edge / Arc: click the Install icon in the right side of the address bar, or open Browser Menu → “Install Fashion Talk”.',
                      es: 'En Chrome / Edge: haz clic en el icono Instalar en la barra de direcciones o Menú → «Instalar Fashion Talk».',
                      zh: '在 Chrome / Edge / Arc：点击地址栏右侧的「安装」图标，或在浏览器菜单选择「安装 Fashion Talk」。',
                    })}
                  </p>
                </div>
                <div className="flex items-start gap-2.5">
                  <Smartphone className="w-4 h-4 text-[#B83324] shrink-0 mt-0.5" />
                  <p>
                    {pick(locale, {
                      en: 'On iPhone / iPad Safari: tap Share → “Add to Home Screen”.',
                      es: 'En iPhone / iPad Safari: toca Compartir → «Añadir a pantalla de inicio».',
                      zh: '在 iPhone / iPad Safari：点击底部分享图标 →「添加到主屏幕」。',
                    })}
                  </p>
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full py-3 rounded-full bg-[#141312] hover:bg-[#B83324] text-white text-xs font-medium transition-colors cursor-pointer"
          >
            {pick(locale, { en: 'Got It', es: 'Entendido', zh: '知道了' })}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};
