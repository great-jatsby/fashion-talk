import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Heart,
  Loader2,
  Play,
  Plus,
  Search,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CREATOR_CONFIG } from '../config/creator';
import {
  EDITORIAL_ISSUES,
  EditorialIssueId,
  filterLooksByEditorialIssue,
  getEditorialIssueById,
  localizeEditorialIssue,
} from '../data/editorialIssues';
import { pick } from '../data/i18n';
import { getLocalizedTitle } from '../data/lookLocalization';
import type { StudioCardPreviewDraft } from '../engine/cardPreviewCodec';
import { cmToFeetInches, evaluateGarmentFit, FitEvaluationResult } from '../engine/fitPhysics';
import { prefetchChunk } from '../engine/instantPrefetch';
import type { OmniboxLiveEvaluation } from '../engine/omniboxAssistant';
import type { QuickstartTab } from '../engine/routeResolver';
import { getDesignSearchHaystack } from '../engine/searchHaystack';
import type { BestieDuelSpec, StoreFitSpec } from '../engine/urlSpecCodecs';
import { preloadImageUrl } from '../engine/swrCache';
import { runAtelierViewTransition } from '../engine/viewTransition';
import { resolveArtDirectionVisual } from '../engine/visualDirector';
import { useVoicePlayback } from '../hooks/useVoicePlayback';
import {
  BYOKConfig,
  FashionDesign,
  GarmentDNA,
  Locale,
  StudioBackdrop,
  UserFitProfile,
} from '../types/fashion';
import { AiCoutureShowcase } from './AiCoutureShowcase';
import { CapsuleTriptychIcon, TailorRuleIcon } from './AtelierIcons';
import { GarmentImage } from './GarmentImage';
import type { PhotoCreationPayload } from './NewDesignModal';
import type { SupportModalFocus } from './SupportProjectModal';

let cachedOmniboxAssistantMod: typeof import('../engine/omniboxAssistant') | null = null;
let omniboxAssistantLoadPromise: Promise<typeof import('../engine/omniboxAssistant')> | null = null;

function ensureOmniboxAssistantLoaded(): Promise<typeof import('../engine/omniboxAssistant')> {
  if (cachedOmniboxAssistantMod) return Promise.resolve(cachedOmniboxAssistantMod);
  if (!omniboxAssistantLoadPromise) {
    omniboxAssistantLoadPromise = import('../engine/omniboxAssistant').then((mod) => {
      cachedOmniboxAssistantMod = mod;
      return mod;
    });
  }
  return omniboxAssistantLoadPromise;
}

// Lazy-split Mode B Studio Workbench & secondary modals so Explore first paint is ultra-fast!
const StudioWorkbench = lazy(() =>
  import('./StudioWorkbench').then((m) => ({ default: m.StudioWorkbench })),
);
const AiPlaybookModal = lazy(() =>
  import('./AiPlaybookModal').then((m) => ({ default: m.AiPlaybookModal })),
);
const NewDesignModal = lazy(() =>
  import('./NewDesignModal').then((m) => ({ default: m.NewDesignModal })),
);

const CATEGORY_FILTERS = [
  { id: 'all', en: 'All', es: 'Todo', zh: '全部' },
  { id: 'outerwear', en: 'Coats & Trenches', es: 'Abrigos', zh: '大衣与风衣' },
  { id: 'dress', en: 'Dresses', es: 'Vestidos', zh: '连衣裙' },
  { id: 'tailoring', en: 'Blazers & Shirts', es: 'Blazers y Camisas', zh: '西装与衬衫' },
  { id: 'casual', en: 'Knits & Jackets', es: 'Punto y Chaquetas', zh: '针织与夹克' },
] as const;

function matchesCategoryFilter(design: FashionDesign, catId: string): boolean {
  if (catId === 'all') return true;
  const c = design.dna.category;
  if (catId === 'outerwear') return c === 'trench' || c === 'coat';
  if (catId === 'dress') return c === 'dress';
  if (catId === 'tailoring') return c === 'blazer' || c === 'shirt' || c === 'vest';
  if (catId === 'casual') return c === 'jacket' || c === 'hoodie';
  return true;
}

const designLineCache = new WeakMap<
  FashionDesign,
  { dnaRef: GarmentDNA; byLocale: Partial<Record<Locale, string>> }
>();

function summarizeDesignPointLine(design: FashionDesign, locale: Locale): string {
  const hit = designLineCache.get(design);
  if (hit && hit.dnaRef === design.dna && hit.byLocale[locale]) {
    return hit.byLocale[locale]!;
  }
  const fab = design.dna.fabrics[0];
  const fabName = fab ? (locale === 'zh' ? fab.name : fab.nameEn) : design.dna.primaryTexture;
  const gsm = fab?.weightGsm ?? 220;
  const collarMap: Record<string, { en: string; es: string; zh: string }> = {
    mandarin: { en: 'Mandarin collar', es: 'Cuello Mao', zh: '宋代立领' },
    lapel: { en: 'Tailored lapel', es: 'Solapa sastre', zh: '雕塑驳领' },
    asymmetric: { en: 'Asymmetric neck', es: 'Escote asimétrico', zh: '不对称领口' },
    hooded: { en: 'Sculpted hood', es: 'Capucha estructurada', zh: '立体连帽' },
    funnel: { en: 'Funnel collar', es: 'Cuello embudo', zh: '高漏斗领' },
    'v-neck': { en: 'V-neck cut', es: 'Escote en V', zh: '利落 V 领' },
    crew: { en: 'Clean crew neck', es: 'Cuello redondo', zh: '极简圆领' },
  };
  const collarText = pick(locale, collarMap[design.dna.collar] ?? collarMap.lapel);
  const formatted = `${collarText} · ${fabName} (${gsm}g)`;
  if (hit && hit.dnaRef === design.dna) {
    hit.byLocale[locale] = formatted;
  } else {
    designLineCache.set(design, { dnaRef: design.dna, byLocale: { [locale]: formatted } });
  }
  return formatted;
}

interface GalleryPieceCardProps {
  item: FashionDesign;
  liked: boolean;
  locale: Locale;
  fitHeightCm: number;
  fitBuild: UserFitProfile['build'];
  fitPref: UserFitProfile['fitPref'];
  fitUnit: UserFitProfile['unit'];
  onOpenLook: (look: FashionDesign) => void;
  onToggleLike: (look: FashionDesign) => void;
  onOpenDesignerCard: (handle: string) => void;
}

const GalleryPieceCard = React.memo<GalleryPieceCardProps>(
  ({
    item,
    liked,
    locale,
    fitHeightCm,
    fitBuild,
    fitPref,
    fitUnit,
    onOpenLook,
    onToggleLike,
    onOpenDesignerCard,
  }) => {
    const vis = resolveArtDirectionVisual(item);
    const title = getLocalizedTitle(item, locale);
    const designLine = summarizeDesignPointLine(item, locale);
    const itemFit = evaluateGarmentFit(
      item,
      { heightCm: fitHeightCm, build: fitBuild, fitPref, unit: fitUnit },
      locale,
    );
    return (
      <article
        onPointerEnter={() => {
          preloadImageUrl(vis.imageUrl);
          prefetchChunk('studio-workbench');
        }}
        onClick={() => onOpenLook(item)}
        className="ft-gallery-card group cursor-pointer flex flex-col space-y-3"
      >
        <div className="relative aspect-[3/4] rounded-[8px] overflow-hidden ft-wash transition-all duration-500 ease-out group-hover:-translate-y-1 shadow-[0_14px_36px_-22px_rgba(17,17,17,0.18)]">
          <GarmentImage
            src={vis.thumbnailUrl}
            fallbackSrc={vis.imageUrl}
            alt={title}
            label={title}
            primaryHex={item.dna.palette[0]?.hex}
            secondaryHex={item.dna.palette[1]?.hex}
            cssFilter={vis.cssFilter}
            className="w-full h-full object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.03]"
          />

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleLike(item);
            }}
            aria-label="Save design"
            className={`absolute top-3 right-3 w-8 h-8 rounded-full backdrop-blur-md flex items-center justify-center transition-all cursor-pointer ${
              liked
                ? 'bg-[#B54332] text-white'
                : 'bg-white/85 text-[#111111] opacity-85 group-hover:opacity-100 hover:bg-[#111111] hover:text-white'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-current' : ''}`} />
          </button>

          <div className="absolute inset-x-2 bottom-2.5 flex items-center justify-between gap-1.5 pointer-events-none">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#111111]/78 backdrop-blur-md text-white text-[10px] sm:text-[11px] font-medium max-w-full truncate">
              <span className="sm:hidden">
                {pick(locale, {
                  en: `4 Points · ${itemFit.confidenceScore}% Fit`,
                  es: `4 Puntos · ${itemFit.confidenceScore}%`,
                  zh: `4处设计点 · ${itemFit.confidenceScore}%`,
                })}
              </span>
              <span className="hidden sm:inline sm:group-hover:hidden">
                {pick(locale, {
                  en: `4 Design Points · ${itemFit.confidenceScore}% Fit`,
                  es: `4 Detalles · ${itemFit.confidenceScore}% Fit`,
                  zh: `4 处可改设计点 · ${itemFit.confidenceScore}% 适配`,
                })}
              </span>
              <span className="hidden sm:group-hover:inline">
                {pick(locale, {
                  en: 'See design points & iterate',
                  es: 'Ver detalles y editar',
                  zh: '点开看设计点并改款',
                })}
              </span>
              <ArrowRight className="w-3 h-3 opacity-80 shrink-0" />
            </span>
          </div>
        </div>

        <div className="space-y-1 px-0.5">
          <div className="flex items-center justify-between text-[10.5px] font-mono-tech ft-muted">
            <span>{item.issueCode}</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenDesignerCard(item.authorHandle);
              }}
              className="hover:text-[var(--signal-vermilion)] hover:underline transition-colors cursor-pointer truncate max-w-[130px]"
            >
              {item.authorHandle}
            </button>
          </div>
          <div className="flex items-start justify-between gap-2">
            <h2 className="font-couture text-[18px] sm:text-[20px] font-medium group-hover:text-[var(--signal-vermilion)] transition-colors leading-snug">
              {title}
            </h2>
            <div className="flex items-center gap-1 pt-1.5 shrink-0">
              {item.dna.palette.slice(0, 3).map((sw) => (
                <span
                  key={sw.hex}
                  className="w-2.5 h-2.5 rounded-full ring-1 ring-current/15"
                  style={{ backgroundColor: sw.hex }}
                />
              ))}
            </div>
          </div>
          <p className="text-[12px] ft-secondary truncate">{designLine}</p>
        </div>
      </article>
    );
  },
);

