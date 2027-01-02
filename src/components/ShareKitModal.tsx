import React, { lazy, Suspense, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Code2,
  Columns2,
  Copy,
  Download,
  Link2,
  MessageCircle,
  QrCode,
  Ruler,
  Share2,
  ShoppingBag,
  Wand2,
  X,
} from 'lucide-react';
import { pick } from '../data/i18n';
import { getLocalizedTitle } from '../data/lookLocalization';
import { buildGarmentCareAndListingKit } from '../engine/garmentListingKit';
import { copyTextSafe } from '../engine/nativeShare';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { FashionDesign, Locale } from '../types/fashion';

const StudioQrPassModal = lazy(() => import('./StudioQrPassModal'));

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
 * V13 Borderless Share, Shop Listing, Care Label & Garment QR Hangtag Kit Modal.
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
  const [showGarmentQr, setShowGarmentQr] = useState(false);

  useEscapeKey(open, onClose);

  const origin =
    typeof window !== 'undefined' && window.location.origin.startsWith('http')
      ? window.location.origin
      : 'https://fashiontalk.app';

  const listingKit = useMemo(
    () => buildGarmentCareAndListingKit(look, { siteOrigin: origin, locale }),
    [look, origin, locale],
  );

  if (!open) return null;

  const title = getLocalizedTitle(look, locale);
  const slug = look.slug || look.id;
  const cleanHandle = (look.authorHandle || 'atelier').replace(/^@+/, '');
  const embedIframe = `<iframe src="${origin}/embed/look/${slug}" width="100%" height="560" style="border:0;border-radius:16px" loading="lazy" title="Fashion Talk Fit Stylist"></iframe>`;
  const aiBriefPrompt = [
    `Garment: ${title} (${look.issueCode}) by ${look.authorHandle}`,
    `Voice Brief: "${look.voiceQuote}"`,
    `Silhouette & Cut: ${look.dna.silhouette} ${look.dna.category}, ${look.dna.length} length, ${look.dna.collar} collar, ${look.dna.sleeves} sleeves`,
    `Composition & Care: ${listingKit.care.compositionLine} · ${listingKit.care.careBadges}`,
    `Graded XS–XL Sizes: ${listingKit.sizeSummaryLine}`,
    `Editorial Render Prompt: ${look.dna.imagePrompt}`,
    `Buyer XS–XL Height-Fit Check: ${listingKit.buyerFitCheckUrl}`,
    `Explore live fit or remix on Fashion Talk: ${origin}/look/${slug}`,
  ].join('\n');

  const copyItem = async (id: string, text: string) => {
    if (await copyTextSafe(text)) {
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    }
  };

  const modalNode = (
    <>
      <div
        className="fixed inset-0 z-[76] bg-[#141312]/35 backdrop-blur-[6px] flex items-center justify-center p-4"
        onClick={onClose}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Share and Studio Kit"
          onClick={(e) => e.stopPropagation()}
          className="gallery-modal w-full max-w-lg max-h-[90vh] overflow-y-auto animate-modal-pop"
        >
          <div className="px-6 pt-6 pb-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Share2 className="w-4 h-4 text-[#B54332]" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6B6860]">
                {pick(locale, {
                  en: 'Share & Shop Listing Kit',
                  es: 'Compartir y Kit de Venta',
                  zh: '分享、上架文案与洗标工具包',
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

          <div className="px-6 pb-7 space-y-2.5">
            <div className="pb-1 space-y-1">
              <p className="text-xl font-semibold tracking-[-0.02em] text-[#111111]">
                {title}{' '}
                <span className="text-xs text-[#8A867E] font-normal">
                  · {look.issueCode}
                </span>
              </p>
              <p className="font-mono-tech text-[10.5px] text-[#5C5850]">
                {listingKit.care.compositionLine} · {listingKit.care.careBadges}
              </p>
            </div>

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

            {/* 1-Tap Marketplace & Social Listing Copy + WhatsApp Broadcast */}
            <div className="rounded-2xl bg-white shadow-[0_6px_22px_-14px_rgba(20,19,18,0.08)] p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <ShoppingBag className="w-4 h-4 text-[#B54332] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-[#141312]">
                      {pick(locale, {
                        en: 'Ready-to-Post Shop Listing & Care Label',
                        es: 'Ficha de Venta y Etiqueta de Lavado',
                        zh: '商品上架文案 + 成分洗护标签',
                      })}
                    </p>
                    <p className="text-[11px] text-[#5C5850] mt-0.5">
                      {pick(locale, {
                        en: 'Includes 100% fiber composition, care rules, XS–XL cm specs & buyer fit link.',
                        es: 'Incluye composición 100%, lavado, medidas XS–XL y enlace de talla.',
                        zh: '含 100% 面料克重、专业洗标、XS–XL 尺寸与防退货测码链，可直接发群聊/社媒。',
                      })}
                    </p>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 pl-7">
                <button
                  type="button"
                  onClick={() => void copyItem('shopListing', listingKit.marketplaceListingCopy)}
                  className="px-3.5 py-1.5 rounded-full bg-[#141312] text-white text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedId === 'shopListing' ? (
                    <Check className="w-3 h-3" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>
                    {copiedId === 'shopListing'
                      ? pick(locale, { en: 'Listing Copied ✓', es: 'Copiado ✓', zh: '上架文案已复制 ✓' })
                      : pick(locale, { en: 'Copy Listing', es: 'Copiar Ficha', zh: '复制上架文案' })}
                  </span>
                </button>
                <a
                  href={listingKit.whatsappListingUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3.5 py-1.5 rounded-full bg-[#1E7E48] text-white text-[11px] font-semibold inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity"
                >
                  <MessageCircle className="w-3 h-3" />
                  <span>
                    {pick(locale, {
                      en: 'Send to WhatsApp',
                      es: 'Enviar a WhatsApp',
                      zh: '一键发 WhatsApp',
                    })}
                  </span>
                </a>
              </div>
            </div>

            {/* Compact 2-Up Row: XS-XL Buyer Height-Fit Link + Scannable Garment QR Hangtag */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void copyItem('fitMatrix', listingKit.buyerFitCheckUrl)}
                className="p-3.5 rounded-2xl bg-white hover:bg-[#EDEAE2]/60 shadow-[0_6px_22px_-14px_rgba(20,19,18,0.08)] flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <Ruler className="w-4 h-4 text-[#2E5A44] mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#141312] truncate">
                      {pick(locale, {
                        en: 'XS–XL Buyer Fit Link',
                        es: 'Enlace Talla XS–XL',
                        zh: 'XS–XL 买家测码链',
                      })}
                    </p>
                    <p className="text-[10.5px] text-[#5C5850] truncate">
                      {pick(locale, {
                        en: 'Auto-picks best size by height',
                        es: 'Recomienda talla por altura',
                        zh: '客人填身高自动推荐尺码',
                      })}
                    </p>
                  </div>
                </div>
                <span className="font-mono-tech text-[10px] text-[#2E5A44] shrink-0">
                  {copiedId === 'fitMatrix' ? '✓' : 'COPY'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowGarmentQr(true)}
                className="p-3.5 rounded-2xl bg-white hover:bg-[#EDEAE2]/60 shadow-[0_6px_22px_-14px_rgba(20,19,18,0.08)] flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <QrCode className="w-4 h-4 text-[#B54332] mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#141312] truncate">
                      {pick(locale, {
                        en: 'Garment QR Hangtag',
                        es: 'Etiqueta QR Prenda',
                        zh: '单品扫码吊牌 QR',
                      })}
                    </p>
                    <p className="text-[10.5px] text-[#5C5850] truncate">
                      {pick(locale, {
                        en: 'For pop-ups & showroom racks',
                        es: 'Para showroom y mercados',
                        zh: '适合市集摆摊与样衣间',
                      })}
                    </p>
                  </div>
                </div>
                <span className="font-mono-tech text-[10px] text-[#858076] shrink-0">QR →</span>
              </button>
            </div>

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
                      en: 'Paste into Claude, ChatGPT, or Midjourney to style, alter, or market.',
                      es: 'Pégalo en Claude, ChatGPT o Midjourney para rediseñar o promocionar.',
                      zh: '直接粘贴给 Claude / ChatGPT / Midjourney 做延展搭配、宣发或二创生图。',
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
      </div>

      {showGarmentQr && (
        <Suspense fallback={null}>
          <StudioQrPassModal
            open={showGarmentQr}
            studioName={title}
            handle={cleanHandle}
            specialty={listingKit.care.compositionLine}
            location={look.issueCode}
            cardUrl={listingKit.lookUrl}
            theme="ivory"
            locale={locale}
            onDownloadCardPng={() => {
              setShowGarmentQr(false);
              onClose();
              onOpenPosterExport();
            }}
            onClose={() => setShowGarmentQr(false)}
          />
        </Suspense>
      )}
    </>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
};
