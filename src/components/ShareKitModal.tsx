import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Code2, Columns2, Copy, Download, Link2, Share2, Wand2, X } from 'lucide-react';
import { pick } from '../data/i18n';
import { getLocalizedTitle } from '../data/lookLocalization';
import { copyTextSafe } from '../engine/nativeShare';
import { FashionDesign, Locale } from '../types/fashion';

interface ShareKitModalProps {
  open: boolean;
  look: FashionDesign;
  locale: Locale;
  onCopyPermalink: () => void;
  onOpenPosterExport: () => void;
  onExportBeforeAfter?: () => void;
  onOpenConnectAi: () => void;
  onClose: () => void;
}

/**
 * V9 Borderless Share & Studio Kit Modal.
 */
export const ShareKitModal: React.FC<ShareKitModalProps> = ({
  open,
  look,
  locale,
  onCopyPermalink,
  onOpenPosterExport,
  onExportBeforeAfter,
  onOpenConnectAi,
  onClose,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const title = getLocalizedTitle(look, locale);
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://fashiontalk.app';
  const slug = look.slug || look.id;
  const embedIframe = `<iframe src="${origin}/embed/look/${slug}" width="100%" height="560" style="border:0;border-radius:16px" loading="lazy" title="Fashion Talk Fit Stylist"></iframe>`;
  const aiBriefPrompt = [
    `Garment: ${title} (${look.issueCode}) by ${look.authorHandle}`,
    `Voice Brief: "${look.voiceQuote}"`,
    `Silhouette & Cut: ${look.dna.silhouette} ${look.dna.category}, ${look.dna.length} length, ${look.dna.collar} collar, ${look.dna.sleeves} sleeves`,
    `Primary Fabric: ${look.dna.fabrics[0]?.nameEn || look.dna.primaryTexture} (${look.dna.fabrics[0]?.weightGsm || 240} gsm)`,
    `Editorial Render Prompt: ${look.dna.imagePrompt}`,
    `Explore live fit or remix on Fashion Talk: ${origin}/look/${slug}`,
  ].join('\n');

  const copyItem = async (id: string, text: string) => {
    if (await copyTextSafe(text)) {
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[76] bg-[#141312]/35 backdrop-blur-[6px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Share and Studio Kit"
        onClick={(e) => e.stopPropagation()}
        className="gallery-modal w-full max-w-lg animate-modal-pop overflow-hidden"
      >
        <div className="px-6 pt-6 pb-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-[#B54332]" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6B6860]">
              {pick(locale, {
                en: 'Share & Studio Kit',
                es: 'Compartir y Kit',
                zh: '分享与工作室工具包',
              })}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-[#111111]/[0.05] hover:bg-[#111111]/[0.1] flex items-center justify-center cursor-pointer"
            aria-label="Close share kit"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 pb-7 space-y-3">
          <p className="text-xl font-semibold tracking-[-0.02em] text-[#111111] pb-1">
            {title}{' '}
            <span className="text-xs text-[#8A867E] font-normal">
              · {look.issueCode}
            </span>
          </p>

          {onExportBeforeAfter && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onExportBeforeAfter();
              }}
              className="w-full p-4 rounded-2xl bg-[#111111] hover:bg-[#B54332] text-white flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
            >
              <div className="flex items-start gap-3">
                <Columns2 className="w-4 h-4 text-[#F3B0A4] mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs font-semibold">
                    {pick(locale, {
                      en: 'Export Before → After Iteration Card (PNG)',
                      es: 'Exportar Tarjeta Antes → Después (PNG)',
                      zh: '导出原版 → 我的改款对比图（PNG）',
                    })}
                  </p>
                  <p className="text-[11px] text-white/75 mt-0.5">
                    {pick(locale, {
                      en: 'Side-by-side v1 vs your version with color shift & design edits.',
                      es: 'Comparativa lado a lado con cambio de color y detalles.',
                      zh: '左右双栏展示原版与改款变化，自带色卡与改动清单，适合直接发社媒。',
                    })}
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-medium text-white/80 shrink-0">PNG →</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onCopyPermalink();
              setCopiedId('link');
              window.setTimeout(() => setCopiedId(null), 1800);
            }}
            className="w-full p-4 rounded-2xl bg-white hover:bg-[#EDEAE2]/60 shadow-[0_6px_22px_-14px_rgba(20,19,18,0.08)] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-start gap-3">
              <Link2 className="w-4 h-4 text-[#141312] mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-[#141312]">
                  {pick(locale, {
                    en: 'Copy Shareable Look Link',
                    es: 'Copiar Enlace del Look',
                    zh: '复制作品直达链接',
                  })}
                </p>
                <p className="text-[11px] text-[#5C5850] mt-0.5">
                  {pick(locale, {
                    en: 'Rich editorial preview card on X, TikTok, Instagram, or iMessage.',
                    es: 'Tarjeta visual en X, TikTok, Instagram o WhatsApp.',
                    zh: '在 X / TikTok / Instagram / 微信中打开自带画报预览卡片。',
                  })}
                </p>
              </div>
            </div>
            <span className="font-mono-tech text-[10.5px] text-[#2E5A44] shrink-0">
              {copiedId === 'link' ? '✓ COPIED' : 'COPY'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenPosterExport();
            }}
            className="w-full p-4 rounded-2xl bg-white hover:bg-[#EDEAE2]/60 shadow-[0_6px_22px_-14px_rgba(20,19,18,0.08)] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-start gap-3">
              <Download className="w-4 h-4 text-[#141312] mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-[#141312]">
                  {pick(locale, {
                    en: 'Export Editorial Lookbook Card (PNG)',
                    es: 'Exportar Tarjeta Editorial (PNG)',
                    zh: '导出高清画报卡片（PNG）',
                  })}
                </p>
                <p className="text-[11px] text-[#5C5850] mt-0.5">
                  {pick(locale, {
                    en: 'High-resolution 3:4, 9:16 Story, or 16:9 poster ready to publish.',
                    es: 'Póster 3:4, Story 9:16 o 16:9 listo para publicar.',
                    zh: '一键导出 3:4、9:16 竖屏或 16:9 海报发 TikTok / Instagram / X。',
                  })}
                </p>
              </div>
            </div>
            <span className="font-mono-tech text-[10.5px] text-[#858076] shrink-0">OPEN →</span>
          </button>

          <button
            type="button"
            onClick={() => void copyItem('aiBrief', aiBriefPrompt)}
            className="w-full p-4 rounded-2xl bg-white hover:bg-[#EDEAE2]/60 shadow-[0_6px_22px_-14px_rgba(20,19,18,0.08)] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-start gap-3">
              <Wand2 className="w-4 h-4 text-[#B83324] mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-[#141312]">
                  {pick(locale, {
                    en: 'Copy Full Garment Brief for Your AI',
                    es: 'Copiar Ficha Completa para tu IA',
                    zh: '复制完整款式描述给我的 AI',
                  })}
                </p>
                <p className="text-[11px] text-[#5C5850] mt-0.5">
                  {pick(locale, {
                    en: 'Paste into Claude, ChatGPT, or Midjourney to style, alter, or re-shoot.',
                    es: 'Pégalo en Claude, ChatGPT o Midjourney para rediseñar.',
                    zh: '直接粘贴给 Claude / ChatGPT / Midjourney 做延展搭配或二创生图。',
                  })}
                </p>
              </div>
            </div>
            <span className="font-mono-tech text-[10.5px] text-[#2E5A44] shrink-0">
              {copiedId === 'aiBrief' ? '✓ COPIED' : 'COPY'}
            </span>
          </button>

          <div className="p-4 rounded-2xl bg-[#141312] text-[#FAF9F6] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] uppercase tracking-wider text-[#B5AFA4]">
                <Code2 className="w-3.5 h-3.5 text-[#F4A092]" />
                <span>
                  {pick(locale, {
                    en: 'FREE SHOPIFY / STORE FIT WIDGET',
                    es: 'WIDGET GRATIS PARA TU TIENDA',
                    zh: '免费独立站试穿嵌入代码',
                  })}
                </span>
              </span>
              <button
                type="button"
                onClick={() => void copyItem('embed', embedIframe)}
                className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-[11px] text-white inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedId === 'embed' ? (
                  <Check className="w-3 h-3 text-emerald-400" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
                <span>{copiedId === 'embed' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <pre className="font-mono-tech text-[10.5px] text-[#E5E0D7] whitespace-pre overflow-x-auto pb-1">
              {embedIframe}
            </pre>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenConnectAi();
              }}
              className="text-[11px] text-[#F4A092] hover:text-white cursor-pointer"
            >
              {pick(locale, {
                en: 'Or connect your own AI assistant directly →',
                es: 'O conecta tu propia IA directamente →',
                zh: '或一键连接你的个人 AI 助手 →',
              })}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};
