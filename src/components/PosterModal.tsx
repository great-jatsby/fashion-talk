import React, { useEffect, useState } from 'react';
import {
  Check,
  Download,
  FileText,
  Loader2,
  MessageSquareQuote,
  Share2,
  X,
} from 'lucide-react';
import { CREATOR_CONFIG } from '../config/creator';
import { t } from '../data/i18n';
import { renderEditorialPoster } from '../engine/posterRenderer';
import { copyTextSafe, triggerPngDownload } from '../engine/nativeShare';
import { buildSocialCaption, buildTechPackMarkdown } from '../engine/shareCodec';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { FashionDesign, Locale, PosterFormat, PosterTheme } from '../types/fashion';

interface PosterModalProps {
  design: FashionDesign | null;
  defaultHandle: string;
  locale: Locale;
  onClose: () => void;
  onCopyShareLink: (design: FashionDesign) => void;
}

const FORMATS: Array<{ id: PosterFormat; labelZh: string; labelEn: string; spec: string }> = [
  { id: 'xhs-3x4', labelZh: '杂志画报 3:4', labelEn: 'Editorial 3:4', spec: '1080×1440' },
  { id: 'story-9x16', labelZh: '竖屏快拍 9:16', labelEn: 'Story 9:16', spec: '1080×1920' },
  { id: 'cover-16x9', labelZh: 'B站 / X 横版 16:9', labelEn: 'Cover 16:9', spec: '1600×900' },
];

const THEMES: Array<{ id: PosterTheme; labelZh: string; labelEn: string; dot: string }> = [
  { id: 'vogue-ivory', labelZh: 'VOGUE 留白刊', labelEn: 'Vogue Ivory', dot: '#F6F3EC' },
  { id: 'dazed-noir', labelZh: 'DAZED 暗夜先锋', labelEn: 'Dazed Noir', dot: '#141413' },
  { id: 'atelier-archive', labelZh: 'ATELIER 档案纸', labelEn: 'Atelier Archive', dot: '#DFD6C3' },
];

