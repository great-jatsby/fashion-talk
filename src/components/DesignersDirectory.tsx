import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Award,
  Building2,
  Check,
  CloudUpload,
  Copy,
  Globe,
  MapPin,
  Ruler,
  Scissors,
  Search,
  ShieldCheck,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { pick } from '../data/i18n';
import { getLocalizedTitle } from '../data/lookLocalization';
import {
  buildSampleRoomRfqBrief,
  matchSampleRoomsForGarment,
  SampleRoomRegion,
  VerifiedSampleRoom,
} from '../data/sampleRooms';
import { buildProductionCutSheet } from '../engine/cutSheetEngine';
import { formatHeight } from '../engine/fitPhysics';
import {
  rankRecommendedStudios,
  StudioDisciplineFilter,
} from '../engine/studioRecommender';
import { toThumbnailUrl } from '../engine/swrCache';
import { resolveArtDirectionVisual } from '../engine/visualDirector';
import { GarmentImage } from './GarmentImage';
import { HandleAvailabilityBar } from './HandleAvailabilityBar';
import { ReadableStudioBio } from './ReadableStudioBio';
import { runAtelierViewTransition } from '../engine/viewTransition';
import {
  derivePreviewHandle,
  STUDIO_PREVIEW_PRESETS,
  StudioCardPreviewDraft,
} from '../engine/cardPreviewCodec';
import type { SupportModalFocus } from './SupportProjectModal';
import {
  AuthSessionState,
  DesignerDirectoryEntry,
  FashionDesign,
  Locale,
  UserFitProfile,
} from '../types/fashion';

interface DesignersDirectoryProps {
  designers: DesignerDirectoryEntry[];
  allLooks: FashionDesign[];
  likedIds: Set<string>;
  fitProfile: UserFitProfile;
  locale: Locale;
  authSession: AuthSessionState | null;
  sessionToken: string | null;
  onSelectDesigner: (handle: string) => void;
  onInspectLook: (look: FashionDesign) => void;
  onOpenUploadModal: () => void;
  onOpenAuthModal: () => void;
  onOpenMcpHub: () => void;
  onOpenSupportModal?: (focus?: SupportModalFocus) => void;
  onOpenPreviewCard?: (draft: StudioCardPreviewDraft) => void;
  initialDirectoryTab?: 'studios' | 'sample-rooms';
}

const DISCIPLINES: Array<{
  id: StudioDisciplineFilter;
  en: string;
  es: string;
  zh: string;
}> = [
  { id: 'all', en: 'Recommended For You', es: 'Recomendados', zh: '为你推荐' },
  { id: 'outerwear', en: 'Outerwear & Tailoring', es: 'Sastrería', zh: '大衣与剪裁' },
  { id: 'eastern', en: 'Neo-Eastern', es: 'Oriente', zh: '新东方解构' },
  { id: 'draped', en: 'Draped & Sheer', es: 'Vaporoso', zh: '薄纱与垂坠' },
  { id: 'tactile', en: 'Knit & Tactile', es: 'Táctil y Punto', zh: '针织与亚麻' },
  { id: 'architectural', en: 'Architectural', es: 'Arquitectónico', zh: '建筑机能' },
];

/**
 * V10 Personalized Editorial Studios Hub:
 * - Dynamic Featured Atelier Spotlight matched to your real height/frame & saved aesthetic
 * - Live Instant Studio Handle Checker (<yourname>.fashiontalk.app) before signup
 * - Smart Craft Discipline + Bespoke + AI-Linked filters
 * - Curated Active Studios grid (zero blank test cards polluting the visual wall!)
 * - Clear Upstream (Real Shoot / Your AI) -> Monograph -> Downstream (Shopify Embed / Bespoke Tickets) flow
 */
