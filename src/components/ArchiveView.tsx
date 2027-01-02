import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  CloudRain,
  Copy,
  Download,
  FileJson,
  GitFork,
  Heart,
  Image as ImageIcon,
  Layers,
  Link2,
  Loader2,
  MessageCircle,
  Mic,
  Share2,
  Sparkles,
  Thermometer,
  Trash2,
  Upload,
} from 'lucide-react';
import { CREATOR_CONFIG } from '../config/creator';
import { pick } from '../data/i18n';
import { getLocalizedTitle } from '../data/lookLocalization';
import {
  CLIMATE_CITY_PRESETS,
  ClimateCondition,
  recommendClimateCapsule,
} from '../engine/climateStylist';
import { analyzeCapsuleCohesion } from '../engine/outfitComposer';
import { buildCapsuleLookbookShareBrief } from '../engine/garmentListingKit';
import { copyTextSafe, triggerPngDownload } from '../engine/nativeShare';
import { resolveArtDirectionVisual } from '../engine/visualDirector';
import { FashionDesign, Locale } from '../types/fashion';
import { GarmentImage } from './GarmentImage';
import type { SupportModalFocus } from './SupportProjectModal';

interface ArchiveViewProps {
  userDesigns: FashionDesign[];
  likedDesigns: FashionDesign[];
  catalogLooks?: FashionDesign[];
  authorHandle: string;
  locale: Locale;
  onOpenInStudio: (design: FashionDesign) => void;
  onOpenPoster: (design: FashionDesign) => void;
  onDeleteDesign: (id: string) => void;
  onCopyShareLink: (design: FashionDesign) => void;
  onImportShareInput: (input: string) => boolean;
  onExportBackup?: () => void;
  onImportBackupFile?: (file: File) => void;
  onOpenSupportModal?: (focus?: SupportModalFocus) => void;
  onGoCreate: () => void;
}

/**
 * V11 Borderless Capsule Wardrobe & Lookbook Composer:
 * True 3:4 full-length garment proportions, live Collection Cohesion Intelligence
 * (palette harmony, GSM climate span, wardrobe balance advice), and 1-click Line Sheet export.
 */
