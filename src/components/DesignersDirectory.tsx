import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Building2,
  Check,
  CheckCircle2,
  CloudUpload,
  Copy,
  Globe,
  Loader2,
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
import { getLocalizedDesignerBio, getLocalizedTitle } from '../data/lookLocalization';
import {
  buildSampleRoomRfqBrief,
  matchSampleRoomsForGarment,
  SampleRoomRegion,
  VerifiedSampleRoom,
} from '../data/sampleRooms';
import { checkHandleAvailabilityInConvex } from '../engine/convexBridge';
import { buildProductionCutSheet } from '../engine/cutSheetEngine';
import { formatHeight } from '../engine/fitPhysics';
import {
  rankRecommendedStudios,
  StudioDisciplineFilter,
} from '../engine/studioRecommender';
import { toThumbnailUrl } from '../engine/swrCache';
import { resolveArtDirectionVisual } from '../engine/visualDirector';
import { GarmentImage } from './GarmentImage';
import {
  AuthSessionState,
  DesignerDirectoryEntry,
  FashionDesign,
  HandleAvailabilityResult,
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
}) => {
  const [studioQuery, setStudioQuery] = useState('');
  const [discipline, setDiscipline] = useState<StudioDisciplineFilter>('all');
  const [onlyBespoke, setOnlyBespoke] = useState(false);
  const [onlyAiLinked, setOnlyAiLinked] = useState(false);

  // V2.5 Directory Mode: Design Studios | Verified Patternmakers & Low-MOQ Sample Rooms
  const [directoryTab, setDirectoryTab] = useState<'studios' | 'sample-rooms'>('studios');
  const [sampleRegion, setSampleRegion] = useState<SampleRoomRegion | 'all'>('all');
  const [sampleMoq, setSampleMoq] = useState<number>(10);
  const [copiedRoomId, setCopiedRoomId] = useState<string | null>(null);

  // Instant Studio Link Availability Checker right on the Studios page
  const [probeHandle, setProbeHandle] = useState('');
  const [probing, setProbing] = useState(false);
  const [probeResult, setProbeResult] = useState<HandleAvailabilityResult | null>(null);

  useEffect(() => {
    const clean = probeHandle.trim();
    if (!clean) {
      setProbeResult(null);
      setProbing(false);
      return;
    }
    let cancelled = false;
    setProbing(true);
    const timer = window.setTimeout(() => {
      checkHandleAvailabilityInConvex(clean, sessionToken)
        .then((res) => {
          if (!cancelled) setProbeResult(res);
        })
        .catch(() => {
          if (!cancelled) setProbeResult(null);
        })
        .finally(() => {
          if (!cancelled) setProbing(false);
        });
    }, 280);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [probeHandle, sessionToken]);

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
    <div className="max-w-[1380px] mx-auto px-5 sm:px-10 py-10 sm:py-14 space-y-16 animate-page-enter">
      {/* 1. EDITORIAL MASTHEAD + INSTANT STUDIO LINK CHECKER */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
        <div className="lg:col-span-7 space-y-4">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] ft-muted">
            {pick(locale, {
              en: `Matched for ${heightLabel} · Independent Studio Network`,
              es: `Curado para ${heightLabel} · Red de Estudios`,
              zh: `按你的身形（${heightLabel}）推荐 · 独立工作室数字名片网络`,
            })}
          </p>
          <h1
            className="font-couture font-medium leading-[1.04] tracking-[-0.024em] text-balance"
            style={{ fontSize: 'clamp(2.25rem, 4.1vw, 3.55rem)' }}
          >
            {pick(locale, {
              en: 'Independent ateliers matched to your proportions & taste.',
              es: 'Ateliers independientes alineados con tu estilo y proporciones.',
              zh: '真正懂你身形与审美的独立工作室推荐。',
            })}
          </h1>
          <p className="text-[13.5px] ft-secondary leading-[1.7] max-w-[58ch]">
            {pick(locale, {
              en: 'Every studio below is ranked live by how naturally its silhouettes fit your frame and saved pieces — connecting real studio lookbooks, custom alterations, and 1-line store embeds.',
              es: 'Cada estudio se ordena en vivo según cómo encajan sus siluetas con tu altura y piezas guardadas.',
              zh: '这里的每一家工作室都根据你的身高比例与收藏偏好实时排序：打通上游实拍/个人 AI 创作、专属子域名名片、以及下游定制改款与独立站防退货组件。',
            })}
          </p>
        </div>

        {/* Right: Instant Live Handle Checker + Direct Studio Actions */}
        <div className="lg:col-span-5 space-y-3">
          <div className="p-4 rounded-2xl ft-card space-y-2.5">
            <div className="flex items-center justify-between text-[10.5px] font-mono-tech uppercase tracking-wider ft-muted">
              <span>
                {pick(locale, {
                  en: 'TEST YOUR STUDIO LINK LIVE',
                  es: 'PRUEBA TU ENLACE DE ESTUDIO',
                  zh: '实时测试你心仪的工作室域名',
                })}
              </span>
              <span className="text-[var(--signal-sage)]">
                {pick(locale, { en: '90d Protection', es: 'Protección 90d', zh: '90天防抢注保护' })}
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

            {(probing || probeResult) && (
              <div className="flex items-center gap-1.5 text-[11px] px-1">
                {probing ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin ft-muted" />
                    <span className="ft-muted">Checking…</span>
                  </>
                ) : probeResult?.available ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-[var(--signal-sage)]" />
                    <span className="text-[var(--signal-sage)]">
                      {probeResult.normalized}.fashiontalk.app{' '}
                      {pick(locale, { en: 'is available!', es: 'está disponible.', zh: '尚未被占用，可立即领取！' })}
                    </span>
                  </>
                ) : probeResult ? (
                  <>
                    <AlertCircle className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
                    <span className="text-[var(--signal-vermilion)]">
                      {probeResult.status === 'taken'
                        ? pick(locale, {
                            en: `@${probeResult.normalized} is already claimed.`,
                            es: `@${probeResult.normalized} ya está ocupado.`,
                            zh: `@${probeResult.normalized} 已被占用。`,
                          })
                        : probeResult.reason}
                    </span>
                  </>
                ) : null}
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

      {/* 1.5 V2.5 DIRECTORY MODE SWITCHER: DESIGN STUDIOS vs VERIFIED LOW-MOQ SAMPLE ROOMS */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 rounded-full ft-wash text-xs font-medium">
          <button
            type="button"
            onClick={() => setDirectoryTab('studios')}
            className={`px-4 py-2 rounded-full inline-flex items-center gap-1.5 cursor-pointer ${
              directoryTab === 'studios' ? 'ft-pill-active' : 'ft-secondary hover:text-[var(--ink)]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
            <span>
              {pick(locale, {
                en: 'Independent Design Studios',
                es: 'Estudios de Diseño',
                zh: '独立设计工作室名录',
              })}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setDirectoryTab('sample-rooms')}
            className={`px-4 py-2 rounded-full inline-flex items-center gap-1.5 cursor-pointer ${
              directoryTab === 'sample-rooms'
                ? 'ft-pill-active'
                : 'ft-secondary hover:text-[var(--ink)]'
            }`}
          >
            <Building2 className="w-3.5 h-3.5 text-[var(--signal-sage)]" />
            <span>
              {pick(locale, {
                en: 'Patternmakers & Sample Rooms (MOQ 1–30)',
                es: 'Patronistas y Talleres (MOQ 1–30)',
                zh: '打版师与小单快反样衣房（1–30 件起订）',
              })}
            </span>
          </button>
        </div>
      </div>

      {directoryTab === 'sample-rooms' ? (
        <section className="space-y-6 animate-page-enter">
          <div className="rounded-3xl ft-card p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-1.5 max-w-2xl">
              <p className="font-mono-tech text-[10.5px] uppercase tracking-[0.16em] text-[var(--signal-sage)]">
                {pick(locale, {
                  en: 'VERIFIED LOW-MOQ SUPPLY CHAIN · CLO3D / .DXF / GERBER READY',
                  es: 'CADENA DE SUMINISTRO DE BAJO MÍNIMO · CLO3D / .DXF',
                  zh: '认证低起订量打版与样衣网络 · 直连 XS–XL 推码工艺单',
                })}
              </p>
              <h2 className="font-editorial text-3xl font-medium">
                {pick(locale, {
                  en: 'Turn any Garment DNA spec into a physical 1st sample.',
                  es: 'Convierte cualquier diseño en una muestra física real.',
                  zh: '从数字版型到实物头样：1 件起做的全球独立样衣房名录。',
                })}
              </h2>
              <p className="text-xs ft-secondary leading-relaxed">
                {pick(locale, {
                  en: 'Ranked by fabric GSM compatibility and minimum order quantity. Click "Copy RFQ Brief" on any atelier to bundle your active piece’s XS–XL graded spec & yardage.',
                  es: 'Ordenados por gramaje GSM y pedido mínimo. Copia la solicitud RFQ con medidas XS–XL en un toque.',
                  zh: '按面料克重专长与起订量实时匹配，点击「复制打版询价单」即可把 XS–XL 全码尺寸表与单耗打包发送。',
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

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setOnlyBespoke((v) => !v)}
              className={`px-3.5 py-2 rounded-full text-xs inline-flex items-center gap-1.5 cursor-pointer ${
                onlyBespoke ? 'ft-pill-active' : 'ft-pill'
              }`}
            >
              <Scissors className="w-3 h-3 text-[var(--signal-sage)]" />
              <span>{pick(locale, { en: 'Open for Custom Orders', es: 'Encargos Abiertos', zh: '接受定制改款' })}</span>
            </button>

            <button
              type="button"
              onClick={() => setOnlyAiLinked((v) => !v)}
              className={`px-3.5 py-2 rounded-full text-xs inline-flex items-center gap-1.5 cursor-pointer ${
                onlyAiLinked ? 'ft-pill-active' : 'ft-pill'
              }`}
            >
              <Sparkles className="w-3 h-3 text-[var(--signal-vermilion)]" />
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

            <p className="text-sm ft-secondary leading-relaxed">
              {getLocalizedDesignerBio(ranked.featured.designer, locale)}
            </p>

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
              const bio = getLocalizedDesignerBio(d, locale);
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

                    <p className="text-xs ft-secondary line-clamp-2 leading-relaxed">{bio}</p>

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

      {/* 5. UPSTREAM -> MONOGRAPH -> DOWNSTREAM ECOSYSTEM FLOW (Real Workflow, Zero Fluff!) */}
      <section className="rounded-3xl ft-wash p-7 sm:p-10 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.2em] ft-muted">
              HOW THE ATELIER ECOSYSTEM WORKS
            </p>
            <h2 className="font-editorial text-3xl font-medium">
              {pick(locale, {
                en: 'From studio shoot to zero-return fitting.',
                es: 'De la fotografía de estudio al ajuste sin devoluciones.',
                zh: '上下游闭环：从工作室实拍到零退货定制成交。',
              })}
            </h2>
          </div>
          <span className="font-mono-tech text-[10.5px] text-[var(--signal-sage)]">
            $0 PLATFORM AI TOKEN BURN
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="p-6 rounded-2xl ft-card space-y-3">
            <p className="font-mono-tech text-[10px] text-[var(--signal-vermilion)]">01 · UPSTREAM SOURCE</p>
            <h3 className="font-editorial text-2xl font-medium">
              {pick(locale, {
                en: 'Real Lookbooks & Your Own AI',
                es: 'Lookbooks Reales y Tu Propia IA',
                zh: '真实实拍 + 创作者自带 AI',
              })}
            </h3>
            <p className="text-xs ft-secondary leading-relaxed">
              {pick(locale, {
                en: 'Upload studio photography (auto-compressed WebP + instant pigment swatches) or publish directly from Claude, ChatGPT, or Midjourney with clear source provenance.',
                es: 'Sube fotografía real (WebP automático + paleta) o publica desde Claude, ChatGPT o Midjourney con procedencia clara.',
                zh: '支持上传实拍成片（端侧自动压图与色盘提取），或连接你的 Claude / ChatGPT 直接发片，每件作品均透明标注图片来源。',
              })}
            </p>
            <button
              type="button"
              onClick={onOpenUploadModal}
              className="text-xs font-medium hover:text-[var(--signal-vermilion)] inline-flex items-center gap-1 cursor-pointer"
            >
              <span>{pick(locale, { en: 'Upload a piece →', es: 'Subir una prenda →', zh: '立即上传作品 →' })}</span>
            </button>
          </div>

          <div className="p-6 rounded-2xl ft-card space-y-3">
            <p className="font-mono-tech text-[10px] text-[var(--signal-vermilion)]">02 · LIVING MONOGRAPH</p>
            <h3 className="font-editorial text-2xl font-medium">
              {pick(locale, {
                en: 'Editable Studio Calling Card',
                es: 'Tarjeta de Estudio Editable',
                zh: '可改名防抢注的数字名片',
              })}
            </h3>
            <p className="text-xs ft-secondary leading-relaxed">
              {pick(locale, {
                en: 'Claim <handle>.fashiontalk.app with live duplicate checks, 90-day rename protection, audible voice notes, and automatic remix credit chains.',
                es: 'Reclama <handle>.fashiontalk.app con verificación en vivo, protección de 90 días y notas de voz.',
                zh: '免费拥有专属子域名名片、实时改名查重与 90 天旧链保护跳转，让每次二创改款都自动回链至原作者。',
              })}
            </p>
            <button
              type="button"
              onClick={() =>
                authSession ? onSelectDesigner(authSession.user.handle) : onOpenAuthModal()
              }
              className="text-xs font-medium hover:text-[var(--signal-vermilion)] inline-flex items-center gap-1 cursor-pointer"
            >
              <span>
                {authSession
                  ? pick(locale, { en: 'Open my studio →', es: 'Abrir mi estudio →', zh: '打开我的名片 →' })
                  : pick(locale, { en: 'Claim studio link →', es: 'Reclamar enlace →', zh: '领取我的名片 →' })}
              </span>
            </button>
          </div>

          <div className="p-6 rounded-2xl ft-card space-y-3">
            <p className="font-mono-tech text-[10px] text-[var(--signal-vermilion)]">03 · DOWNSTREAM CONVERSION</p>
            <h3 className="font-editorial text-2xl font-medium">
              {pick(locale, {
                en: 'Store Fit Embeds & Bespoke Tickets',
                es: 'Widgets de Tienda y Encargos',
                zh: '独立站防退货组件与定制工单',
              })}
            </h3>
            <p className="text-xs ft-secondary leading-relaxed">
              {pick(locale, {
                en: 'Embed a 1-line Fit Stylist onto Shopify or Webflow so shoppers verify height proportions before buying — turning sizing mismatches into bespoke studio orders.',
                es: 'Inserta nuestro Estilista en Shopify o Webflow para que los clientes verifiquen altura antes de comprar.',
                zh: '一行代码把试穿物理挂到 Shopify / Webflow 商品页，把原本会退货的尺码落差直接转化为工作室高溢价改款单。',
              })}
            </p>
            <button
              type="button"
              onClick={onOpenMcpHub}
              className="text-xs font-medium hover:text-[var(--signal-vermilion)] inline-flex items-center gap-1 cursor-pointer"
            >
              <span>{pick(locale, { en: 'Connect your AI →', es: 'Conectar tu IA →', zh: '一键连接我的 AI →' })}</span>
            </button>
          </div>
        </div>
      </section>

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