export const DesignersDirectory: React.FC<DesignersDirectoryProps> = ({
  designers,
  allLooks,
  likedIds,
  fitProfile,
  locale,
  authSession,
  sessionToken,
  onSelectDesigner,
  onInspectLook,
  onOpenUploadModal,
  onOpenAuthModal,
  onOpenMcpHub,
  onOpenSupportModal,
  onOpenPreviewCard,
  initialDirectoryTab = 'studios',
}) => {
  const [studioQuery, setStudioQuery] = useState('');
  const [discipline, setDiscipline] = useState<StudioDisciplineFilter>('all');
  const [onlyBespoke, setOnlyBespoke] = useState(false);
  const [onlyAiLinked, setOnlyAiLinked] = useState(false);

  // V2.5 Directory Mode: Design Studios | Verified Patternmakers & Low-MOQ Sample Rooms
  const [directoryTab, setDirectoryTab] = useState<'studios' | 'sample-rooms'>(initialDirectoryTab);

  useEffect(() => {
    setDirectoryTab(initialDirectoryTab);
  }, [initialDirectoryTab]);
  const [sampleRegion, setSampleRegion] = useState<SampleRoomRegion | 'all'>('all');
  const [sampleMoq, setSampleMoq] = useState<number>(10);
  const [copiedRoomId, setCopiedRoomId] = useState<string | null>(null);

  // Instant Studio Link Availability Checker right on the Studios page
  const [probeHandle, setProbeHandle] = useState('');

  const filteredDesigners = useMemo(() => {
    const q = studioQuery.trim().toLowerCase();
    if (!q) return designers;
    return designers.filter((d) =>
      [d.displayName, d.handle, d.location, d.specialty, d.bio, d.bioEs || '', d.bioZh || '']
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }, [designers, studioQuery]);

  const ranked = useMemo(
    () =>
      rankRecommendedStudios({
        designers: filteredDesigners,
        allLooks,
        likedIds,
        fitProfile,
        locale,
        discipline,
        onlyBespoke,
        onlyAiLinked,
      }),
    [filteredDesigners, allLooks, likedIds, fitProfile, locale, discipline, onlyBespoke, onlyAiLinked],
  );

  const heightLabel = formatHeight(fitProfile.heightCm, fitProfile.unit);
  const referenceGarment = useMemo(() => {
    const likedFirst = allLooks.find((l) => likedIds.has(l.slug || l.id));
    return likedFirst ?? allLooks[0] ?? null;
  }, [allLooks, likedIds]);

  const matchedSampleRooms = useMemo(
    () =>
      matchSampleRoomsForGarment(referenceGarment, {
        targetMoq: sampleMoq,
        region: sampleRegion,
        locale,
      }),
    [referenceGarment, sampleMoq, sampleRegion, locale],
  );

  const handleCopyDirectoryRfq = async (room: VerifiedSampleRoom) => {
    const baseDesign = referenceGarment;
    if (!baseDesign) return;
    const cutSheet = buildProductionCutSheet(baseDesign, locale);
    const rfq = buildSampleRoomRfqBrief(baseDesign, cutSheet, room, sampleMoq, locale);
    try {
      await navigator.clipboard.writeText(rfq);
      setCopiedRoomId(room.id);
      window.setTimeout(() => setCopiedRoomId(null), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-10 pt-6 sm:pt-14 pb-28 sm:pb-16 space-y-10 sm:space-y-16 animate-page-enter">
      {/* 1. EDITORIAL MASTHEAD + INSTANT STUDIO LINK CHECKER */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 items-end">
        <div className="lg:col-span-7 space-y-2.5 sm:space-y-3">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full ft-wash text-[11px] font-medium ft-secondary">
            <Ruler className="w-3 h-3 text-[var(--signal-sage)]" />
            <span>
              {pick(locale, {
                en: `Ranked for ${heightLabel}`,
                es: `Ajustado a ${heightLabel}`,
                zh: `${heightLabel} 身形优先排序`,
              })}
            </span>
          </span>
          <h1
            className="font-couture font-medium leading-[1.04] tracking-[-0.024em] text-balance"
            style={{ fontSize: 'clamp(1.95rem, 4.1vw, 3.55rem)' }}
          >
            {pick(locale, {
              en: 'Independent studios matched to your frame.',
              es: 'Estudios independientes alineados con tu silueta.',
              zh: '按你的身形与审美匹配的独立工作室。',
            })}
          </h1>
        </div>

        {/* Right: Instant Live Handle Checker + Direct Studio Actions */}
        <div className="lg:col-span-5 space-y-3">
          <div className="p-4 rounded-2xl ft-card space-y-2.5">
            <div className="flex items-center justify-between text-[11px] ft-muted">
              <span className="font-medium">
                {pick(locale, {
                  en: 'Studio Handle',
                  es: 'Enlace de Estudio',
                  zh: '工作室域名查重',
                })}
              </span>
              <span className="text-[var(--signal-sage)] font-mono-tech text-[10.5px]">
                {pick(locale, { en: '90d Redirect Guard', es: 'Protección 90d', zh: '90天旧链保护' })}
              </span>
            </div>

            <div className="flex items-center gap-2 rounded-full ft-wash px-3.5 py-1.5">
              <span className="font-mono-tech text-xs ft-muted">@</span>
              <input
                type="text"
                value={probeHandle}
                onChange={(e) => setProbeHandle(e.target.value)}
                placeholder={pick(locale, {
                  en: 'your_atelier',
                  es: 'tu_estudio',
                  zh: '输入工作室名',
                })}
                className="flex-1 bg-transparent text-xs font-mono-tech placeholder:text-[var(--ink-muted)] focus:outline-none min-w-0"
                aria-label="Check studio link availability"
              />
              <span className="font-mono-tech text-[10.5px] ft-muted shrink-0 hidden sm:inline">
                .fashiontalk.app
              </span>
              <button
                type="button"
                onClick={() =>
                  authSession ? onSelectDesigner(authSession.user.handle) : onOpenAuthModal()
                }
                className="px-3 py-1 rounded-full ft-btn-primary text-[11px] font-medium cursor-pointer shrink-0"
              >
                {authSession
                  ? pick(locale, { en: 'My Card', es: 'Mi Tarjeta', zh: '我的名片' })
                  : pick(locale, { en: 'Claim', es: 'Reclamar', zh: '领取' })}
              </button>
            </div>

            <HandleAvailabilityBar
              handle={probeHandle}
              sessionToken={sessionToken}
              locale={locale}
              onSelectSuggestion={(sug) => setProbeHandle(sug)}
            />

            {onOpenPreviewCard && (
              <div className="pt-1 flex items-center justify-end border-t border-[var(--whisper-line)] text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    const clean = derivePreviewHandle(probeHandle, 'atelier_sora');
                    const prettyName = probeHandle.trim()
                      ? clean
                          .split(/[_-]+/)
                          .filter(Boolean)
                          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
                          .join(' ')
                      : STUDIO_PREVIEW_PRESETS[0].draft.displayName;
                    onOpenPreviewCard({
                      ...STUDIO_PREVIEW_PRESETS[0].draft,
                      handle: clean,
                      displayName: prettyName || clean,
                    });
                  }}
                  className="font-medium text-[var(--signal-vermilion)] hover:underline inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <span>
                    {pick(locale, {
                      en: 'Preview card without signup →',
                      es: 'Previsualizar sin registro →',
                      zh: '免登录预览名片营销效果 →',
                    })}
                  </span>
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap lg:justify-end gap-2">
            <button
              type="button"
              onMouseEnter={() => {
                void import('./StudioLookUploadModal');
              }}
              onFocus={() => {
                void import('./StudioLookUploadModal');
              }}
              onClick={onOpenUploadModal}
              className="px-4 py-2.5 rounded-full ft-btn-primary text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CloudUpload className="w-3.5 h-3.5" />
              <span>
                {pick(locale, {
                  en: 'Upload Studio Look',
                  es: 'Subir Look Real',
                  zh: '上传工作室实拍作品',
                })}
              </span>
            </button>

            <button
              type="button"
              onMouseEnter={() => {
                void import('./AgentDrawer');
              }}
              onFocus={() => {
                void import('./AgentDrawer');
              }}
              onClick={onOpenMcpHub}
              className="px-4 py-2.5 rounded-full ft-pill text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Wand2 className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
              <span>{pick(locale, { en: 'Connect AI', es: 'Conectar IA', zh: '连接 AI' })}</span>
            </button>
          </div>
        </div>
      </section>

      {/* 1.5 DIRECTORY MODE SWITCHER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="grid grid-cols-2 sm:inline-flex items-center p-1 rounded-full ft-wash text-[11.5px] sm:text-xs font-medium w-full sm:w-auto">
          <button
            type="button"
            onClick={() =>
              runAtelierViewTransition(() => setDirectoryTab('studios'), 'lateral-prev')
            }
            className={`px-3.5 sm:px-4 py-2 rounded-full inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
              directoryTab === 'studios'
                ? 'bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)] font-semibold shadow-xs'
                : 'ft-secondary hover:text-[var(--ink)]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-[#E06D58] shrink-0" />
            <span>
              {pick(locale, {
                en: 'Design Studios',
                es: 'Estudios',
                zh: '独立工作室',
              })}
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              runAtelierViewTransition(() => setDirectoryTab('sample-rooms'), 'lateral-next')
            }
            className={`px-3.5 sm:px-4 py-2 rounded-full inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
              directoryTab === 'sample-rooms'
                ? 'bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)] font-semibold shadow-xs'
                : 'ft-secondary hover:text-[var(--ink)]'
            }`}
          >
            <Building2 className="w-3.5 h-3.5 text-[#63B58E] shrink-0" />
            <span>
              {pick(locale, {
                en: 'Sample Rooms · MOQ 1–30',
                es: 'Talleres · MOQ 1–30',
                zh: '小单样衣房 · 1–30件',
              })}
            </span>
          </button>
        </div>

        {onOpenSupportModal && (
          <button
            type="button"
            onClick={() => onOpenSupportModal('studio_pro')}
            className="px-3.5 py-2 rounded-full ft-card text-[11.5px] font-medium inline-flex items-center justify-between sm:justify-center gap-2 hover:border-[var(--signal-sage)] transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-[var(--signal-sage)] shrink-0" />
              <span>
                {pick(locale, {
                  en: 'Studio Pro · $5/mo',
                  es: 'Studio Pro · $5/mes',
                  zh: 'Studio Pro 认证 · $5/月',
                })}
              </span>
            </span>
            <span className="font-mono-tech text-[10px] text-[var(--signal-sage)]">→</span>
          </button>
        )}
      </div>

      {directoryTab === 'sample-rooms' ? (
        <section className="space-y-6 animate-page-enter">
          <div className="rounded-3xl ft-card p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1 max-w-xl">
              <h2 className="font-editorial text-2xl sm:text-3xl font-medium">
                {pick(locale, {
                  en: 'Low-MOQ sample rooms for your first physical run.',
                  es: 'Talleres de bajo mínimo para tu primera muestra.',
                  zh: '1 件起做的全球打版与小单样衣房。',
                })}
              </h2>
              <p className="text-xs ft-secondary">
                {pick(locale, {
                  en: 'Matched by fabric GSM and minimum quantity — copy a graded XS–XL RFQ in 1 click.',
                  es: 'Filtrados por gramaje GSM y mínimo — copia tu solicitud XS–XL en 1 clic.',
                  zh: '按面料克重与起订量匹配，一键复制含 XS–XL 尺寸表的询价单。',
                })}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {(
                [
                  { id: 'all', en: 'All Regions', es: 'Todas', zh: '全球区域' },
                  { id: 'asia', en: 'Asia (CN/JP/KR)', es: 'Asia', zh: '亚洲 (苏/日/韩)' },
                  { id: 'europe', en: 'Europe (PT/IT)', es: 'Europa', zh: '欧洲 (葡/意)' },
                  { id: 'americas', en: 'Americas (NYC)', es: 'Américas', zh: '美洲 (纽约)' },
                ] as const
              ).map((reg) => (
                <button
                  key={reg.id}
                  type="button"
                  onClick={() => setSampleRegion(reg.id)}
                  className={`px-3 py-1.5 rounded-full text-xs cursor-pointer ${
                    sampleRegion === reg.id ? 'ft-pill-active' : 'ft-pill'
                  }`}
                >
                  {pick(locale, reg)}
                </button>
              ))}

              <div className="inline-flex p-0.5 rounded-full ft-wash text-[11px]">
                {[1, 10, 25].map((moq) => (
                  <button
                    key={moq}
                    type="button"
                    onClick={() => setSampleMoq(moq)}
                    className={`px-2.5 py-1 rounded-full cursor-pointer ${
                      sampleMoq === moq ? 'ft-pill-active' : 'ft-muted'
                    }`}
                  >
                    {moq === 1 ? '1 pc' : `${moq} pcs`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {matchedSampleRooms.map(({ room, compatibilityScore, matchReason }) => (
              <article
                key={room.id}
                className="rounded-3xl ft-card p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-1 rounded-full ft-wash font-mono-tech text-[10.5px] text-[var(--signal-sage)]">
                      {compatibilityScore}% MATCH · MOQ {room.batchRange}
                    </span>
                    <span className="font-mono-tech text-[10.5px] ft-muted">
                      {room.sampleFeeUsd}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-editorial text-2xl font-medium leading-snug">
                      {room.name}
                    </h3>
                    <p className="text-xs ft-muted inline-flex items-center gap-1 mt-1">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>
                        {pick(locale, { en: room.cityEn, es: room.cityEs, zh: room.cityZh })}
                      </span>
                      <span>·</span>
                      <span>{locale === 'zh' ? room.leadDaysZh : room.leadDaysEn}</span>
                    </p>
                  </div>

                  <p className="text-xs ft-secondary leading-relaxed">
                    {pick(locale, {
                      en: room.craftHighlightEn,
                      es: room.craftHighlightEs,
                      zh: room.craftHighlightZh,
                    })}
                  </p>

                  <div className="flex flex-wrap gap-1.5">
                    <span className="px-2.5 py-0.5 rounded-full ft-wash font-mono-tech text-[10px]">
                      {room.gsmRange[0]}–{room.gsmRange[1]} gsm
                    </span>
                    {room.cadFormats.map((cad) => (
                      <span
                        key={cad}
                        className="px-2.5 py-0.5 rounded-full ft-wash font-mono-tech text-[10px] ft-secondary"
                      >
                        {cad}
                      </span>
                    ))}
                  </div>

                  <p className="text-[11px] font-medium text-[var(--signal-sage)]">{matchReason}</p>
                </div>

                <button
                  type="button"
                  onClick={() => void handleCopyDirectoryRfq(room)}
                  className="w-full py-2.5 rounded-full ft-btn-primary text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedRoomId === room.id ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {copiedRoomId === room.id
                      ? pick(locale, {
                          en: 'Sample-Room RFQ Copied!',
                          es: '¡Solicitud RFQ Copiada!',
                          zh: '样衣询价单已复制（含 XS–XL 尺寸表）！',
                        })
                      : pick(locale, {
                          en: 'Copy Sample-Room RFQ Brief',
                          es: 'Copiar Solicitud RFQ',
                          zh: '一键复制小单打版询价单',
                        })}
                  </span>
                </button>
              </article>
            ))}
          </div>
        </section>
      ) : (
        <>
      {/* 2. STUDIO SEARCH + SMART TASTE & CRAFT FILTER BAR */}
      <section className="space-y-3.5">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="flex-1 max-w-md flex items-center gap-2.5 rounded-full ft-card px-4 py-2.5 focus-within:ring-2 focus-within:ring-[var(--pill-active-ring)] transition-all">
            <Search className="w-4 h-4 ft-muted shrink-0" />
            <input
              type="text"
              value={studioQuery}
              onChange={(e) => setStudioQuery(e.target.value)}
              placeholder={pick(locale, {
                en: 'Search studio name, city (Tokyo, Madrid, Seoul), or craft…',
                es: 'Buscar estudio, ciudad (Madrid, Tokio, Seúl) o especialidad…',
                zh: '搜索工作室名、城市（东京 / 马德里 / 首尔 / 米兰）或擅长工艺…',
              })}
              className="flex-1 bg-transparent text-[13px] placeholder:text-[var(--ink-muted)] focus:outline-none min-w-0"
              aria-label="Search studios by name, city, or specialty"
            />
            {studioQuery && (
              <button
                type="button"
                onClick={() => setStudioQuery('')}
                className="w-5 h-5 rounded-full ft-wash ft-muted flex items-center justify-center cursor-pointer"
                aria-label="Clear studio search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setOnlyBespoke((v) => !v)}
              className={`px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-full text-[11.5px] sm:text-xs inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                onlyBespoke ? 'ft-pill-active' : 'ft-pill'
              }`}
            >
              <Scissors className="w-3 h-3 text-[var(--signal-sage)] shrink-0" />
              <span>{pick(locale, { en: 'Open for Custom Orders', es: 'Encargos Abiertos', zh: '接受定制改款' })}</span>
            </button>

            <button
              type="button"
              onClick={() => setOnlyAiLinked((v) => !v)}
              className={`px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-full text-[11.5px] sm:text-xs inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                onlyAiLinked ? 'ft-pill-active' : 'ft-pill'
              }`}
            >
              <Sparkles className="w-3 h-3 text-[var(--signal-vermilion)] shrink-0" />
              <span>{pick(locale, { en: 'AI-Connected', es: 'Con IA', zh: '已连个人 AI' })}</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {DISCIPLINES.map((item) => {
            const active = discipline === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setDiscipline(item.id)}
                className={`px-4 py-1.5 rounded-full text-xs whitespace-nowrap cursor-pointer ${
                  active ? 'ft-pill-active' : 'ft-pill'
                }`}
              >
                {pick(locale, { en: item.en, es: item.es, zh: item.zh })}
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. FEATURED PERSONALIZED ATELIER SPOTLIGHT (True 3:4 Portrait Editorial Spread — Zero Cropped Bodies!) */}
      {ranked.featured && (
        <section className="rounded-3xl ft-card overflow-hidden p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left: True 3:4 Vertical Portrait Cover + Optional Companion Portrait */}
          <div className="lg:col-span-6 grid grid-cols-12 gap-4 items-center">
            {(() => {
              const feat = ranked.featured!;
              const primaryLook = feat.looks[0];
              const mainCover = primaryLook
                ? resolveArtDirectionVisual(primaryLook).imageUrl
                : feat.designer.previews[0]?.imageUrl || feat.designer.avatarImageUrl;
              const companionLooks = feat.looks.slice(1, 3);

              return (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      primaryLook ? onInspectLook(primaryLook) : onSelectDesigner(feat.designer.handle)
                    }
                    className={`${
                      companionLooks.length > 0 ? 'col-span-8' : 'col-span-10 sm:col-span-8 lg:col-span-9 mx-auto w-full'
                    } relative aspect-[3/4] rounded-[6px] overflow-hidden bg-[#EAE5DC] editorial-print-shadow group cursor-pointer text-left`}
                  >
                    {mainCover ? (
                      <GarmentImage
                        src={mainCover}
                        alt={feat.designer.displayName}
                        label={feat.designer.displayName}
                        primaryHex={feat.designer.avatarHex}
                        className="w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-[1.03]"
                        eager={true}
                      />
                    ) : (
                      <GarmentImage
                        src={null}
                        alt={feat.designer.displayName}
                        label={feat.designer.displayName}
                        primaryHex={feat.designer.avatarHex}
                      />
                    )}
                    <span className="absolute top-3.5 left-3.5 px-3 py-1 rounded-full bg-[#FAF9F6]/92 backdrop-blur-md font-mono-tech text-[10px] text-[#141312]">
                      {pick(locale, {
                        en: `TOP MATCH · ${feat.fitMatchAvg}% FIT`,
                        es: `MEJOR MATCH · ${feat.fitMatchAvg}%`,
                        zh: `为你精选 · ${feat.fitMatchAvg}% 适配`,
                      })}
                    </span>
                  </button>

                  {companionLooks.length > 0 && (
                    <div className="col-span-4 flex flex-col gap-4">
                      {companionLooks.map((cl) => {
                        const vis = resolveArtDirectionVisual(cl);
                        return (
                          <button
                            key={cl.id}
                            type="button"
                            onClick={() => onInspectLook(cl)}
                            className="aspect-[3/4] rounded-[6px] overflow-hidden bg-[#EAE5DC] editorial-print-shadow group cursor-pointer"
                          >
                            <GarmentImage
                              src={vis.thumbnailUrl}
                              fallbackSrc={vis.imageUrl}
                              alt={getLocalizedTitle(cl, locale)}
                              label={getLocalizedTitle(cl, locale)}
                              primaryHex={cl.dna.palette[0]?.hex}
                              className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.04]"
                            />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              );
            })()}
          </div>

          {/* Right: Editorial Reason & Direct Studio Entry */}
          <div className="lg:col-span-6 space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full ft-wash text-[var(--signal-sage)] text-[11px] font-medium">
                <Ruler className="w-3 h-3" />
                <span>{ranked.featured.reasonLine}</span>
              </span>
            </div>

            <div className="space-y-2">
              <p className="font-mono-tech text-[11px] ft-muted">
                {ranked.featured.designer.handle}.fashiontalk.app
              </p>
              <h2 className="font-editorial text-4xl font-medium leading-[1.05]">
                {ranked.featured.designer.displayName}
              </h2>
              <p className="text-xs ft-secondary inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" />
                <span>{ranked.featured.designer.location}</span>
                <span>·</span>
                <span>{ranked.featured.topFabricLabel}</span>
                <span>·</span>
                <span>{ranked.featured.avgGsm} gsm</span>
              </p>
            </div>

            <ReadableStudioBio
              profile={ranked.featured.designer}
              locale={locale}
              variant="card"
            />

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onSelectDesigner(ranked.featured!.designer.handle)}
                className="px-5 py-2.5 rounded-full ft-btn-primary text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>
                  {pick(locale, {
                    en: 'Enter Studio Monograph',
                    es: 'Entrar al Estudio',
                    zh: '进入工作室画册',
                  })}
                </span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>

              {ranked.featured.looks[0] && (
                <button
                  type="button"
                  onClick={() => onInspectLook(ranked.featured!.looks[0])}
                  className="px-4 py-2.5 rounded-full ft-pill text-xs font-medium cursor-pointer"
                >
                  {pick(locale, {
                    en: 'Inspect Signature Piece',
                    es: 'Ver Pieza Insignia',
                    zh: '查看代表作工艺',
                  })}
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* 4. CURATED ACTIVE STUDIOS GRID (Zero Blank Cards!) */}
      {ranked.curated.length > 0 ? (
        <section className="space-y-6">
          <div className="flex items-baseline justify-between">
            <h2 className="font-editorial text-3xl font-medium">
              {pick(locale, {
                en: 'More Curated Studios',
                es: 'Más Estudios Curados',
                zh: '更多精选工作室',
              })}
            </h2>
            <span className="font-mono-tech text-[11px] ft-muted">
              {ranked.curated.length + (ranked.featured ? 1 : 0)}{' '}
              {pick(locale, { en: 'ACTIVE ATELIERS', es: 'ESTUDIOS ACTIVOS', zh: '家活跃工作室' })}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-14">
            {ranked.curated.map((entry) => {
              const d = entry.designer;
              const rawCover = d.previews[0]?.imageUrl || d.avatarImageUrl;
              const cover = rawCover ? toThumbnailUrl(rawCover) : null;
              return (
                <article
                  key={d.id}
                  onClick={() => onSelectDesigner(d.handle)}
                  className="flex flex-col cursor-pointer group space-y-4"
                >
                  <div className="relative aspect-[3/4] rounded-[6px] bg-[#EAE5DC] overflow-hidden editorial-print-shadow transition-all duration-500 ease-out group-hover:-translate-y-1">
                    {cover ? (
                      <GarmentImage
                        src={cover}
                        fallbackSrc={rawCover}
                        alt={d.displayName}
                        label={d.displayName}
                        primaryHex={d.avatarHex}
                        className="w-full h-full object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                      />
                    ) : (
                      <GarmentImage
                        src={null}
                        alt={d.displayName}
                        label={d.displayName}
                        primaryHex={d.avatarHex}
                      />
                    )}

                    <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2">
                      <span className="px-3 py-1 rounded-full bg-[#FAF9F6]/92 backdrop-blur-md font-mono-tech text-[10px] text-[#141312]">
                        {d.handle}.fashiontalk.app
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#141312]/80 backdrop-blur-md font-mono-tech text-[10px] text-[#FAF9F6]">
                        {entry.fitMatchAvg}% FIT
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2 px-0.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-editorial text-2xl font-medium group-hover:text-[var(--signal-vermilion)] transition-colors leading-tight">
                          {d.displayName}
                        </h3>
                        <p className="text-xs ft-muted inline-flex items-center gap-1 mt-1">
                          <MapPin className="w-3 h-3" />
                          <span>{d.location}</span>
                          <span>·</span>
                          <span>{entry.avgGsm} gsm</span>
                        </p>
                      </div>
                      <ArrowUpRight className="w-4 h-4 ft-muted group-hover:text-[var(--ink)] transition-colors shrink-0 mt-1" />
                    </div>

                    <ReadableStudioBio
                      profile={d}
                      locale={locale}
                      variant="directory"
                    />

                    <p className="text-[11px] text-[var(--signal-sage)] font-medium">{entry.reasonLine}</p>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ) : !ranked.featured ? (
        <div className="rounded-3xl ft-card p-14 text-center space-y-3">
          <p className="font-editorial text-2xl ft-secondary">
            {pick(locale, {
              en: 'No studios match that exact filter combination yet.',
              es: 'Aún no hay estudios con esa combinación de filtros.',
              zh: '当前筛选条件下暂无匹配工作室。',
            })}
          </p>
          <button
            type="button"
            onClick={() => {
              setDiscipline('all');
              setOnlyBespoke(false);
              setOnlyAiLinked(false);
            }}
            className="px-4 py-2 rounded-full ft-btn-primary text-xs cursor-pointer"
          >
            {pick(locale, { en: 'Reset Filters', es: 'Restablecer', zh: '重置筛选' })}
          </button>
        </div>
      ) : null}

      {/* 5. COMPACT STUDIO PRO & PATRONAGE BAR (Zero Essay Bloat!) */}
      {onOpenSupportModal && (
        <section className="rounded-3xl ft-card p-5 sm:p-7 border border-[var(--signal-sage)]/25 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 max-w-xl">
            <h3 className="font-editorial text-2xl font-medium">
              {pick(locale, {
                en: 'Calling Cards stay free forever. Upgrade to Studio Pro for white-label store embeds.',
                es: 'Tarjetas gratis para siempre. Sube a Studio Pro para widgets sin marca.',
                zh: '数字名片永久免费；需要独立站白标防退货组件与优先推荐时再升级 Studio Pro。',
              })}
            </h3>
            <p className="text-xs ft-muted">
              {pick(locale, {
                en: '$5/mo or $49/yr · Verified badge, white-label Shopify widget & 3× cloud look slots.',
                es: '$5/mes o $49/año · Insignia verificada, widget sin marca y 3× capacidad.',
                zh: '$5/月 或 $49/年 · 认证徽章、无品牌白标测码组件与 3 倍云端作品席位。',
              })}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenSupportModal('studio_pro')}
              className="px-4 py-2.5 rounded-full ft-btn-primary text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Award className="w-3.5 h-3.5" />
              <span>
                {pick(locale, {
                  en: 'Studio Pro ($5/mo)',
                  es: 'Studio Pro ($5/mes)',
                  zh: '开通 Studio Pro',
                })}
              </span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onOpenSupportModal('patron')}
              className="px-4 py-2.5 rounded-full ft-pill text-xs font-medium cursor-pointer"
            >
              {pick(locale, {
                en: 'Support ($5)',
                es: 'Donar ($5)',
                zh: '公益支持 ($5)',
              })}
            </button>
          </div>
        </section>
      )}

      {/* 6. QUIET NEWLY JOINED STUDIOS STRIP (Keeps 0-look accounts cleanly off the main gallery!) */}
      {ranked.emerging.length > 0 && (
        <section className="flex flex-wrap items-center gap-2.5 text-xs ft-muted">
          <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] uppercase tracking-wider">
            <ShieldCheck className="w-3.5 h-3.5 ft-muted" />
            <span>
              {pick(locale, {
                en: 'Newly Claimed Handles:',
                es: 'Estudios Recientes:',
                zh: '新入驻待发片工作室：',
              })}
            </span>
          </span>
          {ranked.emerging.slice(0, 8).map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => onSelectDesigner(d.handle)}
              className="px-3 py-1 rounded-full ft-pill font-mono-tech text-[10.5px] cursor-pointer inline-flex items-center gap-1"
            >
              <Globe className="w-3 h-3 opacity-60" />
              <span>@{d.handle}</span>
            </button>
          ))}
        </section>
      )}
        </>
      )}
    </div>
  );
};
