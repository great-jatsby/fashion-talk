import React, { useEffect, useState } from 'react';
import {
  Check,
  CloudUpload,
  Copy,
  Image as ImageIcon,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import { ENV_CONFIG } from '../config/creator';
import { isConvexEnabled } from '../engine/convexBridge';
import { copyTextSafe } from '../engine/nativeShare';
import { resolveArtDirectionVisual } from '../engine/visualDirector';
import { BackdropMood, FashionDesign, Locale } from '../types/fashion';

interface PublishModalProps {
  design: FashionDesign | null;
  defaultHandle: string;
  locale: Locale;
  onClose: () => void;
  onConfirmPublish: (opts: {
    authorHandle: string;
    moodNote: string;
    backdropMood: BackdropMood;
  }) => Promise<{ shareUrl: string; issueCode: string } | null>;
  onOpenPoster: (design: FashionDesign) => void;
}

export const PublishModal: React.FC<PublishModalProps> = ({
  design,
  defaultHandle,
  locale,
  onClose,
  onConfirmPublish,
  onOpenPoster,
}) => {
  const [handle, setHandle] = useState(defaultHandle || '@atelier_guest');
  const [moodNote, setMoodNote] = useState('');
  const [mood, setMood] = useState<BackdropMood>('paper');
  const [submitting, setSubmitting] = useState(false);
  const [publishedResult, setPublishedResult] = useState<{
    shareUrl: string;
    issueCode: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!design) return;
    setHandle(design.authorHandle || defaultHandle || '@atelier_guest');
    setMoodNote(design.moodNote || '');
    setMood(design.backdropMood || 'paper');
    setPublishedResult(null);
    setCopied(false);
  }, [design, defaultHandle]);

  if (!design) return null;

  const cloudReady = isConvexEnabled();
  const visual = resolveArtDirectionVisual(design);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await onConfirmPublish({
        authorHandle: handle.trim() || '@atelier_guest',
        moodNote: moodNote.trim(),
        backdropMood: mood,
      });
      if (res) {
        setPublishedResult(res);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyUrl = async () => {
    if (!publishedResult) return;
    if (await copyTextSafe(publishedResult.shareUrl)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-[#111110]/40 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="gallery-modal w-full max-w-xl animate-modal-pop overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#EFECE5] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CloudUpload className="w-4 h-4 text-[#C83E2B]" />
            <span className="font-mono-tech text-[11px] uppercase tracking-[0.18em] text-[#111110]">
              {locale === 'zh'
                ? 'PUBLISH TO OPEN LOOKBOOK · 发布上刊'
                : locale === 'es'
                  ? 'PUBLICAR EN LA PASARELA ABIERTA'
                  : 'PUBLISH TO OPEN RUNWAY'}
            </span>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full border border-[#E6E1D6] hover:border-[#111110] bg-[#F7F5F0] text-[#111110] flex items-center justify-center cursor-pointer transition-colors"
            aria-label="Close publish modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {publishedResult ? (
          <div className="p-6 space-y-5 text-center">
            <div className="w-12 h-12 mx-auto bg-emerald-900 text-[#F6F3EC] flex items-center justify-center">
              <Check className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <p className="font-mono-tech text-[11px] uppercase tracking-wider text-emerald-800">
                {publishedResult.issueCode} · LIVE ON {ENV_CONFIG.appEnv.toUpperCase()}
              </p>
              <h3 className="font-editorial text-2xl font-bold text-[#141413]">
                {locale === 'zh' ? '作品已正式入驻社区秀场！' : 'Your Look Is Live in the Showcase!'}
              </h3>
              <p className="text-xs text-[#5C5952]">
                {locale === 'zh'
                  ? '复制下方专属链接发给朋友，或直接生成 3:4 杂志大片分享至 TikTok / Instagram / X。'
                  : 'Share your permanent look link below or export an editorial poster.'}
              </p>
            </div>

            <div className="flex items-center gap-2 bg-[#FCFBF8] border border-[#141413] p-2">
              <input
                type="text"
                readOnly
                value={publishedResult.shareUrl}
                className="flex-1 bg-transparent font-mono-tech text-xs px-2 text-[#141413] focus:outline-none"
              />
              <button
                onClick={handleCopyUrl}
                className="px-3 py-1.5 bg-[#141413] hover:bg-[#C83E2B] text-[#F6F3EC] text-xs font-medium inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? (locale === 'zh' ? '已复制' : 'Copied') : locale === 'zh' ? '复制链接' : 'Copy'}</span>
              </button>
            </div>

            <div className="flex flex-wrap justify-center gap-2.5 pt-1">
              <button
                onClick={() => {
                  onClose();
                  onOpenPoster({ ...design, backdropMood: mood, authorHandle: handle });
                }}
                className="px-5 py-2.5 bg-[#C83E2B] hover:bg-[#9E2E1F] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>{locale === 'zh' ? '立刻导出 3:4 杂志海报' : 'Export Editorial Poster'}</span>
              </button>
              <button
                onClick={onClose}
                className="px-4 py-2.5 border border-[#DED8CC] bg-[#FCFBF8] hover:border-[#141413] text-xs font-medium cursor-pointer"
              >
                {locale === 'zh' ? '返回工坊' : 'Back to Studio'}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
            <div className="grid grid-cols-12 gap-4 items-center">
              <div className="col-span-5 border border-[#DED8CC] bg-[#141413] aspect-[3/4] flex items-center justify-center overflow-hidden relative">
                <img
                  src={visual.imageUrl}
                  alt={design.title}
                  style={{ filter: visual.cssFilter }}
                  className="w-full h-full object-cover"
                />
                {visual.tintOpacity > 0 && (
                  <div
                    className="absolute inset-0 pointer-events-none mix-blend-soft-light"
                    style={{ backgroundColor: visual.tintColor, opacity: visual.tintOpacity }}
                  />
                )}
              </div>

              <div className="col-span-7 space-y-3">
                <div>
                  <h3 className="font-editorial text-xl font-bold text-[#141413] leading-snug">
                    {locale === 'zh' ? design.title : design.titleEn}
                  </h3>
                  <p className="text-xs text-[#5C5952] italic line-clamp-3 mt-1">
                    “{design.voiceQuote}”
                  </p>
                </div>

                {!design.customImageUrl && (
                  <div>
                    <label className="block font-mono-tech text-[10px] uppercase text-[#6D685E] mb-1">
                      {locale === 'zh' ? '秀场背景气质' : 'Runway Backdrop'}
                    </label>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 'paper', label: locale === 'zh' ? '画纸' : 'Paper' },
                          { id: 'concrete', label: locale === 'zh' ? '灰岩' : 'Gallery' },
                          { id: 'midnight', label: locale === 'zh' ? '暗夜' : 'Noir' },
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setMood(m.id)}
                          className={`py-1.5 text-[11px] border transition-colors cursor-pointer ${
                            mood === m.id
                              ? 'bg-[#141413] text-[#F6F3EC] border-[#141413]'
                              : 'bg-[#FCFBF8] text-[#4A4740] border-[#DED8CC]'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block font-mono-tech text-[10.5px] uppercase text-[#5C5952] mb-1">
                  {locale === 'zh' ? '创作者署名（将展示在广场与分享卡片）' : 'Designer Handle'}
                </label>
                <input
                  type="text"
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  placeholder="@your_handle"
                  className="w-full px-3 py-2 bg-[#FCFBF8] text-[#141413] placeholder:text-[#8E897E] border border-[#DED8CC] focus:border-[#141413] text-sm focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-mono-tech text-[10.5px] uppercase text-[#5C5952] mb-1">
                  {locale === 'zh' ? '一句话创作手记（选填）' : 'Short Creator Note (Optional)'}
                </label>
                <input
                  type="text"
                  value={moodNote}
                  onChange={(e) => setMoodNote(e.target.value)}
                  placeholder={
                    locale === 'zh'
                      ? '例如：下班路上突然想穿一件不被雨淋湿的宋风风衣'
                      : 'e.g. Dreamt this up walking home in the rain'
                  }
                  className="w-full px-3 py-2 bg-[#FCFBF8] text-[#141413] placeholder:text-[#8E897E] border border-[#DED8CC] focus:border-[#141413] text-sm focus:outline-none"
                />
              </div>
            </div>

            <div className="px-3 py-2 bg-[#EFEAE0]/80 border border-[#DED8CC] text-[11px] text-[#4A4740] flex items-center justify-between gap-2">
              <span>
                {cloudReady
                  ? locale === 'zh'
                    ? `将同步发布到 Convex 社区秀场（${ENV_CONFIG.appEnv === 'production' ? '线上正式库' : 'Staging / 开发测试库'}），生成专属分享链接`
                    : `Publishes live to Convex (${ENV_CONFIG.appEnv === 'production' ? 'Production' : 'Staging / Dev'}) with a permanent /look/ URL`
                  : locale === 'zh'
                    ? '当前离线模式：将发布到本机秀场，并可随时复制 #look= 链接分享'
                    : 'Offline mode: saves to local showcase with #look= sharing'}
              </span>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 border border-[#DED8CC] bg-[#FCFBF8] text-[#141413] hover:border-[#141413] text-xs font-medium cursor-pointer"
              >
                {locale === 'zh' ? '取消' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 bg-[#141413] hover:bg-[#C83E2B] text-[#F6F3EC] text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {submitting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>{locale === 'zh' ? '确认发布上刊' : 'Publish to Showcase'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