export const PosterModal: React.FC<PosterModalProps> = ({
  design,
  defaultHandle,
  locale,
  onClose,
  onCopyShareLink,
}) => {
  const copy = t(locale);
  const [format, setFormat] = useState<PosterFormat>('xhs-3x4');
  const [theme, setTheme] = useState<PosterTheme>('vogue-ivory');
  const [handle, setHandle] = useState(design?.authorHandle || defaultHandle || '@atelier_guest');
  const [issueStamp, setIssueStamp] = useState(CREATOR_CONFIG.currentIssue);
  const [showWatermark, setShowWatermark] = useState(true);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [rendering, setRendering] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'md' | 'caption' | null>(null);

  useEffect(() => {
    if (!design) return;
    setHandle(design.authorHandle || defaultHandle || '@atelier_guest');
    setTheme(design.backdropMood === 'midnight' ? 'dazed-noir' : 'vogue-ivory');
  }, [design, defaultHandle]);

  useEffect(() => {
    if (!design) return;
    let active = true;
    setRendering(true);
    renderEditorialPoster(design, {
      format,
      theme,
      designerHandle: handle.trim() || '@atelier_guest',
      issueStamp: issueStamp.trim() || CREATOR_CONFIG.currentIssue,
      showWatermark,
      locale,
    })
      .then((url) => {
        if (active) setPreviewUrl(url);
      })
      .catch(() => {
        // ignore
      })
      .finally(() => {
        if (active) setRendering(false);
      });

    return () => {
      active = false;
    };
  }, [design, format, theme, handle, issueStamp, showWatermark, locale]);

  useEscapeKey(Boolean(design), onClose);

  if (!design) return null;

  const handleDownload = () => {
    if (!previewUrl) return;
    triggerPngDownload(
      previewUrl,
      `fashion-talk-${design.issueCode.toLowerCase()}-${theme}-${format}.png`,
    );
  };

  const handleCopyText = async (key: 'md' | 'caption', text: string) => {
    if (await copyTextSafe(text)) {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-[#111110]/40 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="gallery-modal w-full max-w-5xl max-h-[92vh] overflow-y-auto animate-modal-pop"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-md px-6 py-4 border-b border-[#EFECE5] flex items-center justify-between gap-3">
          <div>
            <p className="font-mono-tech text-[10.5px] uppercase tracking-[0.18em] text-[#C83E2B]">
              {copy.posterTitle}
            </p>
            <p className="text-xs text-[#6E6A62] mt-0.5">{copy.posterSub}</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full border border-[#E6E1D6] hover:border-[#111110] flex items-center justify-center bg-[#F7F5F0] text-[#111110] cursor-pointer shrink-0 transition-colors"
            aria-label="Close poster studio"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-5 sm:p-6 items-start">
          {/* Live Poster Preview */}
          <div className="lg:col-span-7 bg-[#E7E1D5] border border-[#DED8CC] p-4 flex items-center justify-center min-h-[340px] relative">
            {rendering && (
              <div className="absolute inset-0 bg-[#F6F3EC]/60 flex items-center justify-center z-10">
                <Loader2 className="w-6 h-6 animate-spin text-[#C83E2B]" />
              </div>
            )}
            {previewUrl && (
              <img
                src={previewUrl}
                alt="Editorial poster preview"
                className="max-h-[64vh] w-auto shadow-xl border border-[#141413]/20 transition-all duration-300"
              />
            )}
          </div>

          {/* Controls */}
          <div className="lg:col-span-5 space-y-4">
            {/* Editorial Magazine Theme Selector */}
            <div className="space-y-2">
              <label className="block font-mono-tech text-[10.5px] uppercase tracking-wider text-[#5C5952]">
                {locale === 'zh' ? '杂志版式风格' : 'Magazine Template'}
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {THEMES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTheme(item.id)}
                    className={`p-2 border text-left transition-all cursor-pointer ${
                      theme === item.id
                        ? 'bg-[#141413] text-[#F6F3EC] border-[#141413]'
                        : 'bg-[#FCFBF8] text-[#141413] border-[#DED8CC] hover:border-[#141413]'
                    }`}
                  >
                    <span
                      className="block w-4 h-4 border border-[#8E897E]/60 mb-1.5"
                      style={{ backgroundColor: item.dot }}
                    />
                    <span className="text-[11px] font-medium block leading-tight">
                      {locale === 'zh' ? item.labelZh : item.labelEn}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Aspect Ratio Selector */}
            <div className="space-y-2">
              <label className="block font-mono-tech text-[10.5px] uppercase tracking-wider text-[#5C5952]">
                {locale === 'zh' ? '选择宣发尺寸' : 'Editorial Format'}
              </label>
              <div className="grid grid-cols-1 gap-1.5">
                {FORMATS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFormat(f.id)}
                    className={`px-3.5 py-2 border text-left flex items-center justify-between transition-colors cursor-pointer ${
                      format === f.id
                        ? 'bg-[#141413] text-[#F6F3EC] border-[#141413]'
                        : 'bg-[#FCFBF8] text-[#141413] border-[#DED8CC] hover:border-[#141413]'
                    }`}
                  >
                    <span className="text-xs font-medium">
                      {locale === 'zh' ? f.labelZh : f.labelEn}
                    </span>
                    <span className="font-mono-tech text-[10.5px] opacity-75">{f.spec}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Designer Credit + Issue Stamp */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-mono-tech text-[10px] uppercase tracking-wider text-[#5C5952] mb-1">
                  {copy.designerHandleLabel}
                </label>
                <input
                  type="text"
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  className="w-full px-2.5 py-2 bg-[#FCFBF8] text-[#141413] placeholder:text-[#8E897E] border border-[#DED8CC] focus:border-[#141413] text-xs focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-mono-tech text-[10px] uppercase tracking-wider text-[#5C5952] mb-1">
                  {copy.issueLabelText}
                </label>
                <input
                  type="text"
                  value={issueStamp}
                  onChange={(e) => setIssueStamp(e.target.value)}
                  className="w-full px-2.5 py-2 bg-[#FCFBF8] text-[#141413] placeholder:text-[#8E897E] border border-[#DED8CC] focus:border-[#141413] text-[11px] font-mono-tech focus:outline-none"
                />
              </div>
            </div>

            {/* Public-good Attribution Toggle */}
            <label className="flex items-start gap-2.5 text-xs text-[#4A4740] cursor-pointer">
              <input
                type="checkbox"
                checked={showWatermark}
                onChange={(e) => setShowWatermark(e.target.checked)}
                className="mt-0.5 accent-[#C83E2B]"
              />
              <span>{copy.showWatermarkLabel}</span>
            </label>

            {/* Primary Download & Social Copy Buttons */}
            <div className="space-y-2 pt-2 border-t border-[#DED8CC]">
              <button
                onClick={handleDownload}
                disabled={!previewUrl}
                className="w-full py-3 bg-[#C83E2B] hover:bg-[#9E2E1F] text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{copy.downloadPng}</span>
              </button>

              <button
                onClick={() => handleCopyText('caption', buildSocialCaption(design, locale))}
                className="w-full py-2.5 px-3 bg-[#141413] hover:bg-[#2B2B29] text-[#F6F3EC] text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                {copiedKey === 'caption' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <MessageSquareQuote className="w-3.5 h-3.5" />
                )}
                <span>
                  {copiedKey === 'caption'
                    ? locale === 'zh'
                      ? '已复制 TikTok / IG / X 宣发文案 ✓'
                      : 'Social caption copied ✓'
                    : locale === 'zh'
                      ? '一键复制 TikTok / IG / X 宣发文案'
                      : 'Copy TikTok / IG / X Caption'}
                </span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => onCopyShareLink(design)}
                  className="py-2 px-3 bg-[#FCFBF8] hover:border-[#141413] border border-[#DED8CC] text-[#141413] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>{locale === 'zh' ? '复制分享链' : 'Share Link'}</span>
                </button>
                <button
                  onClick={() => handleCopyText('md', buildTechPackMarkdown(design))}
                  className="py-2 px-3 bg-[#FCFBF8] hover:border-[#141413] border border-[#DED8CC] text-[#141413] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedKey === 'md' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                  ) : (
                    <FileText className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedKey === 'md' ? copy.copied : locale === 'zh' ? '复制工艺单' : 'Tech Pack'}</span>
                </button>
              </div>
            </div>

            <p className="text-[11px] text-[#77736A] leading-relaxed">
              {locale === 'zh'
                ? '移动端提示：点击下载后如未自动保存，可直接长按上方预览图「保存到相册」分享至 TikTok / Instagram / X。'
                : 'Mobile tip: Tap Download, or long-press the preview image above to save to your camera roll.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
