import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  Columns2,
  Download,
  IdCard,
  Play,
  Ruler,
  Sparkles,
  X,
} from 'lucide-react';
import { MEDIA_CONFIG } from '../config/creator';
import { pick } from '../data/i18n';
import { Locale } from '../types/fashion';

export type DemoHookAction = 'inspect' | 'instant-remix' | 'petite-fit' | 'studio-card';

interface DemoReelModalProps {
  open: boolean;
  locale: Locale;
  onTryAction: (action: DemoHookAction) => void;
  onClose: () => void;
}

const CHAPTERS: Array<{
  id: DemoHookAction;
  timeSec: number;
  timeLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  titleEn: string;
  titleEs: string;
  titleZh: string;
  descEn: string;
  descEs: string;
  descZh: string;
  ctaEn: string;
  ctaEs: string;
  ctaZh: string;
}> = [
  {
    id: 'inspect',
    timeSec: 0.4,
    timeLabel: '0:00',
    icon: Sparkles,
    titleEn: '1 · Click Any Seam (4 Design Points)',
    titleEs: '1 · Explora 4 Puntos de Diseño',
    titleZh: '1 · 点选服装任意部位（看懂 4 大设计点）',
    descEn: 'Understand collar geometry, GSM fabric weight, silhouette cut, and hem proportion in plain language.',
    descEs: 'Entiende cuello, gramaje GSM, corte y proporción en lenguaje claro.',
    descZh: '无需专业术语，一眼看清宋代立领、面料克重、廓形剪裁与衣长落点。',
    ctaEn: 'Inspect live',
    ctaEs: 'Explorar ahora',
    ctaZh: '立即点开体验',
  },
  {
    id: 'instant-remix',
    timeSec: 5.4,
    timeLabel: '0:05',
    icon: Columns2,
    titleEn: '2 · Swap Fabric & Compare v1 → v2',
    titleEs: '2 · Cambia Tejido y Compara v1 → v2',
    titleZh: '2 · 一键换亚麻面料并滑动对比 v1 → v2',
    descEn: 'Switch silk to washed Belgian linen in 1 click and drag the Before / After comparison slider.',
    descEs: 'Cambia seda por lino belga en 1 clic y desliza Antes / Después.',
    descZh: '一键把墨青重磅真丝换成月白水洗亚麻，拖动滑块直观对比改款前后变化。',
    ctaEn: 'Run 1-click remix',
    ctaEs: 'Probar remix',
    ctaZh: '一键体验改款',
  },
  {
    id: 'petite-fit',
    timeSec: 11.2,
    timeLabel: '0:11',
    icon: Ruler,
    titleEn: '3 · Check Real Height Fit (158cm vs 175cm)',
    titleEs: '3 · Verifica Largo Real por Altura',
    titleZh: '3 · 实测 158cm vs 175cm 真实衣摆与防退货建议',
    descEn: 'See exact ankle clearance on your height before buying — or export a 4:5 "Will It Drag?" card.',
    descEs: 'Comprueba la caída real en tu altura antes de comprar.',
    descZh: '买前看清 158cm 小个子与 175cm 高个子的真实离地余量，彻底告别网购退货。',
    ctaEn: 'Test 158cm fit',
    ctaEs: 'Probar 158cm',
    ctaZh: '实测 158cm 身形',
  },
  {
    id: 'studio-card',
    timeSec: 16.2,
    timeLabel: '0:16',
    icon: IdCard,
    titleEn: '4 · @studio Card, Shopify SDK & 11-Tool MCP',
    titleEs: '4 · Tarjeta @estudio, SDK Shopify y MCP',
    titleZh: '4 · 专属数字名片、Shopify 一行防退货脚本与 AI 协议',
    descEn: 'Claim <handle>.fashiontalk.app, drop our 1-line <script> onto Shopify, and track prevented returns.',
    descEs: 'Reclama tu tarjeta @estudio e instala el script anti-devoluciones en Shopify.',
    descZh: '免费认领工作室子域名名片，一行 <script> 接入独立站实时拦截尺码退货。',
    ctaEn: 'Preview studio card',
    ctaEs: 'Ver tarjeta',
    ctaZh: '预览工作室名片',
  },
];

/**
 * V2.5 Object-Storage-Ready & Zero-Initial-Bandwidth 24s Product Demo Cinema Modal:
 * - Transfers 0 bytes on homepage load (mounts only on user click or /demo deep link).
 * - Streams from Cloudflare R2 Object Storage (`VITE_DEMO_VIDEO_URL`, $0 egress) or Edge Asset fallback.
 * - Gracefully degrades to an interactive 4-Chapter Visual Storyboard if offline or video is disabled.
 */