export const ArchiveView: React.FC<ArchiveViewProps> = ({
  userDesigns,
  likedDesigns,
  catalogLooks = [],
  authorHandle,
  locale,
  onOpenInStudio,
  onOpenPoster,
  onDeleteDesign,
  onCopyShareLink,
  onImportShareInput,
  onExportBackup,
  onImportBackupFile,
  onOpenSupportModal,
  onGoCreate,
}) => {
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState(false);
  const backupFileRef = useRef<HTMLInputElement | null>(null);
  const defaultLocalizedCapsuleTitle = pick(locale, {
    en: 'AW26 · Quiet Limestone Capsule',
    es: 'AW26 · Cápsula Caliza',
    zh: '2026 秋冬 · 静奢石灰岩胶囊系列',
  });
  const [customCapsuleTitle, setCustomCapsuleTitle] = useState<string | null>(null);
  const capsuleTitle = customCapsuleTitle ?? defaultLocalizedCapsuleTitle;
  const [copiedCapsuleMenu, setCopiedCapsuleMenu] = useState(false);
  const [selectedCapsuleIds, setSelectedCapsuleIds] = useState<string[]>([]);
  const [climateTempC, setClimateTempC] = useState<number>(14);
  const [climateCondition, setClimateCondition] = useState<ClimateCondition>('rain');
  const [climateActive, setClimateActive] = useState<boolean>(false);
  const [activeSubTab, setActiveSubTab] = useState<'capsule' | 'liked' | 'creations'>(
    'capsule',
  );
  const [exportingCapsule, setExportingCapsule] = useState(false);

  const allPool = useMemo(() => {
    const map = new Map<string, FashionDesign>();
    [...userDesigns, ...likedDesigns, ...catalogLooks].forEach((d) => map.set(d.id, d));
    return Array.from(map.values());
  }, [userDesigns, likedDesigns, catalogLooks]);

  const savedAndUserPool = useMemo(() => {
    const map = new Map<string, FashionDesign>();
    [...userDesigns, ...likedDesigns].forEach((d) => map.set(d.id, d));
    return Array.from(map.values());
  }, [userDesigns, likedDesigns]);

  const climateRec = useMemo(
    () => recommendClimateCapsule(allPool, climateTempC, climateCondition, locale, 4),
    [allPool, climateTempC, climateCondition, locale],
  );

  const capsuleLooks = useMemo(() => {
    if (selectedCapsuleIds.length > 0) {
      return allPool.filter((d) => selectedCapsuleIds.includes(d.id));
    }
    if (climateActive && climateRec.looks.length > 0) {
      return climateRec.looks;
    }
    if (savedAndUserPool.length > 0) {
      return savedAndUserPool.slice(0, 4);
    }
    return climateRec.looks;
  }, [allPool, savedAndUserPool, selectedCapsuleIds, climateActive, climateRec]);

  const cohesion = useMemo(
    () => analyzeCapsuleCohesion(capsuleLooks, locale),
    [capsuleLooks, locale],
  );

  const toggleCapsuleLook = (id: string) => {
    setSelectedCapsuleIds((prev) => {
      const base = prev.length > 0 ? prev : capsuleLooks.map((l) => l.id);
      return base.includes(id) ? base.filter((x) => x !== id) : [...base, id].slice(0, 6);
    });
  };

  const handleImport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!importText.trim()) return;
    const ok = onImportShareInput(importText.trim());
    if (ok) {
      setImportText('');
      setImportError(false);
    } else {
      setImportError(true);
    }
  };

  const handleExportCapsuleSheet = async () => {
    if (capsuleLooks.length === 0 || exportingCapsule) return;
    setExportingCapsule(true);
    try {
      const { renderCapsulePoster } = await import('../engine/posterRenderer');
      const dataUrl = await renderCapsulePoster(
        capsuleTitle.trim() || 'FASHION TALK CAPSULE',
        capsuleLooks,
        authorHandle || '@atelier_guest',
        locale,
      );
      triggerPngDownload(dataUrl, `fashion-talk-capsule-${capsuleLooks.length}-looks.png`);
    } finally {
      setExportingCapsule(false);
    }
  };

  const renderEditorialCard = (design: FashionDesign, allowDelete: boolean) => {
    const vis = resolveArtDirectionVisual(design);
    const title = getLocalizedTitle(design, locale);
    const inCapsule = capsuleLooks.some((c) => c.id === design.id);

    return (
      <article key={design.id} className="group flex flex-col space-y-3.5">
        <div
          onClick={() => onOpenInStudio(design)}
          className="relative aspect-[3/4] rounded-[6px] overflow-hidden bg-[#EAE5DC] editorial-print-shadow cursor-pointer transition-all duration-500 ease-out group-hover:-translate-y-1"
        >
          <GarmentImage
            src={vis.thumbnailUrl}
            fallbackSrc={vis.imageUrl}
            alt={title}
            label={title}
            primaryHex={design.dna.palette[0]?.hex}
            secondaryHex={design.dna.palette[1]?.hex}
            cssFilter={vis.cssFilter}
            className="w-full h-full object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.03]"
          />
          {vis.tintOpacity > 0 && (
            <div
              className="absolute inset-0 pointer-events-none mix-blend-soft-light"
              style={{ backgroundColor: vis.tintColor, opacity: vis.tintOpacity }}
            />
          )}

          <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
            <span className="px-2.5 py-1 rounded-full bg-[#FAF9F6]/90 backdrop-blur-md font-mono-tech text-[9.5px] text-[#141312]">
              {design.issueCode}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleCapsuleLook(design.id);
              }}
              className={`px-2.5 py-1 rounded-full backdrop-blur-md text-[10px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer ${
                inCapsule
                  ? 'bg-[#141312] text-white'
                  : 'bg-[#FAF9F6]/90 text-[#141312] hover:bg-[#141312] hover:text-white'
              }`}
            >
              {inCapsule && <Check className="w-3 h-3" />}
              <span>
                {inCapsule
                  ? pick(locale, { en: 'In Capsule', es: 'En Cápsula', zh: '已在系列' })
                  : pick(locale, { en: '+ Capsule', es: '+ Cápsula', zh: '+ 加入系列' })}
              </span>
            </button>
          </div>
        </div>

        <div className="space-y-2 px-0.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3
                onClick={() => onOpenInStudio(design)}
                className="font-editorial text-[21px] leading-snug hover:text-[var(--signal-vermilion)] transition-colors cursor-pointer truncate"
              >
                {title}
              </h3>
              <p className="text-xs ft-muted mt-0.5">
                {design.authorHandle} · {design.dna.fabrics[0]?.weightGsm ?? 220} gsm
              </p>
            </div>
            <div className="flex items-center gap-1 pt-1 shrink-0">
              {design.dna.palette.slice(0, 3).map((sw) => (
                <span
                  key={sw.hex}
                  className="w-3 h-3 rounded-full ring-1 ring-current/20"
                  style={{ backgroundColor: sw.hex }}
                />
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] ft-secondary">
            <button
              type="button"
              onClick={() => onOpenInStudio(design)}
              className="inline-flex items-center gap-1 text-[var(--ink)] hover:text-[var(--signal-vermilion)] font-medium cursor-pointer"
            >
              <GitFork className="w-3 h-3" />
              <span>{pick(locale, { en: 'Tailor in Atelier', es: 'Editar', zh: '进入工坊改款' })}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenPoster(design)}
              className="inline-flex items-center gap-1 hover:text-[var(--ink)] cursor-pointer"
            >
              <ImageIcon className="w-3 h-3" />
              <span>{pick(locale, { en: 'Poster', es: 'Póster', zh: '海报' })}</span>
            </button>
            <button
              type="button"
              onClick={() => onCopyShareLink(design)}
              className="inline-flex items-center gap-1 hover:text-[var(--ink)] cursor-pointer"
            >
              <Share2 className="w-3 h-3" />
              <span>{pick(locale, { en: 'Link', es: 'Enlace', zh: '链接' })}</span>
            </button>
            {allowDelete && (
              <button
                type="button"
                onClick={() => onDeleteDesign(design.id)}
                className="inline-flex items-center gap-1 ft-muted hover:text-[var(--signal-vermilion)] cursor-pointer ml-auto"
                aria-label="Delete draft"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-10 pt-8 pb-28 space-y-12 animate-page-enter">
      {/* 1. HEADER + IMPORT SHARE LINK */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
        <div className="lg:col-span-7 space-y-2.5">
          <h1
            className="font-editorial font-medium leading-[1.03] tracking-[-0.025em]"
            style={{ fontSize: 'clamp(2.2rem, 3.8vw, 3.35rem)' }}
          >
            {pick(locale, {
              en: 'Your Designs & Capsules.',
              es: 'Tus Diseños y Cápsulas.',
              zh: '我的改款与胶囊系列。',
            })}
          </h1>
          <p className="text-[13.5px] ft-secondary leading-relaxed max-w-[52ch]">
            {pick(locale, {
              en: 'Group 2–6 pieces to check palette harmony and export a clean Line Sheet.',
              es: 'Agrupa de 2 a 6 prendas para ver armonía de color y exportar tu colección.',
              zh: '挑选 2–6 件单品校验色系与克重搭配，一键导出系列合集图。',
            })}
          </p>
        </div>

        {/* Right: Zero-Friction Share Link Importer + Portable JSON Backup */}
        <div className="lg:col-span-5 space-y-2.5">
          <input
            ref={backupFileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f && onImportBackupFile) onImportBackupFile(f);
              e.target.value = '';
            }}
          />
          <form
            onSubmit={handleImport}
            className="p-4 rounded-2xl ft-card space-y-2.5"
          >
            <div className="flex items-center justify-between text-[10.5px] font-semibold uppercase tracking-wider ft-muted">
              <span className="inline-flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
                {pick(locale, {
                  en: 'Import Shared Look or Backup',
                  es: 'Importar Enlace o Backup',
                  zh: '导入分享链接 · 本地数据备份',
                })}
              </span>
            </div>
            <div className="flex items-center gap-2 rounded-full ft-wash px-3.5 py-1.5">
              <input
                type="text"
                value={importText}
                onChange={(e) => {
                  setImportText(e.target.value);
                  setImportError(false);
                }}
                placeholder={pick(locale, {
                  en: 'Paste fashiontalk.app/look/... or share code',
                  es: 'Pega un enlace /look/... o código',
                  zh: '粘贴 fashiontalk.app/look/... 链接或灵感编码',
                })}
                className="flex-1 bg-transparent text-xs placeholder:text-[var(--ink-muted)] focus:outline-none min-w-0"
              />
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-full ft-btn-primary text-[11px] font-medium cursor-pointer shrink-0"
              >
                {pick(locale, { en: 'Open', es: 'Abrir', zh: '导入' })}
              </button>
            </div>
            {importError && (
              <p className="text-[11px] text-[var(--signal-vermilion)] px-1">
                {pick(locale, {
                  en: 'Unrecognized link — paste a Fashion Talk look URL or share code.',
                  es: 'Enlace no válido.',
                  zh: '未识别的链接格式，请粘贴完整的 Fashion Talk 分享链接。',
                })}
              </p>
            )}
            {(onExportBackup || onImportBackupFile) && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {onExportBackup && (
                  <button
                    type="button"
                    onClick={onExportBackup}
                    className="px-3 py-1.5 rounded-full ft-pill text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileJson className="w-3.5 h-3.5" />
                    <span>
                      {pick(locale, {
                        en: 'Backup My Data (.json)',
                        es: 'Exportar Mis Datos (.json)',
                        zh: '导出我的数据备份 (.json)',
                      })}
                    </span>
                  </button>
                )}
                {onImportBackupFile && (
                  <button
                    type="button"
                    onClick={() => backupFileRef.current?.click()}
                    className="px-3 py-1.5 rounded-full ft-pill text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {pick(locale, {
                        en: 'Restore Backup',
                        es: 'Restaurar Backup',
                        zh: '恢复备份',
                      })}
                    </span>
                  </button>
                )}
              </div>
            )}
          </form>
        </div>
      </section>

      {/* 2. SOFT TONAL SUB-NAV */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center p-1 rounded-full ft-wash text-xs">
          {(
            [
              {
                id: 'capsule',
                icon: Layers,
                label: pick(locale, {
                  en: `Capsule Composer (${capsuleLooks.length})`,
                  es: `Compositor Cápsula (${capsuleLooks.length})`,
                  zh: `胶囊策展板 (${capsuleLooks.length})`,
                }),
              },
              {
                id: 'liked',
                icon: Sparkles,
                label: pick(locale, {
                  en: `Saved Pieces (${likedDesigns.length})`,
                  es: `Guardados (${likedDesigns.length})`,
                  zh: `收藏单品 (${likedDesigns.length})`,
                }),
              },
              {
                id: 'creations',
                icon: Mic,
                label: pick(locale, {
                  en: `My Voice Remixes (${userDesigns.length})`,
                  es: `Mis Versiones (${userDesigns.length})`,
                  zh: `我的口述改款 (${userDesigns.length})`,
                }),
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSubTab(tab.id)}
                className={`px-4 py-1.5 rounded-full inline-flex items-center gap-1.5 cursor-pointer ${
                  active ? 'ft-pill-active' : 'ft-secondary hover:text-[var(--ink)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onGoCreate}
          className="px-4 py-2 rounded-full ft-btn-primary text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Mic className="w-3.5 h-3.5" />
          <span>{pick(locale, { en: 'Voice-Design New Piece', es: 'Crear por Voz', zh: '口述设计新单品' })}</span>
        </button>
      </div>

      {/* 3. CAPSULE COMPOSER VIEW */}
      {activeSubTab === 'capsule' && (
        <section className="space-y-8">
          {/* V2.0 Weather & Climate GSM Capsule Hook */}
          <div className="rounded-3xl ft-card p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Thermometer className="w-4 h-4 text-[var(--signal-vermilion)]" />
                <span className="font-mono-tech text-[11px] uppercase tracking-[0.14em] ft-muted">
                  {pick(locale, {
                    en: 'CLIMATE & WEATHER GSM CAPSULE STYLIST',
                    es: 'ESTILISTA CÁPSULA POR CLIMA Y GRAMAJE GSM',
                    zh: '城市温度与天气克重（GSM）智能胶囊配装',
                  })}
                </span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full ft-wash text-[11px] font-medium text-[var(--signal-sage)]">
                {climateRec.comfortScore}%{' '}
                {pick(locale, {
                  en: `Thermal Match (${climateRec.targetGsmRange[0]}–${climateRec.targetGsmRange[1]}g)`,
                  es: `Confort (${climateRec.targetGsmRange[0]}–${climateRec.targetGsmRange[1]}g)`,
                  zh: `体感匹配 (${climateRec.targetGsmRange[0]}–${climateRec.targetGsmRange[1]}g)`,
                })}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {CLIMATE_CITY_PRESETS.map((city) => {
                const isSelected =
                  climateTempC === city.tempC && climateCondition === city.condition;
                return (
                  <button
                    key={city.id}
                    type="button"
                    onClick={() => {
                      setClimateTempC(city.tempC);
                      setClimateCondition(city.condition);
                      setClimateActive(true);
                      const rec = recommendClimateCapsule(
                        allPool,
                        city.tempC,
                        city.condition,
                        locale,
                        4,
                      );
                      setSelectedCapsuleIds(rec.looks.map((l) => l.id));
                      setCustomCapsuleTitle(rec.suggestedTitle);
                    }}
                    className={`px-3.5 py-1.5 rounded-full text-xs inline-flex items-center gap-1.5 cursor-pointer ${
                      isSelected ? 'ft-pill-active' : 'ft-pill'
                    }`}
                  >
                    {city.condition === 'rain' && <CloudRain className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />}
                    <span>
                      {pick(locale, { en: city.cityEn, es: city.cityEs, zh: city.cityZh })}
                    </span>
                  </button>
                );
              })}

              <div className="flex items-center gap-2.5 ml-auto min-w-[210px]">
                <span className="font-mono-tech text-xs font-medium shrink-0">
                  {climateTempC}°C
                </span>
                <input
                  type="range"
                  min={-4}
                  max={34}
                  value={climateTempC}
                  onChange={(e) => {
                    const nextTemp = Number(e.target.value);
                    setClimateTempC(nextTemp);
                    setClimateActive(true);
                    const rec = recommendClimateCapsule(
                      allPool,
                      nextTemp,
                      climateCondition,
                      locale,
                      4,
                    );
                    setSelectedCapsuleIds(rec.looks.map((l) => l.id));
                    setCustomCapsuleTitle(rec.suggestedTitle);
                  }}
                  aria-label="Target city temperature"
                  className="atelier-slider flex-1"
                />
              </div>
            </div>

            <p className="text-xs ft-secondary leading-relaxed">{climateRec.rationale}</p>
          </div>

          {allPool.length === 0 ? (
            <div className="rounded-3xl ft-card p-12 text-center space-y-4">
              <p className="font-editorial text-3xl">
                {pick(locale, {
                  en: 'Your Capsule Board is ready for its first silhouette.',
                  es: 'Tu tablero cápsula espera su primera silueta.',
                  zh: '你的胶囊策展板正等待第一件灵魂单品。',
                })}
              </p>
              <p className="text-xs ft-secondary max-w-md mx-auto leading-relaxed">
                {pick(locale, {
                  en: 'Heart any editorial piece or voice-tailor your own design in the Atelier to start analyzing palette cohesion and exporting line sheets.',
                  es: 'Guarda cualquier pieza o diseña por voz en el Atelier.',
                  zh: '在工坊画册中收藏心仪单品或口述改款，即可在这里自动分析色系与温域搭配。',
                })}
              </p>
              <button
                type="button"
                onClick={onGoCreate}
                className="px-5 py-2.5 rounded-full ft-btn-primary text-xs font-medium cursor-pointer"
              >
                {pick(locale, { en: 'Explore Atelier', es: 'Explorar Atelier', zh: '前往工坊画册' })}
              </button>
            </div>
          ) : (
            <>
              {/* Live Capsule Cohesion Intelligence Header Card */}
              <div className="rounded-3xl ft-card p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-7 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-3 py-1 rounded-full ft-wash text-[var(--signal-sage)] text-[11px] font-medium">
                      {cohesion.cohesionScore}%{' '}
                      {pick(locale, { en: 'Collection Cohesion', es: 'Cohesión', zh: '系列和谐度' })}
                    </span>
                    <span className="px-3 py-1 rounded-full ft-wash ft-secondary text-[11px]">
                      {cohesion.seasonVerdict}
                    </span>
                  </div>

                  <input
                    type="text"
                    value={capsuleTitle}
                    onChange={(e) => setCustomCapsuleTitle(e.target.value)}
                    aria-label="Capsule collection title"
                    className="w-full bg-transparent font-editorial text-3xl sm:text-4xl font-medium focus:outline-none border-b border-transparent focus:border-[var(--pill-active-ring)] pb-1"
                  />

                  <p className="text-xs sm:text-[13px] ft-secondary leading-relaxed">
                    {cohesion.balanceAdvice}
                  </p>
                </div>

                <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col items-start lg:items-end justify-between gap-4">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tech text-[10px] uppercase tracking-wider ft-muted">
                      {pick(locale, { en: 'Capsule Palette', es: 'Paleta', zh: '系列主色卡' })}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {cohesion.dominantHexes.map((hex) => (
                        <span
                          key={hex}
                          className="w-5 h-5 rounded-full ring-1 ring-current/20"
                          style={{ backgroundColor: hex }}
                          title={hex}
                        />
                      ))}
                    </div>
                  </div>

                  {(() => {
                    const origin =
                      typeof window !== 'undefined' && window.location.origin.startsWith('http')
                        ? window.location.origin
                        : CREATOR_CONFIG.canonicalOrigin;
                    const shareBrief = buildCapsuleLookbookShareBrief({
                      title: capsuleTitle,
                      looks: capsuleLooks,
                      cohesionScore: cohesion.cohesionScore,
                      seasonVerdict: cohesion.seasonVerdict,
                      locale,
                      siteOrigin: origin,
                    });
                    return (
                      <div className="flex flex-wrap items-center lg:justify-end gap-2">
                        <a
                          href={shareBrief.whatsappUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="px-4 py-2.5 rounded-full bg-[#1E7E48] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>
                            {pick(locale, {
                              en: 'Send Capsule to WhatsApp',
                              es: 'Enviar a WhatsApp',
                              zh: '发胶囊清单到 WhatsApp',
                            })}
                          </span>
                        </a>

                        <button
                          type="button"
                          onClick={async () => {
                            if (await copyTextSafe(shareBrief.briefText)) {
                              setCopiedCapsuleMenu(true);
                              window.setTimeout(() => setCopiedCapsuleMenu(false), 2000);
                            }
                          }}
                          className="px-4 py-2.5 rounded-full ft-pill text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {copiedCapsuleMenu ? (
                            <Check className="w-3.5 h-3.5 text-[var(--signal-sage)]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {copiedCapsuleMenu
                              ? pick(locale, { en: 'Menu Copied ✓', es: 'Menú Copiado ✓', zh: '系列清单已复制 ✓' })
                              : pick(locale, { en: 'Copy Capsule Menu', es: 'Copiar Lista', zh: '复制系列穿搭清单' })}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleExportCapsuleSheet()}
                          disabled={exportingCapsule || capsuleLooks.length === 0}
                          className="px-4 py-2.5 rounded-full ft-btn-primary disabled:opacity-40 text-xs font-medium inline-flex items-center gap-2 cursor-pointer"
                        >
                          {exportingCapsule ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Download className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {pick(locale, {
                              en: `Export ${capsuleLooks.length}-Look PNG`,
                              es: `PNG (${capsuleLooks.length} Looks)`,
                              zh: `导出 ${capsuleLooks.length} 套长图 PNG`,
                            })}
                          </span>
                        </button>
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* Active Capsule 3:4 Lookbook Grid */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 sm:gap-8">
                {capsuleLooks.map((design) => renderEditorialCard(design, false))}
              </div>
            </>
          )}
        </section>
      )}

      {/* 4. SAVED PIECES GRID */}
      {activeSubTab === 'liked' && (
        <section>
          {likedDesigns.length === 0 ? (
            <div className="rounded-3xl ft-card p-12 text-center space-y-3">
              <p className="font-editorial text-2xl">
                {pick(locale, { en: 'No saved pieces yet.', es: 'Aún no hay piezas guardadas.', zh: '还没有收藏单品。' })}
              </p>
              <button
                type="button"
                onClick={onGoCreate}
                className="px-4 py-2 rounded-full ft-btn-primary text-xs cursor-pointer"
              >
                {pick(locale, { en: 'Browse Atelier', es: 'Ver Atelier', zh: '浏览工坊画册' })}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
              {likedDesigns.map((d) => renderEditorialCard(d, false))}
            </div>
          )}
        </section>
      )}

      {/* 5. MY VOICE REMIXES GRID */}
      {activeSubTab === 'creations' && (
        <section>
          {userDesigns.length === 0 ? (
            <div className="rounded-3xl ft-card p-12 text-center space-y-3">
              <p className="font-editorial text-2xl">
                {pick(locale, {
                  en: 'Speak your first garment modification in the Atelier.',
                  es: 'Habla tu primera modificación en el Atelier.',
                  zh: '回到工坊画册，说出你的第一件改款设计。',
                })}
              </p>
              <button
                type="button"
                onClick={onGoCreate}
                className="px-4 py-2 rounded-full ft-btn-primary text-xs cursor-pointer"
              >
                {pick(locale, { en: 'Open Atelier', es: 'Abrir Atelier', zh: '打开工坊' })}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
              {userDesigns.map((d) => renderEditorialCard(d, true))}
            </div>
          )}
        </section>
      )}

      {/* 6. OPEN PUBLIC-GOOD MAKER FOOTER (@jayson_de_mars Global Links) */}
      <footer className="pt-8 border-t border-[var(--whisper-line)] flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs ft-secondary">
        <div>
          <p className="text-[var(--ink)] font-medium">
            {pick(locale, {
              en: `Built in public with web coding by ${CREATOR_CONFIG.creatorName}`,
              es: `Creado en público con web coding por ${CREATOR_CONFIG.creatorName}`,
              zh: `由 ${CREATOR_CONFIG.creatorName} 用 Web Coding 打造的开源时尚公益平台`,
            })}
          </p>
          <p className="text-[11.5px] ft-muted mt-0.5">
            {pick(locale, {
              en: 'Zero platform AI markup · Open fit physics · Independent designer calling cards.',
              es: 'Cero sobrecoste de IA · Física de ajuste abierta · Estudios independientes.',
              zh: '零平台算力加价 · 开放身形拟合引擎 · 服务全球独立设计师。',
            })}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          {onOpenSupportModal && (
            <button
              type="button"
              onClick={() => onOpenSupportModal('patron')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full ft-pill-active text-[11.5px] text-[var(--signal-vermilion)] cursor-pointer"
            >
              <Heart className="w-3 h-3 fill-current" />
              <span>
                {pick(locale, {
                  en: 'Support ($5) · Studio Pro',
                  es: 'Apoyar ($5) · Studio Pro',
                  zh: '公益支持 ($5) · Studio Pro',
                })}
              </span>
            </button>
          )}
          {CREATOR_CONFIG.links.map((link) => (
            <a
              key={link.id}
              href={link.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full ft-pill text-[11px]"
            >
              <span>
                {pick(locale, { en: link.labelEn, es: link.labelEs, zh: link.label })}
              </span>
              <ArrowUpRight className="w-3 h-3 opacity-60" />
            </a>
          ))}
        </div>
      </footer>
    </div>
  );
};
