import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Copy,
  GitFork,
  Heart,
  Image as ImageIcon,
  Layers,
  MessageCircle,
  Quote,
  Send,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';
import { t } from '../data/i18n';
import {
  fetchDesignBySlug,
  isConvexEnabled,
  postDesignComment,
  subscribeDesignComments,
} from '../engine/convexBridge';
import { buildChineseImagePromptFromDNA } from '../engine/fashionNlu';
import { resolveArtDirectionVisual } from '../engine/visualDirector';
import {
  BackdropMood,
  FashionDesign,
  InspirationComment,
  Locale,
  RemixChildSummary,
} from '../types/fashion';
import {
  GarmentIllustration,
  GarmentViewSide,
  getBackdropThemeColors,
} from './GarmentIllustration';
import { MacroFabricSwatch } from './MacroFabricSwatch';

interface LookDetailDrawerProps {
  design: FashionDesign | null;
  liked: boolean;
  authorHandle: string;
  locale: Locale;
  onClose: () => void;
  onRemix: (design: FashionDesign) => void;
  onOpenPoster: (design: FashionDesign) => void;
  onCopyShareLink: (design: FashionDesign) => void;
  onToggleLike: (design: FashionDesign) => void;
  onOpenSlug?: (slug: string) => void;
}

export const LookDetailDrawer: React.FC<LookDetailDrawerProps> = ({
  design,
  liked,
  authorHandle,
  locale,
  onClose,
  onRemix,
  onOpenPoster,
  onCopyShareLink,
  onToggleLike,
  onOpenSlug,
}) => {
  const copy = t(locale);
  const [mood, setMood] = useState<BackdropMood>('paper');
  const [visualMode, setVisualMode] = useState<'photo' | 'front' | 'back'>('photo');
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [childRemixes, setChildRemixes] = useState<RemixChildSummary[]>([]);
  const [comments, setComments] = useState<InspirationComment[]>([]);
  const [commentDraft, setCommentDraft] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [showTech, setShowTech] = useState(true);

  useEffect(() => {
    if (!design) return;
    setMood(design.backdropMood || 'paper');
    setVisualMode(design.customImageUrl ? 'photo' : 'front');
    setShowTech(true);
    setChildRemixes([]);
    setComments([]);
    setCommentDraft('');

    if (design.slug && isConvexEnabled()) {
      let active = true;
      fetchDesignBySlug(design.slug).then((res) => {
        if (active && res) {
          setChildRemixes(res.remixes);
        }
      });
      const unsubComments = subscribeDesignComments(design.slug, (rows) => {
        if (active) setComments(rows);
      });
      return () => {
        active = false;
        unsubComments();
      };
    }
  }, [design]);

  useEffect(() => {
    if (!design) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [design, onClose]);

  if (!design) return null;

  const stageTheme = getBackdropThemeColors(mood);
  const visual = resolveArtDirectionVisual(design);
  const hasPhoto = Boolean(visual.imageUrl);
  const zhPrompt = buildChineseImagePromptFromDNA(design.dna, design.voiceQuote);

  const handleCopyHex = async (hex: string) => {
    try {
      await navigator.clipboard.writeText(hex.toUpperCase());
      setCopiedHex(hex);
      window.setTimeout(() => setCopiedHex(null), 1500);
    } catch {
      // ignore
    }
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = commentDraft.trim();
    if (!clean || postingComment) return;
    setPostingComment(true);
    try {
      if (design.slug && isConvexEnabled()) {
        await postDesignComment(design.slug, authorHandle || '@atelier_guest', clean);
      } else {
        setComments((prev) => [
          {
            id: `local-c-${Date.now()}`,
            designSlug: design.slug || design.id,
            authorHandle: authorHandle || '@atelier_guest',
            body: clean,
            createdAt: Date.now(),
          },
          ...prev,
        ]);
      }
      setCommentDraft('');
    } finally {
      setPostingComment(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[65] bg-[#111110]/40 backdrop-blur-md flex justify-end items-end md:items-stretch"
      onClick={onClose}
    >
      <aside
        aria-label="Look editorial dossier"
        onClick={(e) => e.stopPropagation()}
        className="w-full md:max-w-[540px] max-h-[92dvh] md:max-h-full md:h-full bg-[#FAF8F5] text-[#111110] border-t md:border-t-0 md:border-l border-[#E5E0D7] flex flex-col overflow-hidden animate-sheet-up md:animate-drawer-right shadow-2xl"
      >
        {/* Sticky Editorial Drawer Header */}
        <div className="px-6 py-4 border-b border-[#E5E0D7] bg-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-[11px] font-mono-tech text-[#57534C] min-w-0">
            <span className="px-2 py-0.5 bg-[#111110] text-[#FAF8F5]">
              {design.issueCode}
            </span>
            <span className="truncate">{design.authorHandle}</span>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 border border-[#E5E0D7] hover:border-[#111110] bg-[#FAF8F5] text-[#111110] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Close detail drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Editorial Content */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-6">
          {/* Visual Stage with Photo / Front Flat / Back Flat Switcher */}
          <div className="relative rounded-[6px] overflow-hidden editorial-print-shadow">
            <div
              className={`${
                visualMode === 'photo' ? 'bg-[#EAE5DC]' : stageTheme.bgClass
              } transition-colors duration-300 aspect-[3/4] flex items-center justify-center`}
            >
              {visualMode === 'photo' ? (
                <div className="relative w-full h-full">
                  <img
                    src={visual.imageUrl}
                    alt={design.title}
                    style={{ filter: visual.cssFilter }}
                    className="w-full h-full object-cover object-top"
                  />
                  {visual.tintOpacity > 0 && (
                    <div
                      className="absolute inset-0 pointer-events-none mix-blend-soft-light"
                      style={{ backgroundColor: visual.tintColor, opacity: visual.tintOpacity }}
                    />
                  )}
                </div>
              ) : (
                <GarmentIllustration
                  dna={design.dna}
                  backdropMood={mood}
                  view={(visualMode === 'back' ? 'back' : 'front') as GarmentViewSide}
                  className="w-full h-full p-3"
                  showSpecs
                />
              )}
            </div>

            {/* Bottom Floating Visual View Switcher */}
            <div className="absolute bottom-3 left-3 flex items-center gap-0.5 bg-[#141413]/85 backdrop-blur-md border border-white/15 p-0.5 text-[10px] font-mono-tech text-white">
              {hasPhoto && (
                <button
                  onClick={() => setVisualMode('photo')}
                  className={`px-2 py-1 transition-colors cursor-pointer ${
                    visualMode === 'photo' ? 'bg-[#F6F3EC] text-[#141413]' : 'text-white/75 hover:text-white'
                  }`}
                >
                  {locale === 'zh' ? '秀场成图' : 'Editorial'}
                </button>
              )}
              <button
                onClick={() => setVisualMode('front')}
                className={`px-2 py-1 transition-colors cursor-pointer ${
                  visualMode === 'front' ? 'bg-[#F6F3EC] text-[#141413]' : 'text-white/75 hover:text-white'
                }`}
              >
                {locale === 'zh' ? '正面版型' : 'Front Flat'}
              </button>
              <button
                onClick={() => setVisualMode('back')}
                className={`px-2 py-1 transition-colors cursor-pointer ${
                  visualMode === 'back' ? 'bg-[#F6F3EC] text-[#141413]' : 'text-white/75 hover:text-white'
                }`}
              >
                {locale === 'zh' ? '背面版型' : 'Back Flat'}
              </button>
            </div>

            {visualMode !== 'photo' && (
              <div className="absolute bottom-3 right-3 flex items-center gap-0.5 bg-[#FCFBF8]/92 backdrop-blur-xs border border-[#DED8CC] p-0.5">
                {(
                  [
                    { id: 'paper', label: locale === 'zh' ? '画纸' : 'Paper' },
                    { id: 'concrete', label: locale === 'zh' ? '灰岩' : 'Gallery' },
                    { id: 'midnight', label: locale === 'zh' ? '暗夜' : 'Noir' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setMood(item.id)}
                    className={`px-2 py-0.5 text-[10px] font-mono-tech transition-colors cursor-pointer ${
                      mood === item.id
                        ? 'bg-[#141413] text-[#F6F3EC]'
                        : 'text-[#5C5952] hover:text-[#141413]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Title & Remix Ancestry */}
          <div className="space-y-2">
            {design.remixedFrom && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#EFEAE0] border border-[#DED8CC] text-[11px] font-mono-tech text-[#4A4740]">
                <GitFork className="w-3 h-3 text-[#C83E2B]" />
                <span>
                  {copy.remixedFromLabel} {design.remixedFrom.authorHandle}
                  {design.remixedFrom.title ? ` · ${design.remixedFrom.title}` : ''}
                </span>
              </div>
            )}
            <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#141413] leading-tight">
              {locale === 'zh' ? design.title : design.titleEn}
            </h2>
            <p className="font-mono-tech text-[11px] text-[#6D685E] text-balance">
              {locale === 'zh' ? design.titleEn : design.title} · {design.dna.season}
            </p>
          </div>

          {/* Editorial Voice Pull-Quote */}
          <blockquote className="p-4 sm:p-5 bg-[#FCFBF8] border border-[#DED8CC] border-l-[3px] border-l-[#C83E2B] space-y-2">
            <div className="flex items-center gap-1.5 text-[10px] font-mono-tech uppercase tracking-[0.16em] text-[#C83E2B]">
              <Quote className="w-3 h-3" />
              <span>{locale === 'zh' ? '设计师原声口述' : 'SPOKEN INSPIRATION'}</span>
            </div>
            <p className="font-editorial text-lg sm:text-xl italic leading-relaxed text-[#1E1D1B]">
              “{design.voiceQuote}”
            </p>
            {design.moodNote && (
              <p className="text-xs text-[#5C5952] pt-2 border-t border-[#EDE8DC]">
                {design.moodNote}
              </p>
            )}
          </blockquote>

          {/* Interactive Click-to-Copy Color Swatches */}
          <div className="space-y-2">
            <p className="font-mono-tech text-[10.5px] uppercase tracking-[0.16em] text-[#6D685E]">
              {locale === 'zh' ? '色卡方案（点击复制色值）' : 'COLORWAY PALETTE (TAP TO COPY HEX)'}
            </p>
            <div className="grid grid-cols-3 gap-2.5">
              {design.dna.palette.map((sw) => (
                <button
                  key={sw.hex}
                  onClick={() => handleCopyHex(sw.hex)}
                  className="text-left p-2 bg-[#FCFBF8] border border-[#DED8CC] hover:border-[#141413] transition-colors cursor-pointer group"
                >
                  <div
                    className="h-9 w-full border border-[#141413]/20 mb-2 relative flex items-center justify-center"
                    style={{ backgroundColor: sw.hex }}
                  >
                    {copiedHex === sw.hex ? (
                      <span className="px-1.5 py-0.5 bg-[#141413]/85 text-white text-[9.5px] font-mono-tech flex items-center gap-1">
                        <Check className="w-2.5 h-2.5" /> COPIED
                      </span>
                    ) : (
                      <Copy className="w-3 h-3 text-white/0 group-hover:text-white/90 drop-shadow-xs transition-colors" />
                    )}
                  </div>
                  <div className="text-[11px] font-medium text-[#141413] truncate">
                    {locale === 'zh' ? sw.name : sw.nameEn}
                  </div>
                  <div className="font-mono-tech text-[9.5px] text-[#6D685E]">
                    {sw.hex.toUpperCase()}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Fabrics Breakdown with Macro Textile Swatches */}
          <div className="p-4 bg-[#FCFBF8] border border-[#DED8CC] space-y-3">
            <p className="font-mono-tech text-[10.5px] uppercase tracking-[0.16em] text-[#6D685E]">
              {locale === 'zh' ? '面料肌理与配比克重' : 'TACTILE MATERIALS & WEIGHT'}
            </p>
            {design.dna.fabrics.map((fab, i) => (
              <div key={i} className="flex items-center gap-3">
                <MacroFabricSwatch
                  texture={fab.texture}
                  primaryHex={i === 0 ? design.dna.palette[0]?.hex || '#1E3A3A' : design.dna.palette[1]?.hex || '#A5B2B5'}
                  secondaryHex={design.dna.palette[1]?.hex || '#D8CEBE'}
                  accentHex={design.dna.palette[2]?.hex || '#C83E2B'}
                  className="w-10 h-10"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between text-xs text-[#141413]">
                    <span className="font-medium truncate">
                      {locale === 'zh' ? fab.name : fab.nameEn}
                    </span>
                    <span className="font-mono-tech text-[11px] text-[#5C5952] shrink-0 ml-2">
                      {fab.percentage}% · {fab.weightGsm}gsm
                    </span>
                  </div>
                  <div className="h-1.5 bg-[#EFEAE0] mt-1.5 overflow-hidden">
                    <div
                      className="h-full bg-[#141413] transition-all duration-500"
                      style={{ width: `${fab.percentage}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Construction & Styling Dossier */}
          <div className="border border-[#DED8CC] bg-[#FCFBF8]">
            <button
              onClick={() => setShowTech((v) => !v)}
              className="w-full px-4 py-3 flex items-center justify-between text-xs font-medium text-[#141413] cursor-pointer hover:bg-[#EFEAE0]/40 transition-colors"
            >
              <span className="flex items-center gap-2 font-mono-tech text-[11px] uppercase tracking-wider">
                <Layers className="w-3.5 h-3.5 text-[#C83E2B]" />
                {locale === 'zh' ? '工艺单与穿搭建议' : 'Tailoring Notes & Styling Direction'}
              </span>
              <span className="font-mono-tech text-[10px] text-[#6D685E]">
                {showTech ? '−' : '+'}
              </span>
            </button>
            {showTech && (
              <div className="px-4 pb-4 pt-1 border-t border-[#EDE8DC] space-y-3 text-xs text-[#3E3B35]">
                <ul className="space-y-1.5">
                  {design.dna.constructionNotes.map((note, idx) => (
                    <li key={idx} className="flex gap-2">
                      <span className="font-mono-tech text-[#8E897E]">0{idx + 1}.</span>
                      <span>{note}</span>
                    </li>
                  ))}
                </ul>
                <p className="p-3 bg-[#EFEAE0]/60 border-l-2 border-[#141413] text-[#141413]">
                  {design.dna.stylingNotes}
                </p>
                <div className="space-y-2 pt-2 border-t border-[#EDE8DC]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tech text-[10px] uppercase text-[#6D685E]">
                      {locale === 'zh' ? '即梦 / 豆包 / Midjourney 提示词' : 'AI RENDER PROMPTS (ZH / EN)'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleCopyHex(zhPrompt)}
                        className="px-2 py-0.5 bg-[#C83E2B] text-white text-[10px] cursor-pointer"
                      >
                        {copiedHex === zhPrompt ? '已复制 ✓' : '复制中文'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyHex(design.dna.imagePrompt)}
                        className="px-2 py-0.5 bg-[#141413] text-[#F6F3EC] text-[10px] cursor-pointer"
                      >
                        {copiedHex === design.dna.imagePrompt ? 'Copied ✓' : 'Copy EN'}
                      </button>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#4A4740] bg-[#EFEAE0]/70 p-2.5 leading-relaxed select-all">
                    {locale === 'zh' ? zhPrompt : design.dna.imagePrompt}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Live Community Inspiration Notes (Convex-synced) */}
          <div className="space-y-3 pt-2 border-t border-[#DED8CC]">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-mono-tech text-[10.5px] uppercase tracking-[0.16em] text-[#141413]">
                <MessageCircle className="w-3.5 h-3.5 text-[#C83E2B]" />
                {locale === 'zh' ? `秀场灵感评语 (${comments.length})` : `RUNWAY NOTES (${comments.length})`}
              </span>
            </div>

            <form onSubmit={handleSubmitComment} className="flex gap-2">
              <input
                type="text"
                value={commentDraft}
                onChange={(e) => setCommentDraft(e.target.value)}
                placeholder={
                  locale === 'zh'
                    ? '写一句穿搭灵感或改款建议，同步给所有观众…'
                    : 'Share a styling note or remix idea…'
                }
                className="flex-1 px-3 py-2 bg-[#FCFBF8] border border-[#DED8CC] focus:border-[#141413] text-xs text-[#141413] placeholder:text-[#8E897E] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!commentDraft.trim() || postingComment}
                className="px-3 py-2 bg-[#141413] hover:bg-[#C83E2B] disabled:opacity-40 text-[#F6F3EC] text-xs font-medium inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
              >
                <Send className="w-3 h-3" />
                <span>{locale === 'zh' ? '留言' : 'Post'}</span>
              </button>
            </form>

            {comments.length > 0 ? (
              <div className="space-y-2">
                {comments.map((c) => (
                  <div
                    key={c.id}
                    className="p-3 bg-[#FCFBF8] border border-[#EDE8DC] space-y-1"
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono-tech text-[#6D685E]">
                      <span className="text-[#141413] font-medium">{c.authorHandle}</span>
                      <span>{new Date(c.createdAt).toLocaleDateString()}</span>
                    </div>
                    <p className="text-xs text-[#3A3832] leading-relaxed">{c.body}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-[#77736A]">
                {locale === 'zh'
                  ? '还没有评语，留下你对这件版型或配色的第一句灵感吧！'
                  : 'No runway notes yet — leave the first styling thought!'}
              </p>
            )}
          </div>

          {/* Community Remix Lineage */}
          {childRemixes.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 font-mono-tech text-[10.5px] uppercase tracking-[0.16em] text-[#C83E2B]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {locale === 'zh'
                    ? `由本作品激发的 ${childRemixes.length} 次接力改款`
                    : `${childRemixes.length} COMMUNITY VOICE REMIXES`}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {childRemixes.map((child) => (
                  <button
                    key={child.slug}
                    onClick={() => onOpenSlug?.(child.slug)}
                    className="p-2.5 bg-[#FCFBF8] border border-[#DED8CC] hover:border-[#141413] flex items-center gap-2.5 text-left transition-colors cursor-pointer"
                  >
                    <span
                      className="w-7 h-7 shrink-0 border border-[#141413]/25"
                      style={{ backgroundColor: child.primaryHex }}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#141413] truncate">
                        {locale === 'zh' ? child.title : child.titleEn}
                      </div>
                      <div className="font-mono-tech text-[10px] text-[#6D685E]">
                        {child.issueCode} · {child.authorHandle}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Floating Sticky Action Dock */}
        <div className="px-4 sm:px-5 py-3.5 border-t border-[#DED8CC] bg-[#FCFBF8]/96 backdrop-blur-md pb-safe shrink-0">
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                onClose();
                onRemix({ ...design, backdropMood: mood });
              }}
              className="flex-1 min-w-0 h-10 px-3 bg-[#141413] hover:bg-[#C83E2B] text-[#F6F3EC] text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
            >
              <GitFork className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{copy.remixBtn}</span>
            </button>
            <button
              onClick={() => onOpenPoster({ ...design, backdropMood: mood })}
              className="shrink-0 h-10 px-3 bg-[#EFEAE0] hover:bg-[#DED8CC] text-[#141413] text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
            >
              <ImageIcon className="w-3.5 h-3.5 shrink-0" />
              <span>{copy.posterBtn}</span>
            </button>
            <button
              onClick={() => onToggleLike(design)}
              className={`shrink-0 h-10 px-2.5 border text-xs font-mono-tech flex items-center justify-center gap-1 transition-colors whitespace-nowrap cursor-pointer ${
                liked
                  ? 'border-[#C83E2B] bg-[#C83E2B]/10 text-[#C83E2B]'
                  : 'border-[#DED8CC] bg-[#FCFBF8] text-[#4A4740] hover:border-[#141413]'
              }`}
              aria-label="Like"
            >
              <Heart className={`w-3.5 h-3.5 shrink-0 ${liked ? 'fill-current' : ''}`} />
              <span>{design.likes}</span>
            </button>
            <button
              onClick={() => onCopyShareLink(design)}
              className="shrink-0 w-10 h-10 border border-[#DED8CC] bg-[#FCFBF8] text-[#141413] hover:border-[#141413] flex items-center justify-center transition-colors cursor-pointer"
              aria-label={copy.shareLinkBtn}
            >
              <Share2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>
    </div>,
    document.body,
  );
};