export const DemoReelModal: React.FC<DemoReelModalProps> = ({
  open,
  locale,
  onTryAction,
  onClose,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [activeChapter, setActiveChapter] = useState<DemoHookAction>('inspect');
  const [videoUnavailable, setVideoUnavailable] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const activeChapterObj = CHAPTERS.find((c) => c.id === activeChapter) ?? CHAPTERS[0];

  const handleTimeUpdate = () => {
    const t = videoRef.current?.currentTime ?? 0;
    if (t >= 16.0) setActiveChapter('studio-card');
    else if (t >= 11.0) setActiveChapter('petite-fit');
    else if (t >= 5.0) setActiveChapter('instant-remix');
    else setActiveChapter('inspect');
  };

  const seekChapter = (ch: (typeof CHAPTERS)[number]) => {
    setActiveChapter(ch.id);
    if (videoRef.current && !videoUnavailable) {
      videoRef.current.currentTime = ch.timeSec;
      void videoRef.current.play().catch(() => {});
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[86] bg-black/58 backdrop-blur-[8px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={pick(locale, {
          en: '24-Second Fashion Talk Product Demo',
          es: 'Demo de Producto de 24 Segundos',
          zh: '24 秒看懂 Fashion Talk 核心玩法',
        })}
        onClick={(e) => e.stopPropagation()}
        className="gallery-modal w-full sm:max-w-4xl max-h-[93dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-4 sm:p-6 space-y-4 animate-sheet-up sm:animate-modal-pop"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-7 h-7 rounded-full bg-[var(--signal-vermilion)]/14 text-[var(--signal-vermilion)] flex items-center justify-center shrink-0">
              <Play className="w-3.5 h-3.5 fill-current" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-semibold tracking-[-0.015em] truncate">
                {pick(locale, {
                  en: '24-Second Atelier Tour — What You Can Do Here',
                  es: 'Tour de 24s — Qué Puedes Hacer Aquí',
                  zh: '24 秒快速导览 —— 在这里你能做什么？',
                })}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!videoUnavailable && (
              <a
                href={MEDIA_CONFIG.demoVideoUrl}
                download="fashion-talk-demo.mp4"
                target="_blank"
                rel="noreferrer"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full ft-pill text-[11.5px] font-medium"
              >
                <Download className="w-3.5 h-3.5" />
                <span>
                  {pick(locale, { en: 'Save 1080p MP4', es: 'Descargar MP4', zh: '下载高清演示视频' })}
                </span>
              </a>
            )}

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full ft-wash flex items-center justify-center ft-press cursor-pointer"
              aria-label="Close demo video"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 16:9 1080p On-Demand Video Stage (with Graceful Interactive Storyboard Fallback) */}
        <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-[#141416] ring-1 ring-[var(--whisper-line)] shadow-[0_24px_60px_-24px_rgba(0,0,0,0.4)]">
          {!videoUnavailable ? (
            <video
              ref={videoRef}
              src={MEDIA_CONFIG.demoVideoUrl}
              poster={MEDIA_CONFIG.demoPosterUrl}
              preload="metadata"
              autoPlay
              muted
              loop
              playsInline
              controls
              onTimeUpdate={handleTimeUpdate}
              onError={() => setVideoUnavailable(true)}
              className="w-full h-full object-contain"
            />
          ) : (
            <div className="w-full h-full relative flex flex-col justify-between p-6 sm:p-10 text-white bg-gradient-to-br from-[#18181C] via-[#1F2426] to-[#141416]">
              <img
                src={MEDIA_CONFIG.demoPosterUrl}
                alt="Atelier tour poster"
                className="absolute inset-0 w-full h-full object-cover opacity-28 pointer-events-none"
              />
              <div className="relative z-10 flex items-center justify-between text-xs text-white/75 font-mono-tech">
                <span>INTERACTIVE TOUR · {activeChapterObj.timeLabel}</span>
                <span>ZERO-BANDWIDTH MODE</span>
              </div>
              <div className="relative z-10 max-w-xl space-y-3">
                <h3 className="text-xl sm:text-2xl font-semibold">
                  {pick(locale, {
                    en: activeChapterObj.titleEn,
                    es: activeChapterObj.titleEs,
                    zh: activeChapterObj.titleZh,
                  })}
                </h3>
                <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
                  {pick(locale, {
                    en: activeChapterObj.descEn,
                    es: activeChapterObj.descEs,
                    zh: activeChapterObj.descZh,
                  })}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onTryAction(activeChapterObj.id);
                    onClose();
                  }}
                  className="px-4 py-2 rounded-full bg-white text-[#141416] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>
                    {pick(locale, {
                      en: activeChapterObj.ctaEn,
                      es: activeChapterObj.ctaEs,
                      zh: activeChapterObj.ctaZh,
                    })}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 4 Interactive Chapter & Instant "Try Live" Hooks */}
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] ft-muted">
            {pick(locale, {
              en: 'Click a chapter to jump — or try that feature live right now:',
              es: 'Toca un capítulo o prueba esa función en vivo ahora:',
              zh: '点击章节跳转进度，或直接一键进入对应真实功能体验：',
            })}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {CHAPTERS.map((ch) => {
              const Icon = ch.icon;
              const isCurrent = activeChapter === ch.id;
              return (
                <div
                  key={ch.id}
                  onClick={() => seekChapter(ch)}
                  className={`p-3 rounded-2xl flex items-center justify-between gap-2.5 cursor-pointer transition-all ${
                    isCurrent ? 'ft-pill-active' : 'ft-pill'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="px-2 py-0.5 rounded-full ft-wash font-mono-tech text-[10.5px] shrink-0">
                      {ch.timeLabel}
                    </span>
                    <Icon className="w-3.5 h-3.5 text-[var(--signal-vermilion)] shrink-0" />
                    <span className="text-xs font-medium truncate">
                      {pick(locale, { en: ch.titleEn, es: ch.titleEs, zh: ch.titleZh })}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onTryAction(ch.id);
                      onClose();
                    }}
                    className="px-2.5 py-1 rounded-full ft-btn-primary text-[11px] font-medium inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <span>{pick(locale, { en: ch.ctaEn, es: ch.ctaEs, zh: ch.ctaZh })}</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};