export interface LivingStageProps {
  feedLooks: FashionDesign[];
  activeDraft: FashionDesign | null;
  activeVersionNum?: number | null;
  focusLookId?: string | null;
  resetExploreNonce?: number;
  sourceBeforeRemix: FashionDesign | null;
  isGenerating: boolean;
  config: BYOKConfig;
  fitProfile: UserFitProfile;
  likedIds: Set<string>;
  locale: Locale;
  backdrop?: StudioBackdrop;
  authorHandle?: string;
  routeRecoveryNotice?: string | null;
  onDismissRouteRecovery?: () => void;
  onUpdateFitProfile: (next: UserFitProfile) => void;
  onSpeakEdit: (utterance: string, baseLook: FashionDesign, isFreshBlank?: boolean) => Promise<void>;
  onCreateFromPhoto: (payload: PhotoCreationPayload) => Promise<void>;
  onSelectDraftVersion: (versionNum: number) => void;
  onExitDraftToFeed: () => void;
  onAttachImageToActive: (dataUrl: string) => void;
  onToggleLike: (design: FashionDesign) => void;
  onOpenPoster: (design: FashionDesign) => void;
  onRequestPublish: (design: FashionDesign) => void;
  onRequestBespoke: (design: FashionDesign, fit: FitEvaluationResult) => void;
  onCopyShareLink: (design: FashionDesign) => void;
  onOpenAgentDrawer: () => void;
  onOpenAiImportModal: () => void;
  onOpenProtocolHub: () => void;
  onOpenSupportModal?: (focus?: SupportModalFocus) => void;
  onOpenDemoModal?: () => void;
  onOpenQuickLaunch?: (tab?: QuickstartTab, lookSlug?: string) => void;
  onOpenFitPassport?: () => void;
  onOpenStoreFitVerdict?: (specOverride?: StoreFitSpec, rawChartText?: string) => void;
  onOpenCapsuleBuilder?: () => void;
  onOpenBestieDuel?: (specOverride?: BestieDuelSpec) => void;
  onOpenToolDeepLink?: (tool: 'fit' | 'twin' | 'capsule' | 'duel', search: string) => void;
  onOpenDesignerCard: (handle: string, openStoreKit?: boolean) => void;
  onOpenPreviewCard?: (draft: StudioCardPreviewDraft) => void;
  onImportShareInput?: (raw: string) => boolean;
  studioHookNonce?: {
    nonce: number;
    mode: 'inspect' | 'compare' | 'fit' | 'dxf' | 'drag-card';
  } | null;
  externalCreateNonce?: number;
  onStudioActiveChange?: (
    active: boolean,
    lookSummary?: { issueCode: string; title: string } | null,
  ) => void;
  onNotify: (msg: string) => void;
}

