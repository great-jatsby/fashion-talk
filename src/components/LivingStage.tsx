import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  Heart,
  Loader2,
  Play,
  Plus,
  Search,
  Sparkles,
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
import {
  buildGlobalSizeAndLengthPassport,
  convertFlatLayHalfChest,
  FLAT_LAY_PIT_TO_PIT_PRESETS_IN,
  FlatLayGarmentEaseKind,
} from '../engine/internationalSizeRosetta';
import { prefetchChunk } from '../engine/instantPrefetch';
import { copyTextSafe } from '../engine/nativeShare';
import { USUAL_SIZE_TIERS, UsualSizeTier } from '../engine/usualSizeRosetta';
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
import { CapsuleTriptychIcon, TailorRuleIcon, WovenLabelIcon } from './AtelierIcons';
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
  const [flatLayHalfIn, setFlatLayHalfIn] = useState<number>(19);
  const [flatLayEaseKind, setFlatLayEaseKind] = useState<FlatLayGarmentEaseKind>('top');
  const [copiedSizeCard, setCopiedSizeCard] = useState(false);
  const quickRosettaTier: UsualSizeTier = fitProfile.usualSize ?? 'S';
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
            <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10.5px] uppercase tracking-[0.16em] text-[var(--signal-vermilion)]">
              <WovenLabelIcon className="w-3.5 h-3.5" />
              {pick(locale, {
                en: 'WEB AI TOOL · BROWSER OR ANY AI AGENT',
                es: 'HERRAMIENTA WEB IA · NAVEGADOR O CUALQUIER IA',
                zh: '时尚 WEB AI 工具 · 免技术点选即用，或交由任意 AI 调用',
              })}
            </span>
            <h1
              className="font-couture font-medium tracking-[-0.024em] leading-[1.04]"
              style={{ fontSize: 'clamp(2.05rem, 6.2vw, 3.65rem)' }}
            >
              {pick(locale, {
                en: (
                  <>
                    See every cut.{' '}
                    <span className="italic font-normal text-[var(--signal-vermilion)]">
                      Share your studio.
                    </span>
                  </>
                ),
                es: (
                  <>
                    Entiende cada corte.{' '}
                    <span className="italic font-normal text-[var(--signal-vermilion)]">
                      Comparte tu estudio.
                    </span>
                  </>
                ),
                zh: (
                  <>
                    看清每一处剪裁，
                    <span className="text-[var(--signal-vermilion)]">十秒装扮工作室名片。</span>
                  </>
                ),
              })}
            </h1>

            <p className="text-[13.5px] sm:text-[14.5px] ft-secondary leading-relaxed max-w-[44ch]">
              {pick(locale, {
                en: 'No typing or tech skills needed: tap to get a WhatsApp-ready studio card, create garment specs from a photo, or check any store size.',
                es: 'Sin tecnicismos ni escribir: crea tu tarjeta para WhatsApp, diseña desde una foto o mide cualquier talla de tienda.',
                zh: '无需懂技术、不用敲复杂指令：点选标签即可拿到可发 WhatsApp 的工作室数字名片、传图做设计，或实测网购尺码。',
              })}
            </p>
          </div>

          {/* 3 Self-Explanatory Zero-Typing Human Entry Cards (Replaces intimidating multi-syntax CLI Omnibox!) */}
          <div className="space-y-2">
            {onOpenQuickLaunch && (
              <button
                type="button"
                onPointerEnter={() => prefetchChunk('quickstart')}
                onClick={() => onOpenQuickLaunch('preview')}
                className="w-full px-4 py-3 rounded-2xl ft-btn-primary text-left flex items-center justify-between gap-3 cursor-pointer shadow-sm group"
              >
                <div className="min-w-0">
                  <div className="text-[13.5px] font-semibold leading-snug flex items-center gap-2">
                    <WovenLabelIcon className="w-4 h-4 shrink-0" />
                    <span className="truncate">
                      {pick(locale, {
                        en: 'Get My Studio Card (10s · WhatsApp Ready)',
                        es: 'Crear Mi Tarjeta de Estudio (10s · WhatsApp)',
                        zh: '10 秒领工作室数字名片（直发 WhatsApp / IG）',
                      })}
                    </span>
                  </div>
                  <p className="text-[11.5px] opacity-80 truncate mt-0.5">
                    {pick(locale, {
                      en: 'Tap theme & style chips, get an instant link — zero signup',
                      es: 'Elige color y estilo con 1 toque, enlace al instante sin registro',
                      zh: '免登录 · 点选配色与徽章即拿专属链接，一键转发客户',
                    })}
                  </p>
                </div>
                <ArrowUpRight className="w-4 h-4 shrink-0 opacity-85 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
              </button>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onPointerEnter={() => prefetchChunk('new-design')}
                onClick={() => setNewDesignOpen(true)}
                disabled={isGenerating}
                className="px-3.5 py-3 rounded-2xl ft-card hover:border-[var(--ink)] text-left flex items-center justify-between gap-2 cursor-pointer transition-colors group"
              >
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold leading-snug inline-flex items-center gap-1.5">
                    {isGenerating ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    ) : (
                      <Plus className="w-3.5 h-3.5 text-[var(--signal-vermilion)] shrink-0" />
                    )}
                    <span className="truncate">
                      {pick(locale, {
                        en: 'Design from Photo / Chips',
                        es: 'Diseñar con Foto / Chips',
                        zh: '传图 / 点标签做设计',
                      })}
                    </span>
                  </div>
                  <p className="text-[11px] ft-muted truncate mt-0.5">
                    {pick(locale, {
                      en: 'Cut-sheet & 1:1 .DXF, zero typing',
                      es: 'Tabla XS–XL y .DXF sin escribir',
                      zh: '免打字生成尺寸表与 1:1 纸样',
                    })}
                  </p>
                </div>
                <ArrowUpRight className="w-3.5 h-3.5 ft-muted group-hover:text-[var(--ink)] shrink-0" />
              </button>

              {onOpenStoreFitVerdict && (
                <button
                  type="button"
                  onPointerEnter={() => prefetchChunk('store-fit')}
                  onClick={() => onOpenStoreFitVerdict()}
                  className="px-3.5 py-3 rounded-2xl ft-card hover:border-[var(--signal-sage)] text-left flex items-center justify-between gap-2 cursor-pointer transition-colors group"
                >
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold leading-snug inline-flex items-center gap-1.5">
                      <TailorRuleIcon className="w-3.5 h-3.5 text-[var(--signal-sage)] shrink-0" />
                      <span className="truncate">
                        {pick(locale, {
                          en: 'Check Store Size Fit',
                          es: 'Medir Talla de Tienda',
                          zh: '测网店尺码防退货',
                        })}
                      </span>
                    </div>
                    <p className="text-[11px] ft-muted truncate mt-0.5">
                      {pick(locale, {
                        en: 'Tap Usual S/M/L or 1-tap paste',
                        es: 'Elige tu talla S/M/L o pega tabla',
                        zh: '点常穿尺码或一键贴尺码表',
                      })}
                    </p>
                  </div>
                  <ArrowUpRight className="w-3.5 h-3.5 ft-muted group-hover:text-[var(--ink)] shrink-0" />
                </button>
              )}
            </div>
          </div>

          {/* Quiet Secondary Row: Let ChatGPT/Claude Operate This Tool + 24s Film */}
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            {onOpenQuickLaunch && (
              <button
                type="button"
                onPointerEnter={() => prefetchChunk('quickstart')}
                onClick={() => onOpenQuickLaunch('deploy')}
                className="px-3.5 py-1.5 rounded-full ft-wash hover:bg-[var(--surface-deep)] text-[11.5px] font-medium ft-secondary hover:text-[var(--ink)] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Sparkles className="w-3 h-3 text-[var(--signal-vermilion)]" />
                <span>
                  {pick(locale, {
                    en: 'Use With ChatGPT / Claude / Any AI →',
                    es: 'Usar con ChatGPT / Claude / Tu IA →',
                    zh: '交给 ChatGPT / Claude / 你的 AI 操作 →',
                  })}
                </span>
              </button>
            )}

            {onOpenDemoModal && (
              <button
                type="button"
                onPointerEnter={() => prefetchChunk('demo')}
                onClick={onOpenDemoModal}
                className="px-3 py-1.5 rounded-full ft-pill text-[11.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3 h-3 text-[var(--signal-vermilion)] fill-current" />
                <span>
                  {pick(locale, {
                    en: '24s Film',
                    es: 'Film 24s',
                    zh: '24秒短片',
                  })}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setQuickHeightTrayOpen((v) => !v)}
              className="px-3 py-1.5 rounded-full ft-pill text-[11.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <TailorRuleIcon className="w-3 h-3 text-[var(--signal-sage)]" />
              <span>
                {pick(locale, {
                  en: 'US/EU/IT/JP Size & cm Guide',
                  es: 'Tabla Global US/EU/IT/JP y cm',
                  zh: '7 国尺码 & 黄金衣长速查',
                })}
              </span>
            </button>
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

      {/* 2. Calm Archive Filter & Optional Quick Search / Size-Paste Bar (Zero Duplicated Bento Grid!) */}
      <section className="pt-5 border-t border-[var(--whisper-line)] space-y-3">
        {/* Tier 1: Garment Silhouette Categories + Compact Search/Paste Input + Height Pill */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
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

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div
              onPointerEnter={() => void ensureOmniboxAssistantLoaded()}
              className="flex-1 sm:w-64 flex items-center gap-2 rounded-full ft-card px-3 py-1.5 focus-within:ring-2 focus-within:ring-[var(--pill-active-ring)] transition-all min-w-0"
            >
              <Search className="w-3.5 h-3.5 ft-muted shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onFocus={() => void ensureOmniboxAssistantLoaded()}
                onChange={(e) => setSearchQuery(e.target.value)}
                onPaste={(e) => {
                  const clip = e.clipboardData?.getData('text/plain');
                  if (clip && /[\r\n\t]/.test(clip)) {
                    e.preventDefault();
                    setSearchQuery(clip);
                  }
                }}
                placeholder={pick(locale, {
                  en: 'Filter looks, @studio, or paste size…',
                  es: 'Filtrar looks, @estudio o pegar talla…',
                  zh: '搜款式、@名片，或直接粘贴尺码…',
                })}
                className="flex-1 bg-transparent text-xs placeholder:text-[var(--ink-muted)] focus:outline-none min-w-0"
                aria-label="Filter looks, lookup studio, or paste store size chart"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="w-5 h-5 rounded-full ft-wash ft-muted flex items-center justify-center cursor-pointer shrink-0"
                  aria-label="Clear filter"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {onOpenFitPassport && (
              <button
                type="button"
                onClick={() => setQuickHeightTrayOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-mono-tech transition-colors cursor-pointer shrink-0 ${
                  quickHeightTrayOpen
                    ? 'ft-btn-primary font-semibold'
                    : 'ft-wash hover:bg-[var(--surface-deep)] ft-secondary hover:text-[var(--ink)]'
                }`}
              >
                <TailorRuleIcon className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {effectiveGalleryFitProfile.heightCm}cm · {quickRosettaTier}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Inline Smart Response Cards (Appear ONLY when user actively pastes a size chart, duel, or @handle) */}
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
            {onOpenBestieDuel && (
              <button
                type="button"
                onClick={() => onOpenBestieDuel(inlineBestieDuel.spec)}
                className="text-xs font-medium text-[var(--signal-vermilion)] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>
                  {pick(locale, {
                    en: 'Open Interactive Bestie Duel (/duel) →',
                    es: 'Abrir Duelo con Amiga (/duel) →',
                    zh: '打开闺蜜同款对比器 (/duel) →',
                  })}
                </span>
              </button>
            )}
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
                onClick={() => {
                  if (omniboxIntent.plainCardSearch && onOpenPreviewCard) {
                    const rawSearch = omniboxIntent.plainCardSearch;
                    const fallbackHandle = omniboxIntent.handle;
                    void import('../engine/aiUrlBridge').then(({ parsePlainCardUrlToDraft }) => {
                      const draft = parsePlainCardUrlToDraft(rawSearch, locale, fallbackHandle);
                      if (draft) onOpenPreviewCard(draft);
                      else onOpenDesignerCard(fallbackHandle);
                    });
                    setSearchQuery('');
                    return;
                  }
                  if (omniboxIntent.previewToken && onOpenPreviewCard) {
                    const tok = omniboxIntent.previewToken;
                    const fallbackHandle = omniboxIntent.handle;
                    void import('../engine/cardPreviewCodec').then(({ decodeCardPreviewToken }) => {
                      const draft = decodeCardPreviewToken(tok);
                      if (draft) onOpenPreviewCard(draft);
                      else onOpenDesignerCard(fallbackHandle);
                    });
                    setSearchQuery('');
                    return;
                  }
                  onOpenDesignerCard(omniboxIntent.handle);
                }}
                className="px-3 py-1.5 rounded-full ft-btn-primary text-[11px] font-medium cursor-pointer"
              >
                {pick(locale, { en: 'Open Studio Card →', es: 'Ver Estudio →', zh: '打开该名片 →' })}
              </button>
              {onOpenPreviewCard && (
                <button
                  type="button"
                  onClick={() => {
                    const targetHandle = omniboxIntent.handle;
                    const prettyName = targetHandle
                      .split(/[_-]+/)
                      .filter(Boolean)
                      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
                      .join(' ');
                    void import('../engine/cardPreviewCodec').then(
                      ({ createCleanZeroTypingStudioDraft }) => {
                        const cleanDraft = createCleanZeroTypingStudioDraft({
                          displayName: prettyName || `@${targetHandle}`,
                          locale,
                        });
                        onOpenPreviewCard({
                          ...cleanDraft,
                          handle: targetHandle,
                        });
                      },
                    );
                  }}
                  className="px-3 py-1.5 rounded-full ft-pill text-[11px] font-medium cursor-pointer"
                >
                  {pick(locale, {
                    en: 'Decorate as My New Card',
                    es: 'Decorar como Mi Tarjeta',
                    zh: '装扮为我的名片',
                  })}
                </button>
              )}
            </div>
          </div>
        )}

        {inlineHeightPassport && omniboxIntent.kind === 'height-calibration' && (
          <div className="rounded-2xl ft-card p-3.5 border border-[var(--signal-vermilion)]/30 flex flex-wrap items-center justify-between gap-2.5 text-xs animate-page-enter">
            <span className="font-medium">
              {pick(locale, {
                en: `${omniboxIntent.heightCm}cm (${cmToFeetInches(omniboxIntent.heightCm)}) · Golden Midi Coat: ${inlineHeightPassport.midiSweetCm[0]}–${inlineHeightPassport.midiSweetCm[1]}cm`,
                es: `${omniboxIntent.heightCm}cm · Largo Midi Ideal: ${inlineHeightPassport.midiSweetCm[0]}–${inlineHeightPassport.midiSweetCm[1]}cm`,
                zh: `${omniboxIntent.heightCm}cm 黄金风衣甜区：${inlineHeightPassport.midiSweetCm[0]}–${inlineHeightPassport.midiSweetCm[1]}cm`,
              })}
            </span>
            <button
              type="button"
              onClick={() => {
                onUpdateFitProfile(effectiveGalleryFitProfile);
                onOpenFitPassport?.();
              }}
              className="px-3 py-1 rounded-full ft-btn-primary text-[11px] font-medium cursor-pointer shrink-0"
            >
              {pick(locale, { en: 'Open Passport →', es: 'Ver Pasaporte →', zh: '查看衣长护照 →' })}
            </button>
          </div>
        )}

        {omniboxIntent.kind === 'tool-deep-link' && onOpenToolDeepLink && (
          <div className="rounded-2xl ft-card p-3.5 flex items-center justify-between gap-2 text-xs animate-page-enter">
            <span className="ft-secondary truncate">
              {pick(locale, {
                en: `Shared /${omniboxIntent.tool} link detected:`,
                es: `Enlace /${omniboxIntent.tool} detectado:`,
                zh: `识别到 /${omniboxIntent.tool} 链接：`,
              })}
            </span>
            <button
              type="button"
              onClick={() => {
                onOpenToolDeepLink(omniboxIntent.tool, omniboxIntent.search);
                setSearchQuery('');
              }}
              className="px-3 py-1 rounded-full ft-btn-primary text-[11px] font-medium cursor-pointer shrink-0"
            >
              {pick(locale, { en: 'Open →', es: 'Abrir →', zh: '打开 →' })}
            </button>
          </div>
        )}

        {omniboxIntent.kind === 'share-link' && onImportShareInput && (
          <div className="rounded-2xl ft-card p-3.5 flex items-center justify-between gap-2 text-xs animate-page-enter">
            <span className="ft-secondary truncate">
              {pick(locale, {
                en: 'Shared garment link detected:',
                es: 'Enlace de diseño detectado:',
                zh: '识别到作品分享链接：',
              })}
            </span>
            <button
              type="button"
              onClick={() => {
                onImportShareInput(omniboxIntent.rawInput);
                setSearchQuery('');
              }}
              className="px-3 py-1 rounded-full ft-btn-primary text-[11px] font-medium cursor-pointer shrink-0"
            >
              {pick(locale, { en: 'Open Piece →', es: 'Abrir →', zh: '载入改款 →' })}
            </button>
          </div>
        )}

        {/* 2-Tap Zero-Modal Instant Height Golden Lengths & 7-Region Global Size Rosetta Card */}
        {quickHeightTrayOpen && (() => {
          const siteOrigin =
            typeof window !== 'undefined' && window.location.origin.startsWith('http')
              ? window.location.origin
              : 'https://fashiontalk.app';
          const globalPassport = buildGlobalSizeAndLengthPassport(
            quickRosettaTier,
            effectiveGalleryFitProfile.heightCm,
            effectiveGalleryFitProfile.build,
            locale,
            siteOrigin,
          );
          return (
            <div className="p-3.5 sm:p-4 rounded-2xl ft-card space-y-3 text-xs animate-page-enter">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono-tech text-[10px] uppercase tracking-[0.12em] ft-muted mr-0.5">
                    {pick(locale, { en: 'Height:', es: 'Altura:', zh: '身高:' })}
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

                <div className="flex flex-wrap items-center gap-1">
                  <span className="font-mono-tech text-[10px] uppercase tracking-[0.12em] ft-muted mr-0.5">
                    {pick(locale, { en: 'Size:', es: 'Talla:', zh: '常穿码:' })}
                  </span>
                  {USUAL_SIZE_TIERS.map((tier) => {
                    const active = quickRosettaTier === tier;
                    return (
                      <button
                        key={tier}
                        type="button"
                        onClick={() =>
                          onUpdateFitProfile({
                            ...fitProfile,
                            usualSize: tier,
                          })
                        }
                        className={`px-2.5 py-0.5 rounded-full font-mono-tech text-[11px] cursor-pointer ${
                          active ? 'ft-btn-primary font-semibold' : 'ft-pill'
                        }`}
                      >
                        {tier}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <div className="p-2.5 rounded-xl ft-wash space-y-1">
                  <span className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[var(--signal-vermilion)] block">
                    {pick(locale, {
                      en: `7-REGION EQUIVALENCE · SIZE ${globalPassport.tier}`,
                      es: `EQUIVALENCIA GLOBAL · TALLA ${globalPassport.tier}`,
                      zh: `7 国尺码精准对照 · 常穿 ${globalPassport.tier} 码`,
                    })}
                  </span>
                  <p className="font-mono-tech text-[11.5px] font-semibold">
                    {globalPassport.regionsInlineLine}
                  </p>
                  <p className="text-[11px] ft-secondary">
                    {pick(locale, {
                      en: `Ref Contours: Bust ${globalPassport.contoursCm.bustCm}cm (${globalPassport.contoursInch.bustIn}") · Waist ${globalPassport.contoursCm.waistCm}cm (${globalPassport.contoursInch.waistIn}") · Hip ${globalPassport.contoursCm.hipCm}cm (${globalPassport.contoursInch.hipIn}")`,
                      es: `Contornos Ref: Pecho ${globalPassport.contoursCm.bustCm}cm · Cintura ${globalPassport.contoursCm.waistCm}cm · Cadera ${globalPassport.contoursCm.hipCm}cm`,
                      zh: `参考净围度：胸围 ${globalPassport.contoursCm.bustCm}cm · 腰围 ${globalPassport.contoursCm.waistCm}cm · 臀围 ${globalPassport.contoursCm.hipCm}cm`,
                    })}
                  </p>
                </div>

                <div className="p-2.5 rounded-xl ft-wash space-y-1">
                  <span className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[var(--signal-sage)] block">
                    {pick(locale, {
                      en: `GOLDEN NO-RETURN LENGTHS · ${globalPassport.heightCm}CM (${globalPassport.heightImperial})`,
                      es: `LARGOS IDEALES SIN ARRASTRE · ${globalPassport.heightCm}CM`,
                      zh: `${globalPassport.heightCm}CM 买前不踩雷黄金衣长甜区`,
                    })}
                  </span>
                  <p className="font-mono-tech text-[11.5px] font-semibold">
                    {pick(locale, {
                      en: `Top ${globalPassport.topSweetCm[0]}–${globalPassport.topSweetCm[1]}cm · Blazer ${globalPassport.blazerSweetCm[0]}–${globalPassport.blazerSweetCm[1]}cm · Midi ${globalPassport.midiSweetCm[0]}–${globalPassport.midiSweetCm[1]}cm`,
                      es: `Top ${globalPassport.topSweetCm[0]}–${globalPassport.topSweetCm[1]}cm · Blazer ${globalPassport.blazerSweetCm[0]}–${globalPassport.blazerSweetCm[1]}cm · Midi ${globalPassport.midiSweetCm[0]}–${globalPassport.midiSweetCm[1]}cm`,
                      zh: `短上衣 ${globalPassport.topSweetCm[0]}–${globalPassport.topSweetCm[1]}cm · 西装 ${globalPassport.blazerSweetCm[0]}–${globalPassport.blazerSweetCm[1]}cm · 中长款 ${globalPassport.midiSweetCm[0]}–${globalPassport.midiSweetCm[1]}cm`,
                    })}
                  </p>
                  <p className="text-[11px] ft-secondary">
                    {pick(locale, {
                      en: `Flat-Shoe Maxi Ceiling: <= ${globalPassport.noDragMaxiCeilingCm}cm (zero floor drag)`,
                      es: `Límite Maxi en Planos: <= ${globalPassport.noDragMaxiCeilingCm}cm (sin arrastrar)`,
                      zh: `平底鞋不拖地极限衣长：<= ${globalPassport.noDragMaxiCeilingCm}cm`,
                    })}
                  </p>
                </div>
              </div>

              {/* 1-Tap Pit-to-Pit Flat-Lay Half-Chest (Inches / cm) -> Full Circumference & Size Matcher */}
              {(() => {
                const flatLay = convertFlatLayHalfChest(
                  flatLayHalfIn,
                  'in',
                  flatLayEaseKind,
                  effectiveGalleryFitProfile.build,
                  locale,
                );
                return (
                  <div className="p-2.5 rounded-xl ft-wash space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1">
                        <span className="font-mono-tech text-[10px] uppercase tracking-[0.12em] ft-muted mr-1">
                          {pick(locale, {
                            en: 'Pit-to-Pit Flat (×2):',
                            es: 'Sisa Plana (×2):',
                            zh: '平铺单面胸宽换算 (×2):',
                          })}
                        </span>
                        {FLAT_LAY_PIT_TO_PIT_PRESETS_IN.map((inchVal) => {
                          const active = Math.abs(flatLayHalfIn - inchVal) < 0.05;
                          return (
                            <button
                              key={inchVal}
                              type="button"
                              onClick={() => setFlatLayHalfIn(inchVal)}
                              className={`px-2 py-0.5 rounded-full font-mono-tech text-[10.5px] cursor-pointer ${
                                active ? 'ft-btn-primary font-semibold' : 'ft-card ft-secondary'
                              }`}
                            >
                              {inchVal}&quot; ({Math.round(inchVal * 2.54)}cm)
                            </button>
                          );
                        })}
                      </div>
                      <div className="inline-flex items-center rounded-full ft-card p-0.5 text-[10.5px]">
                        <button
                          type="button"
                          onClick={() => setFlatLayEaseKind('top')}
                          className={`px-2 py-0.5 rounded-full cursor-pointer ${
                            flatLayEaseKind === 'top' ? 'ft-btn-primary font-medium' : 'ft-muted'
                          }`}
                        >
                          {pick(locale, { en: 'Top / Dress', es: 'Top / Vestido', zh: '上衣/裙装' })}
                        </button>
                        <button
                          type="button"
                          onClick={() => setFlatLayEaseKind('outer')}
                          className={`px-2 py-0.5 rounded-full cursor-pointer ${
                            flatLayEaseKind === 'outer' ? 'ft-btn-primary font-medium' : 'ft-muted'
                          }`}
                        >
                          {pick(locale, { en: 'Coat / Blazer', es: 'Abrigo / Blazer', zh: '大衣/外套' })}
                        </button>
                      </div>
                    </div>
                    <p className="text-[11px] ft-secondary font-medium">
                      {flatLay.summaryText}
                    </p>
                  </div>
                );
              })()}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={async () => {
                    if (await copyTextSafe(globalPassport.shareableCheatSheet)) {
                      setCopiedSizeCard(true);
                      window.setTimeout(() => setCopiedSizeCard(false), 2000);
                      onNotify(
                        pick(locale, {
                          en: 'Copied your 7-region size & golden cm cheat-sheet!',
                          es: '¡Tarjeta de tallas y largos ideales copiada!',
                          zh: '已复制你的专属 7 国尺码 & 黄金衣长速查卡！',
                        }),
                      );
                    }
                  }}
                  className="px-3 py-1 rounded-full ft-pill text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedSizeCard ? (
                    <Check className="w-3 h-3 text-[var(--signal-sage)]" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>
                    {copiedSizeCard
                      ? pick(locale, { en: 'Copied ✓', es: 'Copiado ✓', zh: '已复制 ✓' })
                      : pick(locale, {
                          en: 'Copy My Size & cm Card',
                          es: 'Copiar Mi Guía de Tallas',
                          zh: '复制我的尺码与衣长卡',
                        })}
                  </span>
                </button>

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
            </div>
          );
        })()}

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