export const LivingStage: React.FC<LivingStageProps> = ({
  feedLooks,
  activeDraft,
  activeVersionNum,
  focusLookId,
  resetExploreNonce,
  sourceBeforeRemix,
  isGenerating,
  config,
  fitProfile,
  likedIds,
  locale,
  backdrop = 'stone',
  authorHandle = '@community_member',
  routeRecoveryNotice,
  onDismissRouteRecovery,
  onUpdateFitProfile,
  onSpeakEdit,
  onCreateFromPhoto,
  onSelectDraftVersion,
  onExitDraftToFeed,
  onAttachImageToActive,
  onToggleLike,
  onOpenPoster,
  onRequestPublish,
  onRequestBespoke,
  onCopyShareLink,
  onOpenAgentDrawer,
  onOpenAiImportModal,
  onOpenProtocolHub,
  onOpenSupportModal,
  onOpenDemoModal,
  onOpenQuickLaunch,
  onOpenFitPassport,
  onOpenStoreFitVerdict,
  onOpenCapsuleBuilder,
  onOpenBestieDuel,
  onOpenToolDeepLink,
  onOpenDesignerCard,
  onOpenPreviewCard,
  onImportShareInput,
  studioHookNonce,
  externalCreateNonce,
  onStudioActiveChange,
  onNotify,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [editorialIssueFilter, setEditorialIssueFilter] = useState<EditorialIssueId | 'all'>('all');
  const [quickHeightTrayOpen, setQuickHeightTrayOpen] = useState(false);
  const [selectedLookId, setSelectedLookId] = useState<string | null>(focusLookId ?? null);
  const [initialStudioCanvasMode, setInitialStudioCanvasMode] = useState<'photo' | 'flat' | 'compare'>('photo');
  const [newDesignOpen, setNewDesignOpen] = useState(false);
  const [isDraggingPhoto, setIsDraggingPhoto] = useState(false);
  const [droppingPhoto, setDroppingPhoto] = useState(false);
  const [playbookState, setPlaybookState] = useState<{
    design: FashionDesign;
    customVisualPrompt?: string;
    variantLabel?: string;
    previewImageUrl?: string;
  } | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const voiceAudio = useVoicePlayback();

  useEffect(() => {
    if (focusLookId) {
      setSelectedLookId(focusLookId);
    }
  }, [focusLookId]);

  useEffect(() => {
    if (resetExploreNonce && resetExploreNonce > 0) {
      voiceAudio.stop();
      setSelectedLookId(null);
      setInitialStudioCanvasMode('photo');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetExploreNonce]);

  useEffect(() => {
    if (externalCreateNonce && externalCreateNonce > 0) {
      setNewDesignOpen(true);
    }
  }, [externalCreateNonce]);

  const selectedFeedLook = useMemo(
    () =>
      selectedLookId
        ? feedLooks.find((l) => l.id === selectedLookId || l.slug === selectedLookId) ?? null
        : null,
    [feedLooks, selectedLookId],
  );
  const activeLook = activeDraft ?? selectedFeedLook;
  const isInStudio = Boolean(activeLook);
  const isInCreationSession = Boolean(activeDraft);

  useEffect(() => {
    onStudioActiveChange?.(
      isInStudio,
      activeLook
        ? {
            issueCode: activeLook.issueCode,
            title: getLocalizedTitle(activeLook, locale),
          }
        : null,
    );
  }, [isInStudio, activeLook, locale, onStudioActiveChange]);

  // Instant zero-form photo ingestion when user drops or pastes an outfit photo right onto Explore!
  const ingestDroppedOrPastedPhoto = useCallback(
    async (file: File) => {
      if (droppingPhoto || !file.type.startsWith('image/')) return;
      setDroppingPhoto(true);
      try {
        prefetchChunk('studio-workbench');
        const { optimizeStudioPhotoFile } = await import('../engine/imageOptimizer');
        const optimized = await optimizeStudioPhotoFile(file);
        await onCreateFromPhoto({
          photoDataUrl: optimized.dataUrl,
          extractedPalette: optimized.extractedPalette,
          category: 'coat',
          focusZone: 'fabric',
          brief: pick(locale, {
            en: 'Preserve the silhouette and extracted palette — ready to tweak fabric, collar, or length',
            es: 'Conservar silueta y paleta extraída — lista para ajustar tejido o largo',
            zh: '已提取原图真实色卡与廓形——点选任意面料、领型或衣长即可开始改款',
          }),
          cutoutApplied: false,
        });
      } catch {
        onNotify(
          pick(locale, {
            en: 'Could not read that image. Try a JPG, PNG, or WebP garment photo.',
            es: 'No pudimos leer esa imagen. Prueba JPG, PNG o WebP.',
            zh: '图片读取失败，请拖入或粘贴 JPG / PNG / WebP 图片。',
          }),
        );
      } finally {
        setDroppingPhoto(false);
        setIsDraggingPhoto(false);
      }
    },
    [droppingPhoto, locale, onCreateFromPhoto, onNotify],
  );

  // Global "/" shortcut + global ⌘V screenshot paste right on Explore (zero modal required!)
  useEffect(() => {
    if (isInStudio) return;
    let slashPending = false;
    const isEditable = (el: EventTarget | null) => {
      const node = el as HTMLElement | null;
      if (!node) return false;
      const tag = node.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || node.isContentEditable;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditable(e.target)) return;
      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        e.stopPropagation();
        slashPending = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === '/' && slashPending) {
        slashPending = false;
        searchInputRef.current?.focus();
      }
    };
    const onPaste = (e: ClipboardEvent) => {
      if (newDesignOpen) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            void ingestDroppedOrPastedPhoto(blob);
            break;
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('paste', onPaste);
    };
  }, [isInStudio, newDesignOpen, ingestDroppedOrPastedPhoto]);

  // Universal Zero-Restriction Omnibox classification (<0.15ms, lazy-loaded off Explore first paint!)
  const [omniboxReadyTick, setOmniboxReadyTick] = useState(() =>
    cachedOmniboxAssistantMod ? 1 : 0,
  );

  useEffect(() => {
    if (!searchQuery.trim() || cachedOmniboxAssistantMod) return;
    let active = true;
    void ensureOmniboxAssistantLoaded().then(() => {
      if (active) setOmniboxReadyTick((n) => n + 1);
    });
    return () => {
      active = false;
    };
  }, [searchQuery]);

  const omniboxEval = useMemo<OmniboxLiveEvaluation>(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      return {
        intent: { kind: 'empty' },
        multiSizeSummary: null,
        storeVerdict: null,
        heightPassport: null,
        bestieDuel: null,
      };
    }
    if (!cachedOmniboxAssistantMod) {
      return {
        intent: {
          kind: 'search-or-create',
          filterQuery: trimmed.toLowerCase(),
          rawPrompt: trimmed,
        },
        multiSizeSummary: null,
        storeVerdict: null,
        heightPassport: null,
        bestieDuel: null,
      };
    }
    return cachedOmniboxAssistantMod.evaluateOmniboxLiveState(
      searchQuery,
      fitProfile,
      feedLooks,
      locale,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, fitProfile, feedLooks, locale, omniboxReadyTick]);

  const omniboxIntent = omniboxEval.intent;
  const inlineMultiSizeSummary = omniboxEval.multiSizeSummary;
  const inlineStoreVerdict = omniboxEval.storeVerdict;
  const inlineHeightPassport = omniboxEval.heightPassport;
  const inlineBestieDuel = omniboxEval.bestieDuel;

  // Live preview fit profile when user types "158cm" or "5'2\"" directly in the Explore bar!
  const effectiveGalleryFitProfile = useMemo<UserFitProfile>(() => {
    if (omniboxIntent.kind === 'height-calibration') {
      return {
        ...fitProfile,
        heightCm: omniboxIntent.heightCm,
        unit: omniboxIntent.unit,
        build: omniboxIntent.build ?? fitProfile.build,
      };
    }
    return fitProfile;
  }, [omniboxIntent, fitProfile]);

  // O(1) WeakMap pre-indexed gallery search
  const filteredGallery = useMemo(() => {
    const issueScoped = filterLooksByEditorialIssue(feedLooks, editorialIssueFilter);
    const activeFilterText =
      omniboxIntent.kind === 'height-calibration'
        ? omniboxIntent.residualSearchQuery
        : omniboxIntent.kind === 'store-size-chart'
          ? omniboxIntent.filterQuery
          : omniboxIntent.kind === 'bestie-duel'
            ? omniboxIntent.filterQuery
            : omniboxIntent.kind === 'studio-handle'
              ? omniboxIntent.filterQuery
              : omniboxIntent.kind === 'search-or-create'
                ? omniboxIntent.filterQuery
                : '';

    return issueScoped.filter((item) => {
      if (!matchesCategoryFilter(item, categoryFilter)) return false;
      if (!activeFilterText) return true;
      return getDesignSearchHaystack(item).includes(activeFilterText);
    });
  }, [feedLooks, editorialIssueFilter, categoryFilter, omniboxIntent]);

  const activeIssueObj = useMemo(
    () => getEditorialIssueById(editorialIssueFilter),
    [editorialIssueFilter],
  );

  const handleOpenLook = useCallback(
    (look: FashionDesign) => {
      voiceAudio.stop();
      prefetchChunk('studio-workbench');
      runAtelierViewTransition(() => {
        if (isInCreationSession) onExitDraftToFeed();
        setSelectedLookId(look.id);
        setInitialStudioCanvasMode('photo');
      }, 'drill-in');
      try {
        if (look.slug) {
          window.history.pushState({}, '', `/look/${encodeURIComponent(look.slug)}`);
        }
      } catch {
        // ignore
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [isInCreationSession, onExitDraftToFeed, voiceAudio],
  );

  const handleBackToExplore = useCallback(() => {
    voiceAudio.stop();
    runAtelierViewTransition(() => {
      setSelectedLookId(null);
      setInitialStudioCanvasMode('photo');
      if (isInCreationSession) {
        onExitDraftToFeed();
      }
    }, 'drill-out');
    try {
      if (window.location.pathname !== '/') {
        window.history.pushState({}, '', '/');
      }
    } catch {
      // ignore
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [isInCreationSession, onExitDraftToFeed, voiceAudio]);

  // =========================================================================
  // MODE B: LAZY-LOADED FOCUSED STUDIO WORKBENCH
  // =========================================================================
  if (selectedLookId && !activeLook && feedLooks.length === 0) {
    return (
      <div className="max-w-[1320px] mx-auto px-4 sm:px-10 py-24 flex items-center justify-center gap-2.5 text-xs ft-muted">
        <Loader2 className="w-4 h-4 animate-spin" />
        <span>
          {pick(locale, {
            en: 'Opening Design Studio…',
            es: 'Abriendo Estudio…',
            zh: '正在进入改款工作台…',
          })}
        </span>
      </div>
    );
  }

  if (isInStudio && activeLook) {
    return (
      <Suspense
        fallback={
          <div className="max-w-[1320px] mx-auto px-4 sm:px-10 py-24 flex items-center justify-center gap-2.5 text-xs ft-muted">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>
              {pick(locale, {
                en: 'Opening Design Studio…',
                es: 'Abriendo Estudio…',
                zh: '正在进入改款工作台…',
              })}
            </span>
          </div>
        }
      >
        <StudioWorkbench
          feedLooks={feedLooks}
          activeLook={activeLook}
          isInCreationSession={isInCreationSession}
          activeVersionNum={activeVersionNum}
          sourceBeforeRemix={sourceBeforeRemix}
          isGenerating={isGenerating}
          config={config}
          fitProfile={fitProfile}
          likedIds={likedIds}
          locale={locale}
          backdrop={backdrop}
          authorHandle={authorHandle}
          initialCanvasMode={initialStudioCanvasMode}
          studioHookNonce={studioHookNonce}
          onBackToExplore={handleBackToExplore}
          onOpenLook={handleOpenLook}
          onUpdateFitProfile={onUpdateFitProfile}
          onSpeakEdit={onSpeakEdit}
          onSelectDraftVersion={onSelectDraftVersion}
          onAttachImageToActive={onAttachImageToActive}
          onToggleLike={onToggleLike}
          onOpenPoster={onOpenPoster}
          onRequestPublish={onRequestPublish}
          onRequestBespoke={onRequestBespoke}
          onCopyShareLink={onCopyShareLink}
          onOpenAgentDrawer={onOpenAgentDrawer}
          onOpenAiImportModal={onOpenAiImportModal}
          onOpenProtocolHub={onOpenProtocolHub}
          onOpenSupportModal={onOpenSupportModal}
          onOpenQuickLaunch={onOpenQuickLaunch}
          onOpenDesignerCard={onOpenDesignerCard}
          onNotify={onNotify}
        />
      </Suspense>
    );
  }

  // =========================================================================
  // MODE A: ZERO-RESTRICTION EXPLORE GALLERY & UNIVERSAL MAGIC OMNIBOX
  // =========================================================================
  return (
    <div
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault();
          if (!isDraggingPhoto) setIsDraggingPhoto(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) {
          setIsDraggingPhoto(false);
        }
      }}
      onDrop={(e) => {
        const file = e.dataTransfer.files?.[0];
        if (file && file.type.startsWith('image/')) {
          e.preventDefault();
          void ingestDroppedOrPastedPhoto(file);
        } else {
          setIsDraggingPhoto(false);
        }
      }}
      className="relative max-w-[1380px] mx-auto px-4 sm:px-10 pt-4 sm:pt-10 pb-28 sm:pb-24 space-y-6 sm:space-y-10 animate-page-enter"
    >
      {/* Global Drag & Drop Photo Halo (Zero Modal Required!) */}
      {(isDraggingPhoto || droppingPhoto) && (
        <div className="fixed inset-4 z-50 rounded-3xl bg-[#18181A]/76 backdrop-blur-md border-2 border-dashed border-white/60 flex flex-col items-center justify-center gap-3 text-white pointer-events-none animate-page-enter">
          {droppingPhoto ? (
            <Loader2 className="w-8 h-8 animate-spin text-[#E07460]" />
          ) : (
            <Upload className="w-8 h-8 text-[#E07460]" />
          )}
          <p className="font-couture text-2xl sm:text-3xl font-medium text-center px-6">
            {droppingPhoto
              ? pick(locale, {
                  en: 'Extracting real garment palette & opening Studio…',
                  es: 'Extrayendo paleta real y abriendo Estudio…',
                  zh: '正在提取衣物真实色卡并进入工作台…',
                })
              : pick(locale, {
                  en: 'Drop any garment photo anywhere to extract palette & redesign ($0 AI cost)',
                  es: 'Suelta cualquier foto de prenda aquí para extraer colores y rediseñar',
                  zh: '松手即可提取衣服真实色卡并直接进入改款台（零门槛 · 免填表）',
                })}
          </p>
        </div>
      )}

      {routeRecoveryNotice && (
        <div className="px-4 py-3 rounded-2xl ft-card flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--signal-vermilion)] shrink-0" />
            <span>{routeRecoveryNotice}</span>
          </div>
          {onDismissRouteRecovery && (
            <button
              type="button"
              onClick={onDismissRouteRecovery}
              className="w-7 h-7 rounded-full ft-wash flex items-center justify-center cursor-pointer shrink-0"
              aria-label="Dismiss notice"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* 1. Asymmetric Haute-Couture Monograph Hero + Interactive AI Showcase */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-8 lg:gap-10 items-center">
        <div className="lg:col-span-5 space-y-4 sm:space-y-5">
          <div className="space-y-2 sm:space-y-3">
            <h1
              className="font-couture font-medium tracking-[-0.024em] leading-[1.04]"
              style={{ fontSize: 'clamp(2.05rem, 6.2vw, 3.75rem)' }}
            >
              {pick(locale, {
                en: (
                  <>
                    See every design detail.{' '}
                    <span className="italic font-normal text-[var(--signal-vermilion)]">
                      Make it yours.
                    </span>
                  </>
                ),
                es: (
                  <>
                    Entiende cada detalle.{' '}
                    <span className="italic font-normal text-[var(--signal-vermilion)]">
                      Hazlo tuyo.
                    </span>
                  </>
                ),
                zh: (
                  <>
                    看懂每一处剪裁，
                    <span className="text-[var(--signal-vermilion)]">用你的 AI 改出专属版。</span>
                  </>
                ),
              })}
            </h1>

            <p className="text-[13.5px] sm:text-[15px] ft-secondary leading-relaxed max-w-[44ch]">
              {pick(locale, {
                en: 'Inspect real cuts, paste any store size chart, or drop a photo — zero signup required.',
                es: 'Inspecciona cada corte, pega cualquier guía de tallas o suelta una foto sin registro.',
                zh: '免登录即用：看清剪裁落点、直接粘贴任意网店尺码表，或拖入/⌘V 粘贴穿搭图改款。',
              })}
            </p>
          </div>

          {/* Universal Zero-Restriction Magic Omnibox */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <div
                onPointerEnter={() => void ensureOmniboxAssistantLoaded()}
                className="flex-1 flex items-center gap-2 rounded-full ft-card px-3.5 sm:px-4 py-2 sm:py-2.5 focus-within:ring-2 focus-within:ring-[var(--pill-active-ring)] transition-all min-w-0"
              >
                <Search className="w-4 h-4 ft-muted shrink-0" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onFocus={() => void ensureOmniboxAssistantLoaded()}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onPaste={(e) => {
                    const clip = e.clipboardData?.getData('text/plain');
                    // Preserve multi-line/tab table pastes that HTML5 <input type="text"> would strip!
                    if (clip && /[\r\n\t]/.test(clip)) {
                      e.preventDefault();
                      setSearchQuery(clip);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && omniboxIntent.kind === 'search-or-create' && filteredGallery.length === 0) {
                      const base = feedLooks[0];
                      if (base && omniboxIntent.rawPrompt) {
                        prefetchChunk('studio-workbench');
                        void onSpeakEdit(omniboxIntent.rawPrompt, base, true);
                      }
                    }
                  }}
                  placeholder={pick(locale, {
                    en: 'Search, paste store size (124cm coat), type 158cm, or @studio…',
                    es: 'Busca, pega talla (124cm abrigo), escribe 158cm o @estudio…',
                    zh: '搜款式、直接贴尺码（衣长124）、输身高 158cm 或 @名片…',
                  })}
                  className="flex-1 bg-transparent text-[13px] sm:text-[13.5px] placeholder:text-[var(--ink-muted)] focus:outline-none min-w-0"
                  aria-label="Universal search, store size-chart verdict, height calibration, or studio lookup"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="w-6 h-6 rounded-full ft-wash ft-muted flex items-center justify-center cursor-pointer shrink-0"
                    aria-label="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <kbd className="hidden sm:inline-flex items-center justify-center w-5 h-5 rounded-md ft-wash text-[10px] font-medium ft-muted">
                    /
                  </kbd>
                )}
              </div>

              {onOpenQuickLaunch && (
                <button
                  type="button"
                  onClick={() => onOpenQuickLaunch('preview')}
                  className="sm:hidden px-3 py-2 rounded-full ft-btn-primary text-[11.5px] font-medium inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <span>{pick(locale, { en: 'Start', es: '1-Clic', zh: '一键' })}</span>
                </button>
              )}

              {onOpenDemoModal && (
                <button
                  type="button"
                  onClick={onOpenDemoModal}
                  className="sm:hidden px-2.5 py-2 rounded-full ft-pill-active text-[11.5px] font-medium inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Play className="w-3 h-3 text-[var(--signal-vermilion)] fill-current" />
                  <span>24s</span>
                </button>
              )}
            </div>

            {/* 1-Tap Zero-Typing Instant Try Micro-Chips (3 concise single-row pills, zero wrapping clutter!) */}
            {!searchQuery && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="font-mono-tech text-[10px] uppercase tracking-[0.12em] ft-muted mr-0.5">
                  {pick(locale, { en: 'Try:', es: 'Prueba:', zh: '点一下即测:' })}
                </span>
                <button
                  type="button"
                  onClick={() => setSearchQuery('158cm')}
                  className="px-2.5 py-0.5 rounded-full ft-wash hover:bg-[var(--surface-deep)] ft-secondary hover:text-[var(--ink)] transition-colors cursor-pointer"
                >
                  158cm
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSearchQuery('XS: 104cm / S: 112cm / M: 118cm / L: 124cm wool coat')
                  }
                  className="px-2.5 py-0.5 rounded-full ft-wash hover:bg-[var(--surface-deep)] ft-secondary hover:text-[var(--ink)] transition-colors cursor-pointer"
                >
                  {pick(locale, {
                    en: 'XS–L Size Table',
                    es: 'Tabla XS–L',
                    zh: 'XS–L 尺码表选码',
                  })}
                </button>
                <button
                  type="button"
                  onClick={() => setSearchQuery('158 vs 174 coat 118cm')}
                  className="px-2.5 py-0.5 rounded-full ft-wash hover:bg-[var(--surface-deep)] ft-secondary hover:text-[var(--ink)] transition-colors cursor-pointer"
                >
                  {pick(locale, {
                    en: '158 vs 174cm',
                    es: '158 vs 174cm',
                    zh: '158 vs 174 闺蜜同穿',
                  })}
                </button>
              </div>
            )}

            {/* Instant Zero-Modal Inline Omnibox Smart Response Cards */}
            {inlineStoreVerdict && omniboxIntent.kind === 'store-size-chart' && (
              <div className="rounded-2xl ft-card p-3.5 border border-[var(--signal-sage)]/35 space-y-2 animate-page-enter">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold inline-flex items-center gap-1.5 text-[var(--ink)]">
                    {inlineStoreVerdict.decision === 'buy' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[var(--signal-sage)] shrink-0" />
                    ) : (
                      <AlertTriangle className="w-3.5 h-3.5 text-[var(--signal-vermilion)] shrink-0" />
                    )}
                    <span>
                      {inlineMultiSizeSummary
                        ? pick(locale, {
                            en: `★ Pick Size ${inlineMultiSizeSummary.winningSizeLabel} (${inlineMultiSizeSummary.winningRow.garmentLengthCm}cm) · ${inlineStoreVerdict.confidenceScore}% Match`,
                            es: `★ Mejor Talla: ${inlineMultiSizeSummary.winningSizeLabel} (${inlineMultiSizeSummary.winningRow.garmentLengthCm}cm) · ${inlineStoreVerdict.confidenceScore}%`,
                            zh: `★ 推荐选 ${inlineMultiSizeSummary.winningSizeLabel} 码（衣长 ${inlineMultiSizeSummary.winningRow.garmentLengthCm}cm）· ${inlineStoreVerdict.confidenceScore}% 契合`,
                          })
                        : inlineStoreVerdict.headline}
                    </span>
                  </span>
                  <span className="font-mono-tech text-[10.5px] ft-muted shrink-0">
                    {inlineStoreVerdict.spec.garmentLengthCm}cm · {inlineStoreVerdict.spec.viewerHeightCm}cm
                  </span>
                </div>
                {inlineMultiSizeSummary?.sizeDriftNotice && (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--signal-ochre)]/14 text-[var(--signal-ochre)] border border-[var(--signal-ochre)]/30 text-[11px] font-medium">
                    <AlertTriangle className="w-3 h-3 shrink-0" />
                    <span>{inlineMultiSizeSummary.sizeDriftNotice.badge}</span>
                  </div>
                )}
                {inlineMultiSizeSummary && (
                  <div className="flex flex-wrap items-center gap-1">
                    {inlineMultiSizeSummary.rows.map((r) => (
                      <span
                        key={r.sizeLabel}
                        className={`px-2 py-0.5 rounded-full text-[10.5px] font-mono-tech ${
                          r.sizeLabel === inlineMultiSizeSummary.winningSizeLabel
                            ? 'bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)] font-semibold'
                            : 'ft-wash ft-muted'
                        }`}
                      >
                        {r.sizeLabel} {r.garmentLengthCm}cm
                        {r.garmentHipCm ? ` · H${r.garmentHipCm}` : r.garmentBustCm ? ` · B${r.garmentBustCm}` : ''} ({r.verdict.confidenceScore}%)
                      </span>
                    ))}
                  </div>
                )}
                <p className="text-[11.5px] ft-secondary leading-relaxed line-clamp-2">
                  {inlineStoreVerdict.hipNote || inlineStoreVerdict.bustNote || inlineStoreVerdict.summary}
                </p>
                {onOpenStoreFitVerdict && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenStoreFitVerdict(
                        inlineMultiSizeSummary
                          ? inlineMultiSizeSummary.winningRow.spec
                          : omniboxIntent.spec,
                        omniboxIntent.rawChartText,
                      )
                    }
                    className="text-xs font-medium text-[var(--signal-vermilion)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>
                      {pick(locale, {
                        en: 'Open Full Fit Verdict & Save 4:5 Share Card (/fit) →',
                        es: 'Abrir Veredicto Completo y Tarjeta 4:5 (/fit) →',
                        zh: '展开完整改衣建议与 4:5 落点对比图 (/fit) →',
                      })}
                    </span>
                  </button>
                )}
              </div>
            )}

            {inlineBestieDuel && omniboxIntent.kind === 'bestie-duel' && (
              <div className="rounded-2xl ft-card p-3.5 border border-[var(--signal-vermilion)]/35 space-y-2 animate-page-enter">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[var(--ink)]">
                    {inlineBestieDuel.compatibilityHeadline}
                  </span>
                  <span className="font-mono-tech text-[10.5px] ft-muted shrink-0">
                    {inlineBestieDuel.spec.heightACm} vs {inlineBestieDuel.spec.heightBCm}cm
                  </span>
                </div>
                <p className="text-[11.5px] ft-secondary leading-relaxed">
                  {inlineBestieDuel.compatibilitySummary}
                </p>
                {onOpenBestieDuel && (
                  <button
                    type="button"
                    onClick={() => onOpenBestieDuel(inlineBestieDuel.spec)}
                    className="text-xs font-medium text-[var(--signal-vermilion)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>
                      {pick(locale, {
                        en: 'Open Interactive Bestie Duel & Save 4:5 Card (/duel) →',
                        es: 'Abrir Duelo con Amiga y Tarjeta 4:5 (/duel) →',
                        zh: '打开闺蜜同款对比器并导出 4:5 对比图 (/duel) →',
                      })}
                    </span>
                  </button>
                )}
              </div>
            )}

            {omniboxIntent.kind === 'tool-deep-link' && onOpenToolDeepLink && (
              <div className="rounded-2xl ft-card p-3.5 flex items-center justify-between gap-2 text-xs animate-page-enter">
                <span className="ft-secondary truncate">
                  {pick(locale, {
                    en: `Shared /${omniboxIntent.tool} link detected — open directly:`,
                    es: `Enlace /${omniboxIntent.tool} detectado — abrir al instante:`,
                    zh: `识别到 /${omniboxIntent.tool} 分享链接，可直接打开：`,
                  })}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onOpenToolDeepLink(omniboxIntent.tool, omniboxIntent.search);
                    setSearchQuery('');
                  }}
                  className="px-3 py-1.5 rounded-full ft-btn-primary text-[11px] font-medium cursor-pointer shrink-0"
                >
                  {pick(locale, { en: 'Open Now →', es: 'Abrir →', zh: '立即打开 →' })}
                </button>
              </div>
            )}

            {inlineHeightPassport && omniboxIntent.kind === 'height-calibration' && (
              <div className="rounded-2xl ft-card p-3.5 border border-[var(--signal-vermilion)]/30 flex flex-wrap items-center justify-between gap-2.5 text-xs animate-page-enter">
                <div className="space-y-0.5 min-w-0">
                  <p className="font-semibold">
                    {pick(locale, {
                      en: `${omniboxIntent.heightCm}cm (${cmToFeetInches(omniboxIntent.heightCm)}) · Golden Midi Coat: ${inlineHeightPassport.midiSweetCm[0]}–${inlineHeightPassport.midiSweetCm[1]}cm`,
                      es: `${omniboxIntent.heightCm}cm · Largo Midi Ideal: ${inlineHeightPassport.midiSweetCm[0]}–${inlineHeightPassport.midiSweetCm[1]}cm`,
                      zh: `${omniboxIntent.heightCm}cm 黄金风衣甜区：${inlineHeightPassport.midiSweetCm[0]}–${inlineHeightPassport.midiSweetCm[1]}cm（不拖地 ≤ ${inlineHeightPassport.maxiSafeCeilingCm}cm）`,
                    })}
                  </p>
                  <p className="text-[11px] ft-muted">
                    {pick(locale, {
                      en: 'All gallery Fit % badges below are now previewed on this height.',
                      es: 'Todos los porcentajes de ajuste abajo reflejan esta estatura.',
                      zh: '下方所有作品的合身度已实时按该身高预览。',
                    })}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateFitProfile(effectiveGalleryFitProfile);
                    onOpenFitPassport?.();
                  }}
                  className="px-3 py-1.5 rounded-full ft-btn-primary text-[11px] font-medium cursor-pointer shrink-0"
                >
                  {pick(locale, {
                    en: 'Save & Open Passport →',
                    es: 'Guardar y Ver Pasaporte →',
                    zh: '锁定身高并看护照 →',
                  })}
                </button>
              </div>
            )}

            {omniboxIntent.kind === 'studio-handle' && (
              <div className="rounded-2xl ft-card p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs animate-page-enter">
                <span className="font-mono-tech font-medium">
                  fashiontalk.app/@{omniboxIntent.handle}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onOpenDesignerCard(omniboxIntent.handle)}
                    className="px-3 py-1.5 rounded-full ft-btn-primary text-[11px] font-medium cursor-pointer"
                  >
                    {pick(locale, { en: 'Open Studio Card', es: 'Ver Estudio', zh: '打开该名片' })}
                  </button>
                  {onOpenPreviewCard && (
                    <button
                      type="button"
                      onClick={() => {
                        const targetHandle = omniboxIntent.handle;
                        void import('../engine/cardPreviewCodec').then(
                          ({ STUDIO_PREVIEW_PRESETS }) => {
                            onOpenPreviewCard({
                              ...STUDIO_PREVIEW_PRESETS[0].draft,
                              handle: targetHandle,
                              displayName: `@${targetHandle}`,
                            });
                          },
                        );
                      }}
                      className="px-3 py-1.5 rounded-full ft-pill text-[11px] font-medium cursor-pointer"
                    >
                      {pick(locale, {
                        en: 'Preview as My New Card (No Login)',
                        es: 'Previsualizar como Mi Tarjeta',
                        zh: '免登录预览此专属名片',
                      })}
                    </button>
                  )}
                </div>
              </div>
            )}

            {omniboxIntent.kind === 'share-link' && onImportShareInput && (
              <div className="rounded-2xl ft-card p-3.5 flex items-center justify-between gap-2 text-xs animate-page-enter">
                <span className="ft-secondary truncate">
                  {pick(locale, {
                    en: 'Shared garment link detected — open directly in Design Studio:',
                    es: 'Enlace compartido detectado — abrir en el Estudio:',
                    zh: '识别到作品分享链接，可直接载入改款台：',
                  })}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onImportShareInput(omniboxIntent.rawInput);
                    setSearchQuery('');
                  }}
                  className="px-3 py-1.5 rounded-full ft-btn-primary text-[11px] font-medium cursor-pointer shrink-0"
                >
                  {pick(locale, { en: 'Open Piece →', es: 'Abrir →', zh: '立即打开 →' })}
                </button>
              </div>
            )}
          </div>

          {/* Desktop/Tablet Primary Actions */}
          <div className="hidden sm:flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onPointerEnter={() => prefetchChunk('new-design')}
              onClick={() => setNewDesignOpen(true)}
              disabled={isGenerating}
              className="px-5 py-2.5 rounded-full ft-btn-primary text-[13px] font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {isGenerating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              <span>
                {pick(locale, {
                  en: 'New Design',
                  es: 'Nuevo Diseño',
                  zh: '新建灵感设计',
                })}
              </span>
            </button>

            {onOpenStoreFitVerdict && (
              <button
                type="button"
                onPointerEnter={() => prefetchChunk('store-fit')}
                onClick={() => onOpenStoreFitVerdict()}
                className="px-4 py-2.5 rounded-full ft-card hover:border-[var(--signal-sage)] text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <TailorRuleIcon className="w-3.5 h-3.5 text-[var(--signal-sage)]" />
                <span>
                  {pick(locale, {
                    en: 'Check Store Size',
                    es: 'Medir Talla',
                    zh: '测网店尺码',
                  })}
                </span>
              </button>
            )}

            {onOpenDemoModal && (
              <button
                type="button"
                onPointerEnter={() => prefetchChunk('demo')}
                onClick={onOpenDemoModal}
                className="px-3.5 py-2.5 rounded-full ft-pill-active text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 text-[var(--signal-vermilion)] fill-current" />
                <span>
                  {pick(locale, {
                    en: '24s Film',
                    es: 'Film 24s',
                    zh: '24秒短片',
                  })}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Right 7 Cols: Interactive Pre-Processed AI Couture Showcase */}
        <div className="lg:col-span-7 w-full min-w-0">
          <AiCoutureShowcase
            feedLooks={feedLooks}
            locale={locale}
            onOpenDesignerCard={(h) => onOpenDesignerCard(h)}
            onOpenAiPlaybook={(baseLook, variant) => {
              setPlaybookState({
                design: baseLook,
                customVisualPrompt: variant.aiVisualPrompt,
                variantLabel: pick(locale, {
                  en: `${variant.badgeEn} — ${variant.titleEn}`,
                  es: `${variant.badgeEs} — ${variant.titleEs}`,
                  zh: `${variant.badgeZh} — ${variant.titleZh}`,
                }),
                previewImageUrl: variant.imageUrl,
              });
            }}
            onOpenVariantInAtelier={(baseLook, spokenBrief, preRenderedImageUrl) => {
              prefetchChunk('studio-workbench');
              setSelectedLookId(baseLook.id);
              void onSpeakEdit(spokenBrief, baseLook, false).then(() => {
                onAttachImageToActive(preRenderedImageUrl);
                setInitialStudioCanvasMode('compare');
              });
            }}
          />
        </div>
      </section>

      {/* 1.5 EDITORIAL MONOGRAPH INDEX PLATES (Typography-led, zero clunky SaaS icon boxes!) */}
      {onOpenQuickLaunch && (
        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-3.5">
          {onOpenFitPassport && (
            <button
              type="button"
              onPointerEnter={() => prefetchChunk('fit-passport')}
              onClick={onOpenFitPassport}
              className="px-4 py-3.5 rounded-2xl ft-card hover:ring-1 hover:ring-[var(--ink)]/25 text-left flex flex-col justify-between gap-2 transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-2 w-full">
                <span className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[var(--signal-vermilion)]">
                  {pick(locale, {
                    en: '01 · PROPORTION',
                    es: '01 · PROPORCIÓN',
                    zh: '01 · 身高比例护照',
                  })}
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 ft-muted group-hover:text-[var(--ink)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
              </div>
              <div className="min-w-0">
                <h3 className="text-[14px] font-semibold leading-snug truncate">
                  {pick(locale, {
                    en: 'Fit Twin Passport',
                    es: 'Pasaporte Fit Twin',
                    zh: '10 秒黄金衣长护照',
                  })}
                </h3>
                <p className="text-[11.5px] ft-muted truncate mt-0.5">
                  {pick(locale, {
                    en: 'Exact cm sweet-spots & Friend Duel link',
                    es: 'Largos ideales en cm y Duelo con Amigas',
                    zh: '专属黄金衣长 cm 与好友身高差同框',
                  })}
                </p>
              </div>
            </button>
          )}

          {onOpenCapsuleBuilder && (
            <button
              type="button"
              onPointerEnter={() => prefetchChunk('capsule')}
              onClick={onOpenCapsuleBuilder}
              className="px-4 py-3.5 rounded-2xl ft-card hover:ring-1 hover:ring-[var(--ink)]/25 text-left flex flex-col justify-between gap-2 transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-2 w-full">
                <span className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[var(--signal-sage)]">
                  {pick(locale, {
                    en: '02 · CITY CAPSULE',
                    es: '02 · CÁPSULA CLIMA',
                    zh: '02 · 城市气候胶囊',
                  })}
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 ft-muted group-hover:text-[var(--ink)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
              </div>
              <div className="min-w-0">
                <h3 className="text-[14px] font-semibold leading-snug truncate">
                  {pick(locale, {
                    en: 'Height × City Capsule',
                    es: 'Cápsula Altura × Ciudad',
                    zh: '身高 × 城市三件套胶囊',
                  })}
                </h3>
                <p className="text-[11.5px] ft-muted truncate mt-0.5">
                  {pick(locale, {
                    en: 'Tokyo / Paris / Milan no-drag 3-piece pack',
                    es: '3 piezas calibradas para tu altura y clima',
                    zh: '东京/巴黎/米兰不拖地黄金克重穿搭卡',
                  })}
                </p>
              </div>
            </button>
          )}

          <button
            type="button"
            onPointerEnter={() => prefetchChunk('quickstart')}
            onClick={() => onOpenQuickLaunch('preview')}
            className="px-4 py-3.5 rounded-2xl ft-card hover:ring-1 hover:ring-[var(--ink)]/25 text-left flex flex-col justify-between gap-2 transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between gap-2 w-full">
              <span className="font-mono-tech text-[10px] uppercase tracking-[0.16em] ft-muted">
                {pick(locale, {
                  en: '03 · STUDIO CARD',
                  es: '03 · TARJETA DIGITAL',
                  zh: '03 · 独立设计师名片',
                })}
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 ft-muted group-hover:text-[var(--ink)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
            </div>
            <div className="min-w-0">
              <h3 className="text-[14px] font-semibold leading-snug truncate">
                {pick(locale, {
                  en: 'Calling Card Preview',
                  es: 'Vista Previa de Tarjeta',
                  zh: '免登录数字名片预览',
                })}
              </h3>
              <p className="text-[11.5px] ft-muted truncate mt-0.5">
                {pick(locale, {
                  en: 'Instant shareable @handle link, no signup',
                  es: 'Enlace @handle compartible sin registro',
                  zh: '5 秒生成可分享名片图与专属链接',
                })}
              </p>
            </div>
          </button>

          <button
            type="button"
            onPointerEnter={() => prefetchChunk('quickstart')}
            onClick={() => onOpenQuickLaunch('deploy')}
            className="px-4 py-3.5 rounded-2xl ft-card hover:ring-1 hover:ring-[var(--ink)]/25 text-left flex flex-col justify-between gap-2 transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between gap-2 w-full">
              <span className="font-mono-tech text-[10px] uppercase tracking-[0.16em] ft-muted">
                {pick(locale, {
                  en: '04 · OPEN PROTOCOL',
                  es: '04 · PROTOCOLO MCP',
                  zh: '04 · 电商防退货与 MCP',
                })}
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 ft-muted group-hover:text-[var(--ink)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
            </div>
            <div className="min-w-0">
              <h3 className="text-[14px] font-semibold leading-snug truncate">
                {pick(locale, {
                  en: 'Store Widget & 12-Tool MCP',
                  es: 'Widget Tienda y 12-Tool MCP',
                  zh: '独立站防退货与 AI 接入',
                })}
              </h3>
              <p className="text-[11.5px] ft-muted truncate mt-0.5">
                {pick(locale, {
                  en: '1-line Shopify fit widget, .DXF & Cursor MCP',
                  es: 'Widget Shopify, patrón .DXF y Cursor MCP',
                  zh: 'Shopify 测码脚本、1:1 .DXF 纸样与 MCP',
                })}
              </p>
            </div>
          </button>
        </section>
      )}

      {/* 2. Zero-Overlap Two-Tier Editorial Archive Filter Ribbon (Ring-safe, zero mid-word chopping!) */}
      <section className="pt-5 border-t border-[var(--whisper-line)] space-y-2.5">
        {/* Tier 1: Garment Silhouette Categories + Active Height Calibration Badge */}
        <div className="flex items-center justify-between gap-3">
          <div className="ft-scroll-strip flex sm:flex-wrap items-center gap-1.5 overflow-x-auto sm:overflow-visible no-scrollbar min-w-0">
            {CATEGORY_FILTERS.map((cat) => {
              const active = categoryFilter === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`px-3.5 py-1.5 rounded-full text-[12px] whitespace-nowrap cursor-pointer ${
                    active ? 'ft-pill-active' : 'ft-pill'
                  }`}
                >
                  {pick(locale, { en: cat.en, es: cat.es, zh: cat.zh })}
                </button>
              );
            })}
          </div>

          {onOpenFitPassport && (
            <button
              type="button"
              onClick={() => setQuickHeightTrayOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full ft-wash hover:bg-[var(--surface-deep)] text-[11px] font-mono-tech ft-secondary hover:text-[var(--ink)] transition-colors cursor-pointer shrink-0"
            >
              <TailorRuleIcon className="w-3.5 h-3.5 text-[var(--signal-sage)] shrink-0" />
              <span>
                {pick(locale, {
                  en: `${effectiveGalleryFitProfile.heightCm} cm`,
                  es: `${effectiveGalleryFitProfile.heightCm} cm`,
                  zh: `${effectiveGalleryFitProfile.heightCm} cm`,
                })}
              </span>
            </button>
          )}
        </div>

        {/* 1-Tap Zero-Modal Height Quick-Calibration Tray (Mobile & Desktop) */}
        {quickHeightTrayOpen && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-2xl ft-card text-[11.5px] animate-page-enter">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono-tech text-[10px] uppercase tracking-[0.12em] ft-muted mr-1">
                {pick(locale, { en: 'Your Height:', es: 'Tu Altura:', zh: '一键换身高:' })}
              </span>
              {[155, 160, 165, 170, 175, 180].map((h) => {
                const active = effectiveGalleryFitProfile.heightCm === h;
                return (
                  <button
                    key={h}
                    type="button"
                    onClick={() =>
                      onUpdateFitProfile({
                        ...fitProfile,
                        heightCm: h,
                        build: h <= 160 ? 'petite' : h >= 178 ? 'tall' : fitProfile.build,
                      })
                    }
                    className={`px-2.5 py-0.5 rounded-full font-mono-tech text-[11px] cursor-pointer ${
                      active ? 'ft-btn-primary' : 'ft-pill'
                    }`}
                  >
                    {h}cm
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {onOpenBestieDuel && (
                <button
                  type="button"
                  onClick={() => {
                    setQuickHeightTrayOpen(false);
                    const hA = effectiveGalleryFitProfile.heightCm;
                    onOpenBestieDuel({
                      heightACm: hA,
                      heightBCm: hA <= 165 ? 174 : 158,
                      category: 'coat',
                      garmentLengthCm: 118,
                    });
                  }}
                  className="text-[11px] font-medium ft-secondary hover:text-[var(--ink)] hover:underline cursor-pointer"
                >
                  {pick(locale, {
                    en: 'Friend Height Duel (/duel) →',
                    es: 'Duelo con Amiga (/duel) →',
                    zh: '闺蜜身高差 PK (/duel) →',
                  })}
                </button>
              )}
              {onOpenFitPassport && (
                <button
                  type="button"
                  onClick={() => {
                    setQuickHeightTrayOpen(false);
                    onOpenFitPassport();
                  }}
                  className="text-[11px] font-medium text-[var(--signal-vermilion)] hover:underline cursor-pointer"
                >
                  {pick(locale, {
                    en: 'Full Passport (/twin) →',
                    es: 'Pasaporte Completo →',
                    zh: '完整衣长护照 (/twin) →',
                  })}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Tier 2: Dedicated Curated Editorial Issues Strip (Full width so issues never collide with categories) */}
        <div className="ft-scroll-strip flex lg:flex-wrap items-center gap-1.5 overflow-x-auto lg:overflow-visible no-scrollbar">
          <span className="text-[10px] font-mono-tech uppercase tracking-[0.16em] ft-muted shrink-0 mr-1">
            {pick(locale, { en: 'Curated Issues', es: 'Ediciones', zh: '策展特辑' })}
          </span>

          {editorialIssueFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setEditorialIssueFilter('all')}
              className="px-2.5 py-1 rounded-full ft-pill text-[11.5px] whitespace-nowrap cursor-pointer"
            >
              {pick(locale, { en: 'All Looks', es: 'Todas', zh: '全部作品' })}
            </button>
          )}

          {EDITORIAL_ISSUES.map((iss, idx) => {
            const active = editorialIssueFilter === iss.id;
            return (
              <button
                key={iss.id}
                type="button"
                onClick={() =>
                  setEditorialIssueFilter((cur) => (cur === iss.id ? 'all' : iss.id))
                }
                className={`px-3 py-1 rounded-full text-[11.5px] whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer ${
                  active ? 'ft-pill-active' : 'ft-pill'
                }`}
              >
                <span className="font-mono-tech text-[10px] ft-muted">
                  0{idx + 1}
                </span>
                <span>
                  {pick(locale, {
                    en: iss.badgeEn.replace(/^Issue\s*0\d\s*·\s*/i, ''),
                    es: iss.badgeEs.replace(/^Edición\s*0\d\s*·\s*/i, ''),
                    zh: iss.badgeZh.replace(/^特辑\s*0\d\s*·\s*/i, ''),
                  })}
                </span>
              </button>
            );
          })}
        </div>

        {activeIssueObj && (() => {
          const locIssue = localizeEditorialIssue(activeIssueObj, locale);
          const isSpeakingIssue = voiceAudio.speakingId === activeIssueObj.id;
          return (
            <div className="rounded-3xl ft-card p-5 sm:p-6 space-y-2.5 animate-page-enter">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="px-2.5 py-0.5 rounded-full text-[10.5px] font-mono-tech text-white"
                    style={{ backgroundColor: activeIssueObj.accentHex }}
                  >
                    {activeIssueObj.code}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full ft-wash text-[11px] ft-secondary">
                    {locIssue.climateTag}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      voiceAudio.speak(activeIssueObj.id, locIssue.voiceNarration, locale)
                    }
                    className="px-3 py-1 rounded-full ft-pill text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {isSpeakingIssue ? (
                      <VolumeX className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
                    )}
                    <span>
                      {isSpeakingIssue
                        ? pick(locale, { en: 'Stop Audio', es: 'Detener', zh: '停止播报' })
                        : pick(locale, {
                            en: 'Listen to Curator Note',
                            es: 'Escuchar Nota',
                            zh: '听策展人幕后语音',
                          })}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setEditorialIssueFilter('all')}
                    className="w-7 h-7 rounded-full ft-wash flex items-center justify-center cursor-pointer"
                    aria-label="Close issue drop"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <h2 className="font-couture text-2xl sm:text-3xl font-medium leading-tight">
                {locIssue.title}
              </h2>
              <p className="text-xs sm:text-[13px] ft-secondary leading-relaxed">
                {locIssue.behindTheSeam}
              </p>
            </div>
          );
        })()}
      </section>

      {/* 3. Zero-Dead-End Gallery Grid (Instant Custom Generation when 0 items match!) */}
      {feedLooks.length === 0 && !searchQuery.trim() ? (
        <section className="grid grid-cols-2 lg:grid-cols-3 gap-x-5 sm:gap-x-8 gap-y-10 sm:gap-y-14">
          {[0, 1, 2, 3, 4, 5].map((idx) => (
            <div key={idx} className="space-y-3 animate-pulse">
              <div className="aspect-[3/4] rounded-[8px] ft-wash" />
              <div className="h-4 w-2/3 rounded ft-wash" />
            </div>
          ))}
        </section>
      ) : filteredGallery.length === 0 ? (
        <div className="rounded-3xl ft-card p-10 sm:p-14 text-center space-y-4">
          <div className="space-y-1.5">
            <p className="font-couture text-2xl sm:text-3xl font-medium">
              {pick(locale, {
                en: `Turn “${searchQuery.trim()}” into a live design right now`,
                es: `Convierte «${searchQuery.trim()}» en un diseño al instante`,
                zh: `把「${searchQuery.trim()}」直接生成一件新作品`,
              })}
            </p>
            <p className="text-xs ft-secondary max-w-md mx-auto">
              {pick(locale, {
                en: 'No catalog look matched that exact phrase — click below to generate its technical flat sketch, XS–XL cut-sheet & fit physics in 1 second ($0 AI tokens).',
                es: 'Ninguna pieza coincide con esa búsqueda: créala al instante con su boceto plano y ficha XS–XL ($0 tokens).',
                zh: '画册中暂无同款——一键即可零成本生成它的平面款式图、XS–XL 推码表与身高实穿评估。',
              })}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              disabled={isGenerating}
              onClick={() => {
                const base = feedLooks[0];
                if (base && searchQuery.trim()) {
                  prefetchChunk('studio-workbench');
                  void onSpeakEdit(searchQuery.trim(), base, true);
                }
              }}
              className="px-5 py-2.5 rounded-full ft-btn-primary text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>
                {pick(locale, {
                  en: `Generate “${searchQuery.trim().slice(0, 28)}” Instantly →`,
                  es: `Generar «${searchQuery.trim().slice(0, 28)}» →`,
                  zh: `立即生成「${searchQuery.trim().slice(0, 22)}」→`,
                })}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setCategoryFilter('all');
                setEditorialIssueFilter('all');
              }}
              className="px-4 py-2.5 rounded-full ft-pill text-xs font-medium cursor-pointer"
            >
              {pick(locale, { en: 'Show All Pieces', es: 'Ver Todo', zh: '查看全部作品' })}
            </button>
          </div>
        </div>
      ) : (
        <section className="grid grid-cols-2 lg:grid-cols-3 gap-x-5 sm:gap-x-8 gap-y-10 sm:gap-y-14">
          {filteredGallery.map((item) => (
            <GalleryPieceCard
              key={item.id}
              item={item}
              liked={likedIds.has(item.slug || item.id)}
              locale={locale}
              fitHeightCm={effectiveGalleryFitProfile.heightCm}
              fitBuild={effectiveGalleryFitProfile.build}
              fitPref={effectiveGalleryFitProfile.fitPref}
              fitUnit={effectiveGalleryFitProfile.unit}
              onOpenLook={handleOpenLook}
              onToggleLike={onToggleLike}
              onOpenDesignerCard={onOpenDesignerCard}
            />
          ))}
        </section>
      )}

      {/* 4. Quiet Utility & Open Ecosystem Footer (Clean typography, zero icon clutter) */}
      <footer className="pt-10 border-t border-[var(--whisper-line)] flex flex-col md:flex-row md:items-center justify-between gap-5 text-[12px] ft-secondary">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {onOpenStoreFitVerdict && (
            <button
              type="button"
              onPointerEnter={() => prefetchChunk('store-fit')}
              onClick={() => onOpenStoreFitVerdict()}
              className="hover:text-[var(--ink)] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <TailorRuleIcon className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
              <span>
                {pick(locale, {
                  en: 'Check Any Store Size (/fit)',
                  es: 'Medir Otra Tienda (/fit)',
                  zh: '测任意网店衣长 (/fit)',
                })}
              </span>
            </button>
          )}

          {onOpenCapsuleBuilder && (
            <button
              type="button"
              onPointerEnter={() => prefetchChunk('capsule')}
              onClick={onOpenCapsuleBuilder}
              className="hover:text-[var(--ink)] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <CapsuleTriptychIcon className="w-3.5 h-3.5 text-[var(--signal-sage)]" />
              <span>
                {pick(locale, {
                  en: '3-Piece City Capsule (/capsule)',
                  es: 'Cápsula 3 Piezas (/capsule)',
                  zh: '身高×城市胶囊 (/capsule)',
                })}
              </span>
            </button>
          )}

          <button
            type="button"
            onMouseEnter={() => {
              void import('./AiImportModal');
            }}
            onClick={onOpenAiImportModal}
            className="hover:text-[var(--ink)] transition-colors cursor-pointer"
          >
            {pick(locale, {
              en: 'Paste from Your AI',
              es: 'Importar desde tu IA',
              zh: '导入个人 AI 方案',
            })}
          </button>

          <button
            type="button"
            onPointerEnter={() => prefetchChunk('protocol')}
            onClick={onOpenProtocolHub}
            className="hover:text-[var(--ink)] transition-colors cursor-pointer"
          >
            {pick(locale, {
              en: 'Connect Your AI / 12-Tool MCP',
              es: 'Conectar tu IA / MCP',
              zh: '开发者与 12 工具 MCP 接入',
            })}
          </button>

          {onOpenSupportModal && (
            <button
              type="button"
              onPointerEnter={() => prefetchChunk('support')}
              onClick={() => onOpenSupportModal('patron')}
              className="hover:text-[var(--ink)] transition-colors cursor-pointer"
            >
              {pick(locale, {
                en: 'Support Public-Good & Studio Pro',
                es: 'Apoyar Proyecto & Studio Pro',
                zh: '公益资助与 Studio Pro',
              })}
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] ft-muted">
          <span>{CREATOR_CONFIG.creatorName}</span>
          {CREATOR_CONFIG.links.map((l) => (
            <a
              key={l.id}
              href={l.url}
              target="_blank"
              rel="noreferrer"
              className="hover:text-[var(--ink)] transition-colors"
            >
              {l.id === 'github' ? 'GitHub' : l.id.toUpperCase()}
            </a>
          ))}
        </div>
      </footer>

      <Suspense fallback={null}>
        {newDesignOpen && (
          <NewDesignModal
            open={newDesignOpen}
            locale={locale}
            isGenerating={isGenerating}
            onCreateFromPhoto={async (payload) => {
              prefetchChunk('studio-workbench');
              await onCreateFromPhoto(payload);
            }}
            onCreateFromBrief={async (brief) => {
              const base = feedLooks[0];
              if (base) {
                prefetchChunk('studio-workbench');
                await onSpeakEdit(brief, base, true);
              }
            }}
            onClose={() => setNewDesignOpen(false)}
          />
        )}
        {playbookState && (
          <AiPlaybookModal
            open={Boolean(playbookState)}
            design={playbookState.design}
            customVisualPrompt={playbookState.customVisualPrompt}
            variantLabel={playbookState.variantLabel}
            previewImageUrl={playbookState.previewImageUrl}
            defaultStudioHandle={authorHandle}
            locale={locale}
            onOpenMyCard={(h) => onOpenDesignerCard(h)}
            onOpenProtocolHub={onOpenProtocolHub}
            onOpenSupportModal={onOpenSupportModal}
            onClose={() => setPlaybookState(null)}
          />
        )}
      </Suspense>
    </div>
  );
};
