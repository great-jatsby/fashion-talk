import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { ActiveSubSpaceIndicator, MinimalHeader, PrimaryView } from './components/MinimalHeader';
import { MobileBottomDock } from './components/MobileBottomDock';
import {
  resolvePrimaryNavDirection,
  runAtelierViewTransition,
} from './engine/viewTransition';
import type { SupportModalFocus } from './components/SupportProjectModal';
import { pick, t } from './data/i18n';
import {
  fetchAuthSession,
  fetchDesignBySlug,
  isConvexEnabled,
  subscribeDesignersDirectory,
  subscribePublicShowcase,
} from './engine/convexCore';
import type { PhotoCreationPayload } from './components/NewDesignModal';
import { DEFAULT_FIT_PROFILE } from './engine/fitDefaults';
import type { FitEvaluationResult } from './engine/fitPhysics';
import type { StudioCardPreviewDraft } from './engine/cardPreviewCodec';
import {
  BestieDuelSpec,
  CapsuleSpec,
  parseCapsuleSpecFromSearch,
  parseDuelSpecFromSearch,
  parseFitPassportFromSearch,
  parseStoreFitSpecFromSearch,
  StoreFitSpec,
} from './engine/urlSpecCodecs';
import {
  QuickstartTab,
  resolveDocumentTitle,
  resolveFaultTolerantRoute,
} from './engine/routeResolver';
import { schedulePostLcpIdlePrefetch } from './engine/instantPrefetch';
import { safeSaveDesignsToLocalStorage } from './engine/clientStorageGuard';
import {
  readSwrDesigners,
  readSwrFeed,
  writeSwrDesigners,
  writeSwrFeed,
} from './engine/swrCache';
import {
  AuthSessionState,
  BackdropMood,
  BYOKConfig,
  DesignerDirectoryEntry,
  FashionDesign,
  Locale,
  StudioBackdrop,
  UserFitProfile,
} from './types/fashion';

// Code-split primary views & overlays so non-Explore routes (/embed/*, /@handle, /studios) boot ultra-lean!
const LivingStage = lazy(() =>
  import('./components/LivingStage').then((m) => ({ default: m.LivingStage })),
);
const AgentDrawer = lazy(() =>
  import('./components/AgentDrawer').then((m) => ({ default: m.AgentDrawer })),
);
const AiImportModal = lazy(() =>
  import('./components/AiImportModal').then((m) => ({ default: m.AiImportModal })),
);
const ArchiveView = lazy(() =>
  import('./components/ArchiveView').then((m) => ({ default: m.ArchiveView })),
);
const AuthModal = lazy(() =>
  import('./components/AuthModal').then((m) => ({ default: m.AuthModal })),
);
const BespokeSpecModal = lazy(() =>
  import('./components/BespokeSpecModal').then((m) => ({ default: m.BespokeSpecModal })),
);
const DesignerCardView = lazy(() =>
  import('./components/DesignerCardView').then((m) => ({ default: m.DesignerCardView })),
);
const DesignersDirectory = lazy(() =>
  import('./components/DesignersDirectory').then((m) => ({ default: m.DesignersDirectory })),
);
const EmbedFitWidgetView = lazy(() =>
  import('./components/EmbedFitWidgetView').then((m) => ({ default: m.EmbedFitWidgetView })),
);
const PosterModal = lazy(() =>
  import('./components/PosterModal').then((m) => ({ default: m.PosterModal })),
);
const ProtocolHubView = lazy(() =>
  import('./components/ProtocolHubView').then((m) => ({ default: m.ProtocolHubView })),
);
const PublishModal = lazy(() =>
  import('./components/PublishModal').then((m) => ({ default: m.PublishModal })),
);
const StudioLookUploadModal = lazy(() =>
  import('./components/StudioLookUploadModal').then((m) => ({ default: m.StudioLookUploadModal })),
);
const LanguageBackdropModal = lazy(() =>
  import('./components/LanguageBackdropModal').then((m) => ({ default: m.LanguageBackdropModal })),
);
const SupportProjectModal = lazy(() =>
  import('./components/SupportProjectModal').then((m) => ({ default: m.SupportProjectModal })),
);
const DemoReelModal = lazy(() =>
  import('./components/DemoReelModal').then((m) => ({ default: m.DemoReelModal })),
);
const FitPassportModal = lazy(() =>
  import('./components/FitPassportModal').then((m) => ({ default: m.FitPassportModal })),
);
const StoreFitVerdictModal = lazy(() =>
  import('./components/StoreFitVerdictModal').then((m) => ({
    default: m.StoreFitVerdictModal,
  })),
);
const CapsuleWardrobeModal = lazy(() =>
  import('./components/CapsuleWardrobeModal').then((m) => ({
    default: m.CapsuleWardrobeModal,
  })),
);
const BestieDuelModal = lazy(() =>
  import('./components/BestieDuelModal').then((m) => ({
    default: m.BestieDuelModal,
  })),
);
const QuickLaunchModal = lazy(() =>
  import('./components/QuickLaunchModal').then((m) => ({ default: m.QuickLaunchModal })),
);

let cachedSeedGallery: FashionDesign[] | null = null;
let seedGalleryPromise: Promise<FashionDesign[]> | null = null;
function loadSeedGalleryAsync(): Promise<FashionDesign[]> {
  if (cachedSeedGallery) return Promise.resolve(cachedSeedGallery);
  if (!seedGalleryPromise) {
    seedGalleryPromise = import('./data/seedGallery')
      .then((m) => {
        cachedSeedGallery = m.SEED_GALLERY;
        return m.SEED_GALLERY;
      })
      .catch(() => {
        seedGalleryPromise = null;
        return [];
      });
  }
  return seedGalleryPromise;
}

if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/embed/')) {
  void loadSeedGalleryAsync();
}

const INITIAL_BYOK_CONFIG: BYOKConfig = {
  provider: 'local',
  apiKey: '',
  baseUrl: 'https://api.openai.com/v1',
  chatModel: 'gpt-4o-mini',
  imageModel: 'gpt-image-1',
  enableImageGen: false,
  customAgentUrl: '',
  customAgentHeaders: '',
  authorHandle: '@atelier_guest',
};

const STORAGE_KEYS = {
  userDesigns: 'fashion-talk:user-designs:v1',
  config: 'fashion-talk:byok-config:v1',
  likes: 'fashion-talk:likes:v1',
  locale: 'fashion-talk:locale:v2', // v2 defaults cleanly to English ('en')
  backdrop: 'fashion-talk:backdrop:v1',
  sessionToken: 'fashion-talk:session-token:v1',
  fitProfile: 'fashion-talk:fit-profile:v1',
};

function loadStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function getNextIssueCode(designs: FashionDesign[]): string {
  let maxNum = 100;
  for (const d of designs) {
    const match = /^FT-(\d+)$/i.exec(d.issueCode || '');
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `FT-${String(maxNum + 1).padStart(3, '0')}`;
}

function readSubdomainMeta(): string | null {
  if (typeof document === 'undefined') return null;
  return (
    document
      .querySelector('meta[name="ft-subdomain-handle"]')
      ?.getAttribute('content')
      ?.trim() || null
  );
}

export function App() {
  const initialRoute = useMemo(
    () =>
      typeof window !== 'undefined'
        ? resolveFaultTolerantRoute(
            window.location.pathname,
            window.location.search,
            readSubdomainMeta(),
          )
        : { kind: 'explore' as const },
    [],
  );
  const embedSlug = initialRoute.kind === 'embed' ? initialRoute.slug : null;
  const initialDesignerHandle =
    initialRoute.kind === 'designer-card' ? initialRoute.handle : null;
  const initialQueryParams = useMemo(() => {
    if (typeof window === 'undefined') return { view: null as string | null, tool: null as string | null };
    const sp = new URLSearchParams(window.location.search);
    return { view: sp.get('view'), tool: sp.get('tool') };
  }, []);

  // Default language: ENGLISH ('en'), with Spanish ('es') and Chinese ('zh')
  const [locale, setLocale] = useState<Locale>(() => {
    const stored = loadStoredJson<string>(STORAGE_KEYS.locale, 'en');
    return stored === 'es' || stored === 'zh' ? stored : 'en';
  });

  // Adaptive Museum Viewing Backdrop ('stone' default — low-glare Munsell neutral!)
  const [backdrop, setBackdrop] = useState<StudioBackdrop>(() => {
    const stored = loadStoredJson<string>(STORAGE_KEYS.backdrop, 'stone');
    return stored === 'darkroom' || stored === 'paper' ? stored : 'stone';
  });
  const [preferencesModalOpen, setPreferencesModalOpen] = useState(false);
  const [supportModalOpen, setSupportModalOpen] = useState(initialRoute.kind === 'support');
  const [supportModalFocus, setSupportModalFocus] = useState<SupportModalFocus>('patron');
  const [isStudioModeActive, setIsStudioModeActive] = useState(false);
  const [studioLookSummary, setStudioLookSummary] = useState<{
    issueCode: string;
    title: string;
  } | null>(null);
  const [mobileCreateNonce, setMobileCreateNonce] = useState(0);
  const [demoModalOpen, setDemoModalOpen] = useState(initialRoute.kind === 'demo');
  const [fitPassportOpen, setFitPassportOpen] = useState(initialRoute.kind === 'twin');
  const [incomingTwinFriendSpec, setIncomingTwinFriendSpec] = useState(
    initialRoute.kind === 'twin' ? initialRoute.friendSpec ?? null : null,
  );
  const [storeFitOpen, setStoreFitOpen] = useState(
    initialRoute.kind === 'store-fit' || initialQueryParams.tool === 'fit-calc',
  );
  const [incomingStoreFitSpec, setIncomingStoreFitSpec] = useState<StoreFitSpec | null>(
    initialRoute.kind === 'store-fit' ? initialRoute.spec ?? null : null,
  );
  const [incomingStoreFitRawText, setIncomingStoreFitRawText] = useState<string | null>(null);
  const [capsuleOpen, setCapsuleOpen] = useState(initialRoute.kind === 'capsule');
  const [incomingCapsuleSpec, setIncomingCapsuleSpec] = useState<CapsuleSpec | null>(
    initialRoute.kind === 'capsule' ? initialRoute.spec ?? null : null,
  );
  const [duelOpen, setDuelOpen] = useState(initialRoute.kind === 'duel');
  const [incomingDuelSpec, setIncomingDuelSpec] = useState<BestieDuelSpec | null>(
    initialRoute.kind === 'duel' ? initialRoute.spec ?? null : null,
  );
  const [quickLaunchOpen, setQuickLaunchOpen] = useState(initialRoute.kind === 'quickstart');
  const [quickLaunchTab, setQuickLaunchTab] = useState<QuickstartTab>(
    initialRoute.kind === 'quickstart' ? initialRoute.tab : 'preview',
  );
  const [quickLaunchLookSlug, setQuickLaunchLookSlug] = useState<string | undefined>(undefined);
  const [directoryTabIntent, setDirectoryTabIntent] = useState<'studios' | 'sample-rooms'>('studios');
  const [activeCardPreviewDraft, setActiveCardPreviewDraft] =
    useState<StudioCardPreviewDraft | null>(null);
  const [cardMarketingPreviewIntent, setCardMarketingPreviewIntent] = useState<boolean>(
    initialRoute.kind === 'designer-card' ? Boolean(initialRoute.marketingPreview) : false,
  );
  const [cardStoreKitIntent, setCardStoreKitIntent] = useState(false);
  const [studioHookNonce, setStudioHookNonce] = useState<{
    nonce: number;
    mode: 'inspect' | 'compare' | 'fit' | 'dxf' | 'drag-card';
  } | null>(null);
  const [routeRecoveryNotice, setRouteRecoveryNotice] = useState<string | null>(() =>
    initialRoute.kind === 'unknown'
      ? `The link "${initialRoute.rawPath}" wasn’t found — showing our active Explore gallery below.`
      : null,
  );

  const [hasSavedFitProfile, setHasSavedFitProfile] = useState<boolean>(() => {
    try {
      return typeof localStorage !== 'undefined' && Boolean(localStorage.getItem(STORAGE_KEYS.fitProfile));
    } catch {
      return false;
    }
  });
  const [fitProfile, setFitProfileState] = useState<UserFitProfile>(() => ({
    ...DEFAULT_FIT_PROFILE,
    ...loadStoredJson<Partial<UserFitProfile>>(STORAGE_KEYS.fitProfile, {}),
  }));
  const updateFitProfile = useCallback((next: UserFitProfile | ((prev: UserFitProfile) => UserFitProfile)) => {
    setHasSavedFitProfile(true);
    setFitProfileState((prev) => {
      const resolved = typeof next === 'function' ? next(prev) : next;
      try {
        localStorage.setItem(STORAGE_KEYS.fitProfile, JSON.stringify(resolved));
      } catch {
        // ignore
      }
      return resolved;
    });
  }, []);
  const [bespokeTarget, setBespokeTarget] = useState<{
    design: FashionDesign;
    fit: FitEvaluationResult;
  } | null>(null);

  const [view, setView] = useState<PrimaryView>(() => {
    if (initialRoute.kind === 'designer-card') return 'designer-card';
    if (initialRoute.kind === 'studios') return 'designers';
    if (initialRoute.kind === 'saved') return 'closet';
    if (initialRoute.kind === 'protocol') return 'protocol';
    return 'stage';
  });
  const [selectedDesignerHandle, setSelectedDesignerHandle] = useState<string | null>(
    initialDesignerHandle,
  );
  const [cardEditIntent, setCardEditIntent] = useState(false);

  const [config, setConfig] = useState<BYOKConfig>(() => ({
    ...INITIAL_BYOK_CONFIG,
    ...loadStoredJson<Partial<BYOKConfig>>(STORAGE_KEYS.config, {}),
  }));
  const [userDesigns, setUserDesigns] = useState<FashionDesign[]>(() =>
    loadStoredJson<FashionDesign[]>(STORAGE_KEYS.userDesigns, []),
  );
  const [seedDesigns, setSeedDesigns] = useState<FashionDesign[]>(() => cachedSeedGallery ?? []);
  const [cloudDesigns, setCloudDesigns] = useState<FashionDesign[]>(() => readSwrFeed() ?? []);
  const [designers, setDesigners] = useState<DesignerDirectoryEntry[]>(() => readSwrDesigners() ?? []);
  const [likedIds, setLikedIds] = useState<Set<string>>(
    () => new Set(loadStoredJson<string[]>(STORAGE_KEYS.likes, [])),
  );
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [aiImportOpen, setAiImportOpen] = useState(false);

  // Enterprise 2FA Email OTP Session State
  const [sessionToken, setSessionToken] = useState<string | null>(() =>
    loadStoredJson<string | null>(STORAGE_KEYS.sessionToken, null),
  );
  const [authSession, setAuthSession] = useState<AuthSessionState | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Active in-place voice creation/remix session right on the Living Stage
  const [activeDraft, setActiveDraft] = useState<FashionDesign | null>(null);
  const [activeVersionNum, setActiveVersionNum] = useState<number | null>(null);
  const [focusLookId, setFocusLookId] = useState<string | null>(() => {
    if (initialRoute.kind === 'look') {
      const localMatch =
        (cachedSeedGallery ?? []).find((d) => d.slug === initialRoute.slug) ??
        cloudDesigns.find((d) => d.slug === initialRoute.slug);
      return localMatch ? localMatch.slug || localMatch.id : initialRoute.slug;
    }
    return null;
  });
  const [resetExploreNonce, setResetExploreNonce] = useState(0);
  const [sourceBeforeRemix, setSourceBeforeRemix] = useState<FashionDesign | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  // Unified Quiet-Luxury Overlays
  const [publishTarget, setPublishTarget] = useState<FashionDesign | null>(null);
  const [posterTarget, setPosterTarget] = useState<FashionDesign | null>(null);
  const [agentDrawerOpen, setAgentDrawerOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  // Sync <html lang> whenever user switches EN / ES / ZH, and on-demand load CJK webfonts ONLY for 'zh'
  useEffect(() => {
    document.documentElement.lang = locale === 'zh' ? 'zh-CN' : locale === 'es' ? 'es' : 'en';
    if (locale === 'zh' && !document.getElementById('ft-cjk-fonts')) {
      const link = document.createElement('link');
      link.id = 'ft-cjk-fonts';
      link.rel = 'stylesheet';
      link.href =
        'https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400;500;600&family=Noto+Serif+SC:wght@500;600&display=swap';
      document.head.appendChild(link);
    }
    try {
      localStorage.setItem(STORAGE_KEYS.locale, JSON.stringify(locale));
    } catch {
      // ignore
    }
  }, [locale]);

  // Sync <html data-backdrop="..."> + PWA theme-color meta tag instantaneously
  useEffect(() => {
    document.documentElement.dataset.backdrop = backdrop;
    const themeHex =
      backdrop === 'darkroom' ? '#141416' : backdrop === 'paper' ? '#FAF8F4' : '#F2F1ED';
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', themeHex);
    try {
      localStorage.setItem(STORAGE_KEYS.backdrop, JSON.stringify(backdrop));
    } catch {
      // ignore
    }
  }, [backdrop]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [view, selectedDesignerHandle]);

  useEffect(() => {
    safeSaveDesignsToLocalStorage(STORAGE_KEYS.userDesigns, userDesigns);
  }, [userDesigns]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.config, JSON.stringify(config));
    } catch {
      // ignore
    }
  }, [config]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.likes, JSON.stringify(Array.from(likedIds)));
    } catch {
      // ignore
    }
  }, [likedIds]);

  const refreshAuthSession = useCallback(
    async (tokenOverride?: string | null) => {
      const tok = tokenOverride !== undefined ? tokenOverride : sessionToken;
      if (!tok) {
        setAuthSession(null);
        return;
      }
      const res = await fetchAuthSession(tok);
      if (res) {
        setAuthSession(res);
        setConfig((prev) => ({
          ...prev,
          authorHandle: `@${res.user.handle}`,
        }));
      } else {
        // Session expired or revoked -> cleanly clear token
        setAuthSession(null);
        setSessionToken(null);
        try {
          localStorage.removeItem(STORAGE_KEYS.sessionToken);
        } catch {
          // ignore
        }
      }
    },
    [sessionToken],
  );

  // Hydrate 2FA session on boot
  useEffect(() => {
    if (sessionToken) {
      void refreshAuthSession(sessionToken);
    }
  }, [sessionToken, refreshAuthSession]);

  // Hydrate parallel seed gallery chunk & optional `?c=` preview token on mount
  useEffect(() => {
    let active = true;
    if (!embedSlug) {
      void loadSeedGalleryAsync().then((rows) => {
        if (active && rows.length > 0) setSeedDesigns(rows);
      });
    }
    if (initialRoute.kind === 'designer-card' && initialRoute.previewToken) {
      const rawToken = initialRoute.previewToken;
      void import('./engine/cardPreviewCodec').then(({ decodeCardPreviewToken }) => {
        if (!active) return;
        const decoded = decodeCardPreviewToken(rawToken);
        if (decoded) {
          setActiveCardPreviewDraft(decoded);
          setSelectedDesignerHandle(decoded.handle);
        }
      });
    }
    return () => {
      active = false;
    };
  }, [embedSlug, initialRoute]);

  // Post-LCP speculative idle warmup so route tabs & modals open in <1.5ms (>100x faster than cold chunk fetch)
  useEffect(() => {
    return schedulePostLcpIdlePrefetch();
  }, []);

  // Keep browser document.title synchronized across every SPA route & modal state (never stale after /@handle -> /)
  useEffect(() => {
    const matchedDesigner = selectedDesignerHandle
      ? designers.find(
          (d) => d.handle.toLowerCase() === selectedDesignerHandle.replace(/^@+/, '').toLowerCase(),
        )
      : undefined;
    document.title = resolveDocumentTitle(
      {
        view,
        designerHandle: selectedDesignerHandle,
        designerDisplayName:
          activeCardPreviewDraft?.displayName ?? matchedDesigner?.displayName ?? null,
        studioLookTitle: isStudioModeActive ? studioLookSummary?.title ?? null : null,
        studioIssueCode: isStudioModeActive ? studioLookSummary?.issueCode ?? null : null,
        fitPassportOpen,
        storeFitOpen,
        capsuleOpen,
        duelOpen,
      },
      locale,
    );
  }, [
    view,
    selectedDesignerHandle,
    activeCardPreviewDraft,
    designers,
    isStudioModeActive,
    studioLookSummary,
    fitPassportOpen,
    storeFitOpen,
    capsuleOpen,
    duelOpen,
    locale,
  ]);

  // Live Convex subscriptions with instant SWR local cache persistence.
  // Deferred until post-LCP idle (~1.1s) on anonymous Explore/tool first paint so the 73 KB Convex WebSocket
  // SDK & TLS upgrade NEVER compete with hero images or seedGallery during LCP, while activating immediately
  // whenever entering Studios, a Calling Card, or an authenticated Studio session.
  const needsImmediateCloudSync =
    view === 'designers' || view === 'designer-card' || Boolean(sessionToken);
  const [cloudSyncActivated, setCloudSyncActivated] = useState<boolean>(needsImmediateCloudSync);

  useEffect(() => {
    if (cloudSyncActivated) return;
    if (needsImmediateCloudSync) {
      setCloudSyncActivated(true);
      return;
    }
    if (typeof window === 'undefined') return;
    let idleId: number | null = null;
    const ric = (
      window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        cancelIdleCallback?: (id: number) => void;
      }
    ).requestIdleCallback;
    const timer = window.setTimeout(() => {
      if (typeof ric === 'function') {
        idleId = ric(() => setCloudSyncActivated(true), { timeout: 900 });
      } else {
        setCloudSyncActivated(true);
      }
    }, 950);
    return () => {
      window.clearTimeout(timer);
      const cic = (window as Window & { cancelIdleCallback?: (id: number) => void })
        .cancelIdleCallback;
      if (idleId !== null && typeof cic === 'function') {
        cic(idleId);
      }
    };
  }, [cloudSyncActivated, needsImmediateCloudSync]);

  useEffect(() => {
    if (!cloudSyncActivated || !isConvexEnabled()) return;
    const unsubLooks = subscribePublicShowcase('newest', (rows) => {
      setCloudDesigns(rows);
      writeSwrFeed(rows);
    });
    const unsubDesigners = subscribeDesignersDirectory((rows) => {
      setDesigners(rows);
      writeSwrDesigners(rows);
    });
    return () => {
      unsubLooks();
      unsubDesigners();
    };
  }, [cloudSyncActivated]);

  // Fault-tolerant initial & browser Back/Forward deep-link handler
  useEffect(() => {
    const applyRoute = (route: ReturnType<typeof resolveFaultTolerantRoute>) => {
      if (route.kind === 'look') {
        const slug = route.slug;
        void loadSeedGalleryAsync().then((seeds) => {
          if (seeds.length > 0) setSeedDesigns(seeds);
          const localSeed = seeds.find((d) => d.slug === slug);
          if (localSeed) {
            setFocusLookId(localSeed.slug || localSeed.id);
            setView('stage');
            setRouteRecoveryNotice(null);
            return;
          }
          void fetchDesignBySlug(slug).then((res) => {
            if (res) {
              setFocusLookId(res.design.slug || res.design.id);
              setCloudDesigns((prev) =>
                prev.some((d) => d.id === res.design.id) ? prev : [res.design, ...prev],
              );
              setView('stage');
              setRouteRecoveryNotice(null);
            } else {
              setFocusLookId(null);
              setView('stage');
              setRouteRecoveryNotice(
                pick(locale, {
                  en: `Piece “${slug}” couldn’t be found or was unpublished — showing active studio pieces below.`,
                  es: `La prenda «${slug}» no se encontró — mostrando piezas disponibles abajo.`,
                  zh: `未找到作品「${slug}」（可能已更名或下架）——已为你展示当前精选作品。`,
                }),
              );
              try {
                window.history.replaceState({}, '', '/');
              } catch {
                // ignore
              }
            }
          });
        });
        return;
      }

      if (route.kind === 'designer-card') {
        setCardMarketingPreviewIntent(Boolean(route.marketingPreview));
        setSelectedDesignerHandle(route.handle);
        setView('designer-card');
        if (route.previewToken) {
          const rawTok = route.previewToken;
          void import('./engine/cardPreviewCodec').then(({ decodeCardPreviewToken }) => {
            const decodedPreview = decodeCardPreviewToken(rawTok);
            setActiveCardPreviewDraft(decodedPreview);
            if (decodedPreview?.handle) {
              setSelectedDesignerHandle(decodedPreview.handle);
            }
          });
        } else {
          setActiveCardPreviewDraft(null);
        }
        return;
      }
      if (route.kind === 'quickstart') {
        setQuickLaunchTab(route.tab);
        setQuickLaunchOpen(true);
        return;
      }
      if (route.kind === 'studios') {
        setView('designers');
        return;
      }
      if (route.kind === 'saved') {
        setView('closet');
        return;
      }
      if (route.kind === 'protocol') {
        setView('protocol');
        return;
      }
      if (route.kind === 'support') {
        setSupportModalOpen(true);
        return;
      }
      if (route.kind === 'demo') {
        setDemoModalOpen(true);
        return;
      }
      if (route.kind === 'twin') {
        setIncomingTwinFriendSpec(route.friendSpec ?? null);
        setFitPassportOpen(true);
        return;
      }
      if (route.kind === 'store-fit') {
        setIncomingStoreFitSpec(route.spec ?? null);
        setStoreFitOpen(true);
        return;
      }
      if (route.kind === 'capsule') {
        setIncomingCapsuleSpec(route.spec ?? null);
        setCapsuleOpen(true);
        return;
      }
      if (route.kind === 'duel') {
        setIncomingDuelSpec(route.spec ?? null);
        setDuelOpen(true);
        return;
      }
      if (route.kind === 'explore') {
        setFocusLookId(null);
        setSelectedDesignerHandle(null);
        setView('stage');
        setResetExploreNonce((n) => n + 1);
      }
    };

    if (initialRoute.kind === 'look') {
      applyRoute(initialRoute);
    } else if (window.location.hash.startsWith('#look=')) {
      const rawHash = window.location.hash;
      void import('./engine/shareCodec').then(({ decodeDesignFromInput }) => {
        const decoded = decodeDesignFromInput(rawHash);
        if (decoded) {
          setActiveDraft(decoded);
          setUserDesigns((prev) => [decoded, ...prev]);
          showToast(
            pick(locale, {
              en: `Loaded “${decoded.titleEn}” — ready to iterate!`,
              es: `Cargado «${decoded.titleEn}» — listo para editar.`,
              zh: `已载入分享作品「${decoded.title}」，可直接继续改款`,
            }),
          );
        } else {
          setRouteRecoveryNotice(
            pick(locale, {
              en: 'That shared design code was incomplete — showing active gallery pieces below.',
              es: 'Ese código compartido estaba incompleto — mostrando la galería abajo.',
              zh: '该分享编码不完整——已为你恢复至精选探索画册。',
            }),
          );
        }
      });
    }

    // Post-Stripe Payment Link Return Notice (?checkout=patron_thanks | studio_pro_welcome | sponsor_received)
    // NOTE: Query params NEVER grant entitlements on their own; actual Studio Pro plan comes strictly
    // from Convex after HMAC-verified Stripe webhook processing.
    const checkoutParam = new URLSearchParams(window.location.search).get('checkout');
    if (checkoutParam) {
      if (sessionToken) {
        void refreshAuthSession(sessionToken);
        window.setTimeout(() => void refreshAuthSession(sessionToken), 2200);
        window.setTimeout(() => void refreshAuthSession(sessionToken), 5200);
      }
      if (checkoutParam === 'studio_pro_welcome') {
        setRouteRecoveryNotice(
          pick(locale, {
            en: 'Checkout completed — syncing verified Studio Pro entitlement from Stripe webhook to your @handle card…',
            es: 'Pago completado — sincronizando la verificación Studio Pro mediante webhook de Stripe…',
            zh: '结账已完成——正在通过 Stripe 加密回调核验并激活你的 Studio Pro 工作室权益…',
          }),
        );
      } else if (checkoutParam === 'patron_thanks') {
        setRouteRecoveryNotice(
          pick(locale, {
            en: 'Thank you for supporting Fashion Talk as a Community Patron! Every contribution keeps open garment tools free.',
            es: '¡Gracias por apoyar Fashion Talk como Mecenas de la Comunidad!',
            zh: '感谢你赞助支持 Fashion Talk 开源时尚公益项目！每一份支持都让大众工具保持永久免费。',
          }),
        );
      } else if (checkoutParam === 'sponsor_received') {
        setRouteRecoveryNotice(
          pick(locale, {
            en: 'Weekly Issue Sponsorship payment received — thank you! Your target URL enters editorial review and Jayson (@jayson_de_mars) will confirm your scheduled week.',
            es: 'Pago de patrocinio semanal recibido — ¡gracias! Tu URL pasará revisión editorial para confirmar la semana.',
            zh: '已收到单期纯净专题赞助款项！目标网址将进入合规审核，Jayson (@jayson_de_mars) 随后将与你确认具体排期周次。',
          }),
        );
      }
      try {
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete('checkout');
        window.history.replaceState({}, '', `${cleanUrl.pathname}${cleanUrl.search}${cleanUrl.hash}`);
      } catch {
        // ignore
      }
    }

    const onPopState = () => {
      applyRoute(
        resolveFaultTolerantRoute(
          window.location.pathname,
          window.location.search,
          readSubdomainMeta(),
        ),
      );
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const feedLooks = useMemo(() => {
    if (cloudDesigns.length > 0) {
      const cloudSlugs = new Set(cloudDesigns.map((d) => d.slug));
      const localOnlyPublished = userDesigns.filter(
        (d) => d.published && !d.isCloudSynced && (!d.slug || !cloudSlugs.has(d.slug)),
      );
      return [...localOnlyPublished, ...cloudDesigns];
    }
    const publishedUser = userDesigns.filter((d) => d.published);
    return [...publishedUser, ...seedDesigns];
  }, [cloudDesigns, userDesigns, seedDesigns]);

  const likedDesigns = useMemo(() => {
    return feedLooks.filter((d) => likedIds.has(d.slug || d.id));
  }, [feedLooks, likedIds]);

  const activeHandle = authSession ? `@${authSession.user.handle}` : config.authorHandle || '@atelier_guest';

  const upsertUserDesign = useCallback((updated: FashionDesign) => {
    setUserDesigns((prev) => {
      const exists = prev.some((item) => item.id === updated.id);
      if (exists) {
        return prev.map((item) => (item.id === updated.id ? updated : item));
      }
      return [updated, ...prev];
    });
  }, []);

  const openDesignerCard = useCallback((handle: string, openStoreKit = false) => {
    const clean = handle.replace(/^@/, '').toLowerCase();
    runAtelierViewTransition(() => {
      setActiveCardPreviewDraft(null);
      setCardMarketingPreviewIntent(openStoreKit);
      setSelectedDesignerHandle(clean);
      setCardStoreKitIntent(openStoreKit);
      setView('designer-card');
    }, 'drill-in');
    try {
      window.history.pushState({}, '', `/@${clean}`);
    } catch {
      // ignore
    }
  }, []);

  const openShareablePreviewCard = useCallback(
    (draft: StudioCardPreviewDraft, announceCopied = false) => {
      runAtelierViewTransition(() => {
        setActiveCardPreviewDraft(draft);
        setCardMarketingPreviewIntent(true);
        setCardEditIntent(false);
        setCardStoreKitIntent(false);
        setSelectedDesignerHandle(draft.handle);
        setView('designer-card');
      }, 'drill-in');
      void import('./engine/cardPreviewCodec').then(({ encodeCardPreviewToken }) => {
        try {
          const token = encodeCardPreviewToken(draft);
          window.history.pushState(
            {},
            '',
            `/preview/@${encodeURIComponent(draft.handle)}?c=${encodeURIComponent(token)}`,
          );
        } catch {
          // ignore
        }
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (announceCopied) {
        showToast(
          pick(locale, {
            en: `Shareable preview link copied for ${draft.displayName} (@${draft.handle})!`,
            es: `¡Enlace de vista previa copiado para ${draft.displayName} (@${draft.handle})!`,
            zh: `已生成并复制「${draft.displayName}」(@${draft.handle}) 的专属名片营销预览链接！`,
          }),
        );
      }
    },
    [locale, showToast],
  );

  const openLookInStudio = useCallback(
    (look: FashionDesign, withRemixSource = false) => {
      runAtelierViewTransition(() => {
        setActiveDraft(null);
        setActiveVersionNum(null);
        setFocusLookId(look.slug || look.id);
        setSourceBeforeRemix(withRemixSource ? structuredClone(look) : null);
        setView('stage');
        setSelectedDesignerHandle(null);
        setCardEditIntent(false);
      }, 'drill-in');
      try {
        window.history.pushState({}, '', look.slug ? `/look/${encodeURIComponent(look.slug)}` : '/');
      } catch {
        // ignore
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [],
  );

  const handleChangePrimaryView = (next: Exclude<PrimaryView, 'designer-card'>) => {
    const wasInSubSpace =
      (view === 'stage' && isStudioModeActive) ||
      view === 'designer-card' ||
      view === 'protocol';
    const direction = resolvePrimaryNavDirection(view, next, wasInSubSpace);

    runAtelierViewTransition(() => {
      if (next === 'stage') {
        setActiveDraft(null);
        setActiveVersionNum(null);
        setFocusLookId(null);
        setSourceBeforeRemix(null);
        setResetExploreNonce((n) => n + 1);
      }
      setActiveCardPreviewDraft(null);
      setCardMarketingPreviewIntent(false);
      setView(next);
      setSelectedDesignerHandle(null);
    }, direction);

    const targetPath =
      next === 'designers'
        ? '/studios'
        : next === 'closet'
          ? '/saved'
          : next === 'protocol'
            ? '/protocol'
            : '/';
    try {
      if (`${window.location.pathname}${window.location.search}` !== targetPath) {
        window.history.pushState({}, '', targetPath);
      }
    } catch {
      // ignore
    }
  };

  // Core Magic Loop: Talk directly to ANY outfit on the Living Stage!
  const handleSpeakEdit = useCallback(
    async (utterance: string, baseLook: FashionDesign, isFreshBlank = false) => {
      const nowDate = new Date().toISOString().slice(0, 10);
      const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      let working: FashionDesign;
      const nextCode = getNextIssueCode(userDesigns);
      if (isFreshBlank) {
        setSourceBeforeRemix(null);
        const { createBlankDNA } = await import('./engine/fashionNlu');
        working = {
          id: `voice-${Date.now()}`,
          issueCode: nextCode,
          title: '正在编织灵感…',
          titleEn: 'Weaving Vision…',
          voiceQuote: utterance,
          authorHandle: activeHandle,
          backdropMood: 'paper',
          dna: createBlankDNA(),
          turns: [],
          versions: [],
          likes: 1,
          remixes: 0,
          createdAt: nowDate,
          published: false,
        };
      } else if (!activeDraft) {
        setSourceBeforeRemix(structuredClone(baseLook));
        working = {
          ...structuredClone(baseLook),
          id: `remix-${Date.now()}`,
          slug: undefined,
          isCloudSynced: false,
          issueCode: nextCode,
          authorHandle: activeHandle,
          remixedFrom: {
            id: baseLook.id,
            slug: baseLook.slug,
            title: baseLook.title,
            authorHandle: baseLook.authorHandle,
          },
          versions: [
            {
              version: 1,
              label: 'Original',
              title: baseLook.title,
              titleEn: baseLook.titleEn,
              whisperNote: baseLook.voiceQuote,
              promptQuote: baseLook.voiceQuote,
              dna: structuredClone(baseLook.dna),
              createdAt: nowTime,
            },
          ],
          createdAt: nowDate,
          published: false,
        };
      } else {
        working = activeDraft;
      }

      const userTurn = {
        id: `u-${Date.now()}`,
        role: 'user' as const,
        text: utterance,
        timestamp: nowTime,
      };

      const optimistic: FashionDesign = {
        ...working,
        voiceQuote: utterance,
        turns: [...working.turns, userTurn],
      };

      setActiveDraft(optimistic);
      setIsGenerating(true);

      try {
        const { runFashionDirector } = await import('./engine/byokClient');
        const result = await runFashionDirector(
          utterance,
          isFreshBlank ? null : working.dna,
          config,
          locale,
        );

        const nextVer = optimistic.versions.length + 1;
        const directorTurn = {
          id: `d-${Date.now()}`,
          role: 'director' as const,
          text: result.directorReply,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          diffSummary: result.diffSummary,
          engineUsed: result.engineUsed,
        };

        const finalized: FashionDesign = {
          ...optimistic,
          title: result.title,
          titleEn: result.titleEn,
          dna: result.dna,
          customImageUrl:
            result.generatedImageUrl ||
            (optimistic.customImageUrl &&
            (!optimistic.customImageUrl.startsWith('/looks/') ||
              result.dna.category === optimistic.dna.category)
              ? optimistic.customImageUrl
              : undefined),
          turns: [...optimistic.turns, directorTurn],
          versions: [
            ...optimistic.versions,
            {
              version: nextVer,
              label: `v${nextVer}`,
              title: result.title,
              titleEn: result.titleEn,
              whisperNote: result.directorReply,
              promptQuote: utterance,
              dna: result.dna,
              createdAt: nowTime,
            },
          ],
        };

        setActiveDraft(finalized);
        setActiveVersionNum(nextVer);
        upsertUserDesign(finalized);

        if (result.fallbackNotice) {
          showToast(result.fallbackNotice);
        }
      } finally {
        setIsGenerating(false);
      }
    },
    [activeDraft, activeHandle, config, locale, showToast, upsertUserDesign, userDesigns],
  );

  const handleCreateFromPhoto = useCallback(
    async (payload: PhotoCreationPayload) => {
      setIsGenerating(true);
      try {
        const [{ createBlankDNA }, { runFashionDirector }] = await Promise.all([
          import('./engine/fashionNlu'),
          import('./engine/byokClient'),
        ]);
        const nowIso = new Date().toISOString();
        const prevIso = new Date(Date.now() - 1000).toISOString();
        const baseDna = createBlankDNA();
        baseDna.category = payload.category;
        if (payload.extractedPalette.length >= 2) {
          baseDna.palette = payload.extractedPalette;
        }
        const primaryColorName =
          locale === 'zh'
            ? baseDna.palette[0]?.name || '定制色'
            : baseDna.palette[0]?.nameEn || 'Studio Tone';
        const baseLook: FashionDesign = {
          id: `photo-${Date.now()}`,
          issueCode: getNextIssueCode([...userDesigns, ...feedLooks]),
          title: `${primaryColorName} · 原图参考款`,
          titleEn: `${baseDna.palette[0]?.nameEn || 'Studio'} Reference Piece`,
          voiceQuote: payload.brief,
          authorHandle: activeHandle,
          backdropMood: 'paper',
          customImageUrl: payload.photoDataUrl,
          cutoutApplied: payload.cutoutApplied,
          dna: baseDna,
          turns: [],
          versions: [
            {
              version: 1,
              label: 'v1',
              title: `${primaryColorName} · 原图参考款`,
              titleEn: `${baseDna.palette[0]?.nameEn || 'Studio'} Reference Piece`,
              whisperNote: 'Original uploaded photo & auto-extracted palette.',
              promptQuote: 'Original uploaded reference photo',
              dna: structuredClone(baseDna),
              createdAt: prevIso,
            },
          ],
          likes: 0,
          remixes: 0,
          createdAt: nowIso,
        };

        setSourceBeforeRemix(structuredClone(baseLook));

        const result = await runFashionDirector(payload.brief, baseLook.dna, config, locale);
        // Preserve the user's real extracted palette unless the brief explicitly changed the color
        const finalDna = {
          ...result.dna,
          category: payload.category,
          palette:
            result.dna.palette[0]?.hex === baseDna.palette[0]?.hex
              ? baseDna.palette
              : result.dna.palette,
        };

        const finalized: FashionDesign = {
          ...baseLook,
          title: result.title,
          titleEn: result.titleEn,
          voiceQuote: payload.brief,
          dna: finalDna,
          versions: [
            baseLook.versions[0],
            {
              version: 2,
              label: 'v2',
              title: result.title,
              titleEn: result.titleEn,
              whisperNote: result.directorReply,
              promptQuote: payload.brief,
              dna: finalDna,
              createdAt: nowIso,
            },
          ],
        };

        setActiveDraft(finalized);
        setActiveVersionNum(2);
        upsertUserDesign(finalized);
        showToast(
          pick(locale, {
            en: 'Photo loaded & palette extracted — drag Before / After or keep iterating!',
            es: 'Foto cargada y paleta extraída: compara Antes / Después o sigue editando.',
            zh: '照片与真实色卡已载入——可点击「滑动对比」或继续改款！',
          }),
        );
      } finally {
        setIsGenerating(false);
      }
    },
    [activeHandle, config, feedLooks, locale, showToast, upsertUserDesign, userDesigns],
  );

  const handleQuickSignOut = useCallback(async () => {
    if (sessionToken) {
      const { logoutSessionInConvex } = await import('./engine/convexBridge');
      await logoutSessionInConvex(sessionToken);
    }
    setSessionToken(null);
    setAuthSession(null);
    try {
      localStorage.removeItem(STORAGE_KEYS.sessionToken);
    } catch {
      // ignore
    }
    showToast(
      pick(locale, {
        en: 'Signed out cleanly.',
        es: 'Sesión cerrada correctamente.',
        zh: '已安全退出登录。',
      }),
    );
  }, [locale, sessionToken, showToast]);

  const handleSelectDraftVersion = (versionNum: number) => {
    if (!activeDraft) return;
    const ver = activeDraft.versions.find((v) => v.version === versionNum);
    if (!ver) return;
    const restored: FashionDesign = {
      ...activeDraft,
      title: ver.title ?? activeDraft.title,
      titleEn: ver.titleEn ?? activeDraft.titleEn,
      voiceQuote: ver.promptQuote,
      dna: structuredClone(ver.dna),
    };
    setActiveDraft(restored);
    setActiveVersionNum(versionNum);
    upsertUserDesign(restored);
    showToast(
      pick(locale, {
        en: `Switched to v${versionNum}`,
        es: `Cambiado a v${versionNum}`,
        zh: `已切换至 v${versionNum}`,
      }),
    );
  };

  const handleAttachImageToActive = useCallback(
    (dataUrl: string) => {
      setActiveDraft((prev) => {
        const base = prev ?? feedLooks[0];
        if (!base) return prev;
        const updated: FashionDesign = {
          ...base,
          id: prev ? prev.id : `img-${Date.now()}`,
          customImageUrl: dataUrl,
          authorHandle: activeHandle,
        };
        upsertUserDesign(updated);
        return updated;
      });
      showToast(
        pick(locale, {
          en: 'Editorial render attached — ready for posters or publishing.',
          es: 'Imagen editorial añadida: lista para póster o publicación.',
          zh: '已贴入高清成图，可直接生成 3:4 杂志海报或发布到秀场。',
        }),
      );
    },
    [activeHandle, feedLooks, locale, showToast, upsertUserDesign],
  );

  const handleConfirmPublish = async (opts: {
    authorHandle: string;
    moodNote: string;
    backdropMood: BackdropMood;
  }): Promise<{ shareUrl: string; issueCode: string } | null> => {
    if (!publishTarget) return null;

    if (opts.authorHandle !== config.authorHandle) {
      setConfig((prev) => ({ ...prev, authorHandle: opts.authorHandle }));
    }

    const baseUpdated: FashionDesign = {
      ...publishTarget,
      authorHandle: opts.authorHandle,
      moodNote: opts.moodNote || undefined,
      backdropMood: opts.backdropMood,
      published: true,
    };

    const [{ publishDesignToConvex }, { buildShareUrl }] = await Promise.all([
      import('./engine/convexBridge'),
      import('./engine/shareCodec'),
    ]);

    try {
      const cloudRes = await publishDesignToConvex(baseUpdated, {
        authorHandle: opts.authorHandle,
        moodNote: opts.moodNote,
        sessionToken,
      });

      const finalized: FashionDesign = cloudRes
        ? {
            ...baseUpdated,
            slug: cloudRes.slug,
            issueCode: cloudRes.issueCode,
            isCloudSynced: true,
          }
        : baseUpdated;

      setActiveDraft(finalized);
      upsertUserDesign(finalized);
      const shareUrl = buildShareUrl(finalized);
      showToast(
        pick(locale, {
          en: `${finalized.issueCode} is now live on the Runway!`,
          es: `${finalized.issueCode} ya está publicado en la Pasarela.`,
          zh: `作品 ${finalized.issueCode} 已正式上线秀场！`,
        }),
      );
      return { shareUrl, issueCode: finalized.issueCode };
    } catch {
      setActiveDraft(baseUpdated);
      upsertUserDesign(baseUpdated);
      return { shareUrl: buildShareUrl(baseUpdated), issueCode: baseUpdated.issueCode };
    }
  };

  const handleCopyShareLink = async (design: FashionDesign) => {
    const { buildShareUrl } = await import('./engine/shareCodec');
    const url = buildShareUrl(design);
    try {
      await navigator.clipboard.writeText(url);
      showToast(t(locale).linkCopied);
    } catch {
      showToast(t(locale).linkCopied);
    }
  };

  const handleToggleLike = (design: FashionDesign) => {
    const key = design.slug || design.id;
    const alreadyLiked = likedIds.has(key);
    const nextLiked = !alreadyLiked;

    setLikedIds((prev) => {
      const next = new Set(prev);
      if (nextLiked) next.add(key);
      else next.delete(key);
      return next;
    });

    if (design.slug && design.isCloudSynced) {
      const slug = design.slug;
      void import('./engine/convexBridge').then(({ toggleLikeInConvex }) =>
        toggleLikeInConvex(slug, nextLiked),
      );
    }
  };

  const handleOpenSlug = async (slug: string) => {
    const localMatch = feedLooks.find((d) => d.slug === slug);
    if (localMatch) {
      openLookInStudio(localMatch, false);
      return;
    }
    const res = await fetchDesignBySlug(slug);
    if (res) {
      setCloudDesigns((prev) =>
        prev.some((d) => d.id === res.design.id) ? prev : [res.design, ...prev],
      );
      openLookInStudio(res.design, false);
    }
  };

  const handleImportShareInput = (input: string): boolean => {
    const trimmed = input.trim();
    if (!trimmed) return false;
    void import('./engine/shareCodec').then(({ extractLookSlugFromInput, decodeDesignFromInput }) => {
      const slug = extractLookSlugFromInput(trimmed);
      if (slug) {
        void handleOpenSlug(slug);
        return;
      }
      const decoded = decodeDesignFromInput(trimmed);
      if (!decoded) return;
      setActiveDraft(decoded);
      setUserDesigns((prev) => [decoded, ...prev]);
      setView('stage');
      showToast(
        pick(locale, {
          en: `Imported “${decoded.titleEn}” — speak to remix!`,
          es: `Importado «${decoded.titleEn}» — habla para reinterpretarlo.`,
          zh: `已载入作品「${decoded.title}」，开口即可继续改款`,
        }),
      );
    });
    return true;
  };

  const handleExportBackup = () => {
    void import('./engine/userBackup').then(({ triggerUserBackupDownload }) => {
      triggerUserBackupDownload(fitProfile, likedIds, userDesigns);
      showToast(
        pick(locale, {
          en: 'Backup exported — your saved pieces & iterations are safely downloaded.',
          es: 'Backup exportado correctamente.',
          zh: '数据备份已下载到本地（包含你的改款历史、收藏与身形档案）。',
        }),
      );
    });
  };

  const handleImportBackupFile = (file: File) => {
    void import('./engine/userBackup')
      .then(({ readUserBackupFile }) => readUserBackupFile(file))
      .then((parsed) => {
        if (Array.isArray(parsed.userDesigns)) {
          setUserDesigns((prev) => {
            const existingIds = new Set(prev.map((d) => d.id));
            const fresh = parsed.userDesigns!.filter(
              (d) => d?.id && d?.dna && !existingIds.has(d.id),
            );
            return [...fresh, ...prev];
          });
        }
        if (Array.isArray(parsed.likes)) {
          setLikedIds((prev) => new Set([...Array.from(prev), ...parsed.likes!]));
        }
        if (parsed.fitProfile && typeof parsed.fitProfile.heightCm === 'number') {
          updateFitProfile((prev) => ({ ...prev, ...parsed.fitProfile }));
        }
        showToast(
          pick(locale, {
            en: 'Backup restored cleanly!',
            es: '¡Backup restaurado correctamente!',
            zh: '本地数据备份已成功恢复！',
          }),
        );
      })
      .catch(() => {
        showToast(
          pick(locale, {
            en: 'Could not read that backup file — make sure it is a valid Fashion Talk .json export.',
            es: 'No pudimos leer ese archivo .json.',
            zh: '无法解析该备份文件，请确认它是 Fashion Talk 导出的 .json 文件。',
          }),
        );
      });
  };

  if (embedSlug) {
    return (
      <Suspense fallback={<div className="min-h-screen ft-canvas" />}>
        <EmbedFitWidgetView slug={embedSlug} locale={locale} />
      </Suspense>
    );
  }

  const activeSubSpace: ActiveSubSpaceIndicator | null = (() => {
    if (view === 'stage' && isStudioModeActive) {
      const atelierWord = pick(locale, { en: 'Atelier', es: 'Taller', zh: '改款台' });
      return {
        parentTab: 'stage',
        badge: studioLookSummary?.issueCode
          ? `${atelierWord} · ${studioLookSummary.issueCode}`
          : atelierWord,
        onExit: () => handleChangePrimaryView('stage'),
      };
    }
    if (view === 'designer-card' && selectedDesignerHandle) {
      const prefix = activeCardPreviewDraft
        ? `${pick(locale, { en: 'Preview', es: 'Vista', zh: '预览' })} · `
        : '';
      return {
        parentTab: 'designers',
        badge: `${prefix}@${selectedDesignerHandle}`,
        onExit: () => {
          setCardEditIntent(false);
          setCardStoreKitIntent(false);
          setActiveCardPreviewDraft(null);
          setCardMarketingPreviewIntent(false);
          handleChangePrimaryView('designers');
        },
      };
    }
    if (view === 'protocol') {
      return {
        parentTab: 'stage',
        badge: pick(locale, { en: 'Open MCP', es: 'MCP Abierto', zh: 'MCP 协议' }),
        onExit: () => handleChangePrimaryView('stage'),
      };
    }
    return null;
  })();

  return (
    <div className="min-h-screen flex flex-col ft-canvas">
      <MinimalHeader
        view={view}
        activeSubSpace={activeSubSpace}
        onChangeView={handleChangePrimaryView}
        locale={locale}
        backdrop={backdrop}
        onOpenPreferencesModal={() => setPreferencesModalOpen(true)}
        onOpenSupportModal={(focus = 'patron') => {
          setSupportModalFocus(focus);
          setSupportModalOpen(true);
        }}
        onOpenQuickLaunch={() => {
          setQuickLaunchTab('preview');
          setQuickLaunchLookSlug(undefined);
          setQuickLaunchOpen(true);
        }}
        authSession={authSession}
        myCount={userDesigns.length}
        onOpenAuthModal={() => setAuthModalOpen(true)}
        onOpenMyCard={(editMode = false) => {
          if (!authSession) return;
          setCardEditIntent(editMode);
          openDesignerCard(authSession.user.handle);
        }}
        onQuickSignOut={() => void handleQuickSignOut()}
      />

      <main className="flex-1 ft-spatial-stage">
        {view === 'stage' && (
          <Suspense fallback={<div className="min-h-[60vh]" />}>
            <LivingStage
              feedLooks={feedLooks}
              activeDraft={activeDraft}
              activeVersionNum={activeVersionNum}
              focusLookId={focusLookId}
              resetExploreNonce={resetExploreNonce}
              sourceBeforeRemix={sourceBeforeRemix}
              isGenerating={isGenerating}
              config={config}
              fitProfile={fitProfile}
              likedIds={likedIds}
              locale={locale}
              backdrop={backdrop}
              authorHandle={activeHandle}
              routeRecoveryNotice={routeRecoveryNotice}
              onDismissRouteRecovery={() => setRouteRecoveryNotice(null)}
              onUpdateFitProfile={updateFitProfile}
              onSpeakEdit={handleSpeakEdit}
              onCreateFromPhoto={handleCreateFromPhoto}
              onSelectDraftVersion={handleSelectDraftVersion}
              onExitDraftToFeed={() => {
                setActiveDraft(null);
                setActiveVersionNum(null);
                setSourceBeforeRemix(null);
              }}
              onAttachImageToActive={handleAttachImageToActive}
              onToggleLike={handleToggleLike}
              onOpenPoster={(d) => setPosterTarget(d)}
              onRequestPublish={(d) => setPublishTarget(d)}
              onRequestBespoke={(d, fit) => setBespokeTarget({ design: d, fit })}
              onCopyShareLink={handleCopyShareLink}
              onOpenAgentDrawer={() => setAgentDrawerOpen(true)}
              onOpenAiImportModal={() => setAiImportOpen(true)}
              onOpenProtocolHub={() => handleChangePrimaryView('protocol')}
              onOpenSupportModal={(focus = 'patron') => {
                setSupportModalFocus(focus);
                setSupportModalOpen(true);
              }}
              onOpenDemoModal={() => setDemoModalOpen(true)}
              onOpenFitPassport={() => setFitPassportOpen(true)}
              onOpenStoreFitVerdict={(specOverride, rawChartText) => {
                if (specOverride) setIncomingStoreFitSpec(specOverride);
                setIncomingStoreFitRawText(rawChartText ?? null);
                setStoreFitOpen(true);
              }}
              onOpenCapsuleBuilder={() => setCapsuleOpen(true)}
              onOpenBestieDuel={(specOverride) => {
                if (specOverride) setIncomingDuelSpec(specOverride);
                setDuelOpen(true);
              }}
              onOpenToolDeepLink={(tool, search) => {
                if (tool === 'duel') {
                  setIncomingDuelSpec(parseDuelSpecFromSearch(search));
                  setDuelOpen(true);
                } else if (tool === 'capsule') {
                  setIncomingCapsuleSpec(parseCapsuleSpecFromSearch(search));
                  setCapsuleOpen(true);
                } else if (tool === 'twin') {
                  setIncomingTwinFriendSpec(parseFitPassportFromSearch(search));
                  setFitPassportOpen(true);
                } else {
                  setIncomingStoreFitSpec(parseStoreFitSpecFromSearch(search));
                  setStoreFitOpen(true);
                }
              }}
              onOpenQuickLaunch={(tab = 'preview', lookSlug) => {
                setQuickLaunchTab(tab);
                setQuickLaunchLookSlug(lookSlug);
                setQuickLaunchOpen(true);
              }}
              onOpenDesignerCard={openDesignerCard}
              onOpenPreviewCard={(draft) => openShareablePreviewCard(draft, false)}
              onImportShareInput={handleImportShareInput}
              studioHookNonce={studioHookNonce}
              externalCreateNonce={mobileCreateNonce}
              onStudioActiveChange={(active, summary) => {
                setIsStudioModeActive(active);
                setStudioLookSummary(summary ?? null);
              }}
              onNotify={showToast}
            />
          </Suspense>
        )}

        {view === 'protocol' && (
          <Suspense fallback={<div className="max-w-[1380px] mx-auto px-10 py-24 text-xs font-mono-tech text-[#858076]">Loading Open Garment DNA Protocol…</div>}>
            <ProtocolHubView
              feedLooks={feedLooks}
              authSession={authSession}
              locale={locale}
              onOpenAiImportModal={() => setAiImportOpen(true)}
              onOpenAgentDrawer={() => setAgentDrawerOpen(true)}
              onOpenAuthModal={() => setAuthModalOpen(true)}
              onInspectLook={(look) => openLookInStudio(look, false)}
            />
          </Suspense>
        )}

        {view === 'designers' && (
          <Suspense fallback={<div className="max-w-[1380px] mx-auto px-10 py-24 text-xs font-mono-tech text-[#858076]">Loading Studios…</div>}>
            <DesignersDirectory
              designers={designers}
              allLooks={feedLooks}
              likedIds={likedIds}
              fitProfile={fitProfile}
              locale={locale}
              authSession={authSession}
              sessionToken={sessionToken}
              onSelectDesigner={(h) => {
                setCardEditIntent(false);
                openDesignerCard(h);
              }}
              onInspectLook={(look) => openLookInStudio(look, false)}
              onOpenUploadModal={() => setUploadModalOpen(true)}
              onOpenAuthModal={() => setAuthModalOpen(true)}
              onOpenMcpHub={() => setAgentDrawerOpen(true)}
              onOpenSupportModal={(focus = 'studio_pro') => {
                setSupportModalFocus(focus);
                setSupportModalOpen(true);
              }}
              onOpenPreviewCard={(draft) => openShareablePreviewCard(draft, false)}
              initialDirectoryTab={directoryTabIntent}
            />
          </Suspense>
        )}

        {view === 'designer-card' && selectedDesignerHandle && (
          <Suspense fallback={<div className="max-w-[1260px] mx-auto px-10 py-24 text-xs font-mono-tech text-[#858076]">Loading Studio Monograph…</div>}>
            <DesignerCardView
              handle={selectedDesignerHandle}
              locale={locale}
              authSession={authSession}
              sessionToken={sessionToken}
              fallbackLooks={feedLooks}
              initialEdit={cardEditIntent}
              initialStoreKitOpen={cardStoreKitIntent}
              initialPreviewDraft={activeCardPreviewDraft}
              initialMarketingPreviewOpen={cardMarketingPreviewIntent}
              onBack={() => {
                setCardEditIntent(false);
                setCardStoreKitIntent(false);
                setActiveCardPreviewDraft(null);
                setCardMarketingPreviewIntent(false);
                handleChangePrimaryView('designers');
              }}
              onInspectLook={(look) => openLookInStudio(look, false)}
              onRemixLook={(look) => {
                openLookInStudio(look, true);
                const displayTitle = locale === 'zh' ? look.title : look.titleEn || look.title;
                showToast(
                  pick(locale, {
                    en: `Ready to iterate “${displayTitle}” — pick any color, fabric, or detail!`,
                    es: `Listo para editar «${displayTitle}»: elige color, tejido o detalle.`,
                    zh: `已进入「${displayTitle}」改款台——点选任意颜色、面料或版型即可迭代！`,
                  }),
                );
              }}
              onOpenPoster={(look) => setPosterTarget(look)}
              onOpenMcpHub={() => setAgentDrawerOpen(true)}
              onOpenUploadModal={() => setUploadModalOpen(true)}
              onOpenSupportModal={(focus = 'studio_pro') => {
                setSupportModalFocus(focus);
                setSupportModalOpen(true);
              }}
              onOpenAuthModal={() => setAuthModalOpen(true)}
              onRequestCustomOrder={(look) => {
                void import('./engine/fitPhysics').then(({ evaluateGarmentFit }) => {
                  setBespokeTarget({
                    design: look,
                    fit: evaluateGarmentFit(look, fitProfile, locale),
                  });
                });
              }}
              onProfileUpdated={(updated) => {
                setAuthSession((prev) => (prev ? { ...prev, user: updated } : prev));
                setSelectedDesignerHandle(updated.handle);
                setConfig((prev) => ({ ...prev, authorHandle: `@${updated.handle}` }));
                showToast(
                  pick(locale, {
                    en: `Card updated: ${updated.handle}.fashiontalk.app`,
                    es: `Tarjeta actualizada: ${updated.handle}.fashiontalk.app`,
                    zh: `名片已更新：${updated.handle}.fashiontalk.app`,
                  }),
                );
              }}
            />
          </Suspense>
        )}

        {view === 'closet' && (
          <Suspense fallback={<div className="max-w-[1260px] mx-auto px-10 py-24 text-xs font-mono-tech text-[#858076]">Loading Archive…</div>}>
            <ArchiveView
              userDesigns={userDesigns}
              likedDesigns={likedDesigns}
              catalogLooks={feedLooks}
              authorHandle={activeHandle}
              locale={locale}
              onOpenInStudio={(d) => {
                setActiveDraft(d);
                setActiveVersionNum(d.versions[d.versions.length - 1]?.version ?? null);
                setSourceBeforeRemix(null);
                setView('stage');
              }}
              onOpenPoster={(d) => setPosterTarget(d)}
              onDeleteDesign={(id) => {
                const target = userDesigns.find((d) => d.id === id);
                if (sessionToken && target?.isCloudSynced && target.slug) {
                  const slug = target.slug;
                  void import('./engine/convexBridge').then(({ deleteDesignInConvex }) =>
                    deleteDesignInConvex(sessionToken, slug),
                  );
                }
                setUserDesigns((prev) => prev.filter((d) => d.id !== id));
                showToast(
                  pick(locale, {
                    en: 'Removed from creations',
                    es: 'Eliminado de tus creaciones',
                    zh: '已移出我的创作',
                  }),
                );
              }}
              onCopyShareLink={handleCopyShareLink}
              onImportShareInput={handleImportShareInput}
              onExportBackup={handleExportBackup}
              onImportBackupFile={handleImportBackupFile}
              onOpenSupportModal={(focus = 'patron') => {
                setSupportModalFocus(focus);
                setSupportModalOpen(true);
              }}
              onGoCreate={() => {
                setActiveDraft(null);
                setView('stage');
              }}
            />
          </Suspense>
        )}
      </main>

      <MobileBottomDock
        view={view}
        isInStudio={isStudioModeActive}
        myCount={userDesigns.length}
        locale={locale}
        onSelectExplore={() => handleChangePrimaryView('stage')}
        onQuickCreate={() => {
          handleChangePrimaryView('stage');
          setMobileCreateNonce((n) => n + 1);
        }}
        onSelectStudios={() => handleChangePrimaryView('designers')}
        onSelectSaved={() => handleChangePrimaryView('closet')}
      />

      {/* Lazy-Loaded V10 Overlays (Zero First-Paint Bundle Bloat!) */}
      <Suspense fallback={null}>
        {preferencesModalOpen && (
          <LanguageBackdropModal
            open={preferencesModalOpen}
            locale={locale}
            backdrop={backdrop}
            unit={fitProfile.unit}
            onChangeLocale={(next) => setLocale(next)}
            onChangeBackdrop={(next) => setBackdrop(next)}
            onChangeUnit={(nextUnit) => updateFitProfile((prev) => ({ ...prev, unit: nextUnit }))}
            onClose={() => setPreferencesModalOpen(false)}
          />
        )}

        {supportModalOpen && (
          <SupportProjectModal
            open={supportModalOpen}
            locale={locale}
            initialFocus={supportModalFocus}
            authSession={authSession}
            sessionToken={sessionToken}
            onRequireAuth={() => {
              setSupportModalOpen(false);
              setAuthModalOpen(true);
            }}
            onClose={() => setSupportModalOpen(false)}
          />
        )}

        {quickLaunchOpen && (
          <QuickLaunchModal
            open={quickLaunchOpen}
            initialTab={quickLaunchTab}
            initialLookSlug={quickLaunchLookSlug}
            locale={locale}
            authSession={authSession}
            sessionToken={sessionToken}
            onOpenPreviewCard={(draft, copiedAlready) => {
              setQuickLaunchOpen(false);
              openShareablePreviewCard(draft, Boolean(copiedAlready));
            }}
            onRunQuickScenario={(scenario) => {
              const trench =
                feedLooks.find((l) => l.slug === 'ft-001-rain-night-trench') ?? feedLooks[0];
              if (scenario === 'sample-room') {
                setDirectoryTabIntent('sample-rooms');
                handleChangePrimaryView('designers');
                return;
              }
              if (!trench) return;
              if (scenario === 'petite-fit') {
                updateFitProfile((prev) => ({ ...prev, heightCm: 158 }));
                openLookInStudio(trench, false);
                setStudioHookNonce({ nonce: Date.now(), mode: 'drag-card' });
                return;
              }
              if (scenario === 'dxf-cad') {
                openLookInStudio(trench, false);
                setStudioHookNonce({ nonce: Date.now(), mode: 'dxf' });
                return;
              }
              openLookInStudio(trench, true);
              void handleSpeakEdit(
                pick(locale, {
                  en: 'Switch fabric to bone-white washed Belgian linen and shorten to clean midi length',
                  es: 'Cambiar tejido a lino lavado blanco hueso y largo midi',
                  zh: '换成月白水洗比利时亚麻面料，衣长改为利落中长款',
                }),
                trench,
                false,
              ).then(() => {
                setStudioHookNonce({ nonce: Date.now(), mode: 'compare' });
              });
            }}
            onOpenAgentDrawer={() => setAgentDrawerOpen(true)}
            onClose={() => {
              setQuickLaunchOpen(false);
              try {
                if (
                  window.location.pathname === '/start' ||
                  window.location.pathname === '/quickstart' ||
                  window.location.pathname === '/launch' ||
                  window.location.pathname === '/deploy' ||
                  window.location.pathname === '/preview'
                ) {
                  window.history.replaceState({}, '', '/');
                }
              } catch {
                // ignore
              }
            }}
          />
        )}

        {fitPassportOpen && (
          <FitPassportModal
            open={fitPassportOpen}
            fitProfile={fitProfile}
            hasSavedFitProfile={hasSavedFitProfile}
            catalogLooks={feedLooks}
            locale={locale}
            friendSpec={incomingTwinFriendSpec}
            defaultDisplayName={authSession?.user.displayName || ''}
            onUpdateFitProfile={updateFitProfile}
            onOpenLook={(look) => openLookInStudio(look, false)}
            onOpenStudioCard={(h) => openDesignerCard(h)}
            onCreateCallingCardFromTaste={(draft) => openShareablePreviewCard(draft, false)}
            onOpenCapsuleBuilder={() => setCapsuleOpen(true)}
            onClose={() => {
              setFitPassportOpen(false);
              try {
                if (
                  window.location.pathname === '/twin' ||
                  window.location.pathname === '/passport' ||
                  window.location.pathname === '/fit-id' ||
                  window.location.pathname === '/fit-passport'
                ) {
                  window.history.replaceState({}, '', '/');
                }
              } catch {
                // ignore
              }
            }}
          />
        )}

        {storeFitOpen && (
          <StoreFitVerdictModal
            open={storeFitOpen}
            locale={locale}
            fitProfile={fitProfile}
            hasSavedFitProfile={hasSavedFitProfile}
            onUpdateFitProfile={updateFitProfile}
            catalogLooks={feedLooks}
            initialSpec={incomingStoreFitSpec}
            initialRawChartText={incomingStoreFitRawText}
            onInspectLook={(look) => openLookInStudio(look, false)}
            onOpenFitPassport={() => setFitPassportOpen(true)}
            onOpenBestieDuel={(spec) => {
              setIncomingDuelSpec(spec);
              setDuelOpen(true);
            }}
            onNotify={showToast}
            onClose={() => {
              setStoreFitOpen(false);
              try {
                if (
                  window.location.pathname === '/fit' ||
                  window.location.pathname === '/fit-check' ||
                  window.location.pathname === '/will-it-fit'
                ) {
                  window.history.replaceState({}, '', '/');
                }
              } catch {
                // ignore
              }
            }}
          />
        )}

        {capsuleOpen && (
          <CapsuleWardrobeModal
            open={capsuleOpen}
            locale={locale}
            fitProfile={fitProfile}
            hasSavedFitProfile={hasSavedFitProfile}
            initialSpec={incomingCapsuleSpec}
            catalogLooks={feedLooks}
            defaultOwnerName={authSession?.user.displayName || ''}
            onUpdateFitProfile={updateFitProfile}
            onOpenLook={(look) => openLookInStudio(look, false)}
            onOpenStudioCard={(h) => openDesignerCard(h)}
            onNotify={showToast}
            onClose={() => {
              setCapsuleOpen(false);
              try {
                if (
                  window.location.pathname === '/capsule' ||
                  window.location.pathname === '/pack' ||
                  window.location.pathname === '/wardrobe'
                ) {
                  window.history.replaceState({}, '', '/');
                }
              } catch {
                // ignore
              }
            }}
          />
        )}

        {duelOpen && (
          <BestieDuelModal
            open={duelOpen}
            locale={locale}
            fitProfile={fitProfile}
            initialSpec={incomingDuelSpec}
            catalogLooks={feedLooks}
            onUpdateFitProfile={updateFitProfile}
            onInspectLook={(look) => openLookInStudio(look, false)}
            onNotify={showToast}
            onClose={() => {
              setDuelOpen(false);
              try {
                if (
                  window.location.pathname === '/duel' ||
                  window.location.pathname === '/vs' ||
                  window.location.pathname === '/compare-height'
                ) {
                  window.history.replaceState({}, '', '/');
                }
              } catch {
                // ignore
              }
            }}
          />
        )}

        {demoModalOpen && (
          <DemoReelModal
            open={demoModalOpen}
            locale={locale}
            onTryAction={(action) => {
              const trench =
                feedLooks.find((l) => l.slug === 'ft-001-rain-night-trench') ?? feedLooks[0];
              if (action === 'studio-card') {
                openDesignerCard('lin_atelier', true);
                return;
              }
              if (!trench) return;
              if (action === 'petite-fit') {
                updateFitProfile((prev) => ({ ...prev, heightCm: 158 }));
                openLookInStudio(trench, false);
                setStudioHookNonce({ nonce: Date.now(), mode: 'fit' });
                return;
              }
              if (action === 'instant-remix') {
                openLookInStudio(trench, true);
                void handleSpeakEdit(
                  pick(locale, {
                    en: 'Switch fabric to bone-white washed Belgian linen and shorten to clean midi length',
                    es: 'Cambiar tejido a lino lavado blanco hueso y largo midi',
                    zh: '换成月白水洗比利时亚麻面料，衣长改为利落中长款',
                  }),
                  trench,
                  false,
                ).then(() => {
                  setStudioHookNonce({ nonce: Date.now(), mode: 'compare' });
                });
                return;
              }
              openLookInStudio(trench, false);
              setStudioHookNonce({ nonce: Date.now(), mode: 'inspect' });
            }}
            onClose={() => {
              setDemoModalOpen(false);
              try {
                if (window.location.pathname === '/demo' || window.location.pathname === '/tour') {
                  window.history.replaceState({}, '', '/');
                }
              } catch {
                // ignore
              }
            }}
          />
        )}

        {authModalOpen && (
          <AuthModal
            open={authModalOpen}
            locale={locale}
            authSession={authSession}
            sessionToken={sessionToken}
            claimDraft={activeCardPreviewDraft}
            onAuthenticated={(token, sessionState) => {
              setSessionToken(token);
              setAuthSession(sessionState);
              setConfig((prev) => ({ ...prev, authorHandle: `@${sessionState.user.handle}` }));
              try {
                localStorage.setItem(STORAGE_KEYS.sessionToken, JSON.stringify(token));
              } catch {
                // ignore
              }
              const wasClaimingPreview = Boolean(activeCardPreviewDraft);
              setActiveCardPreviewDraft(null);
              setAuthModalOpen(false);
              if (wasClaimingPreview) {
                openDesignerCard(sessionState.user.handle, true);
              }
              showToast(
                pick(locale, {
                  en: `Signed in as @${sessionState.user.handle} (${sessionState.session.rememberDays}d session)`,
                  es: `Sesión iniciada como @${sessionState.user.handle} (${sessionState.session.rememberDays}d)`,
                  zh: `已通过邮箱 2FA 登录 @${sessionState.user.handle}（有效期 ${sessionState.session.rememberDays} 天）`,
                }),
              );
            }}
            onSignedOut={() => {
              setSessionToken(null);
              setAuthSession(null);
              try {
                localStorage.removeItem(STORAGE_KEYS.sessionToken);
              } catch {
                // ignore
              }
              showToast(
                pick(locale, {
                  en: 'Signed out cleanly.',
                  es: 'Sesión cerrada correctamente.',
                  zh: '已安全退出登录。',
                }),
              );
            }}
            onOpenMyCard={openDesignerCard}
            onOpenMcpHub={() => setAgentDrawerOpen(true)}
            onClose={() => setAuthModalOpen(false)}
          />
        )}

        {agentDrawerOpen && (
          <AgentDrawer
            open={agentDrawerOpen}
            config={config}
            locale={locale}
            authSession={authSession}
            sessionToken={sessionToken}
            onSaveConfig={(next) => {
              setConfig(next);
              showToast(
                pick(locale, {
                  en: 'Your local AI configuration is saved.',
                  es: 'Tu configuración de IA local se ha guardado.',
                  zh: '你的个人 AI 配置已保存在本地浏览器。',
                }),
              );
            }}
            onOpenAuthModal={() => {
              setAgentDrawerOpen(false);
              setAuthModalOpen(true);
            }}
            onRefreshSession={() => refreshAuthSession()}
            onClose={() => setAgentDrawerOpen(false)}
          />
        )}

        {publishTarget && (
          <PublishModal
            design={publishTarget}
            defaultHandle={activeHandle}
            locale={locale}
            onClose={() => setPublishTarget(null)}
            onConfirmPublish={handleConfirmPublish}
            onOpenPoster={(d) => setPosterTarget(d)}
          />
        )}

        {posterTarget && (
          <PosterModal
            design={posterTarget}
            defaultHandle={activeHandle}
            locale={locale}
            onClose={() => setPosterTarget(null)}
            onCopyShareLink={handleCopyShareLink}
          />
        )}

        {bespokeTarget && (
          <BespokeSpecModal
            open={Boolean(bespokeTarget)}
            design={bespokeTarget.design}
            profile={fitProfile}
            fit={bespokeTarget.fit}
            defaultEmail={authSession?.user.email}
            defaultName={authSession?.user.displayName}
            locale={locale}
            onSubmitted={(studioHandle) =>
              showToast(
                pick(locale, {
                  en: `Bespoke fit ticket sent to @${studioHandle}!`,
                  es: `Ficha de ajuste enviada a @${studioHandle}.`,
                  zh: `身形定制规格单已发送给 @${studioHandle}！`,
                }),
              )
            }
            onClose={() => setBespokeTarget(null)}
          />
        )}

        {aiImportOpen && (
          <AiImportModal
            open={aiImportOpen}
            onClose={() => setAiImportOpen(false)}
            authorHandle={activeHandle}
            locale={locale}
            onMaterializeDesign={(materialized) => {
              setActiveDraft(materialized);
              setActiveVersionNum(1);
              setSourceBeforeRemix(null);
              upsertUserDesign(materialized);
              handleChangePrimaryView('stage');
              showToast(
                pick(locale, {
                  en: `Materialized “${materialized.titleEn}” with live Flat Sketch & XS–XL Cut-Sheet!`,
                  es: `«${materialized.titleEn}» materializado en el Atelier.`,
                  zh: `已将「${materialized.title}」物化进工坊（含平面款式图与打版工艺单）！`,
                }),
              );
            }}
          />
        )}

        {uploadModalOpen && (
          <StudioLookUploadModal
            open={uploadModalOpen}
            defaultHandle={activeHandle}
            locale={locale}
            onImportComplete={async (newLook, publishToCloud) => {
              let finalized = newLook;
              if (publishToCloud) {
                try {
                  const { publishDesignToConvex } = await import('./engine/convexBridge');
                  const cloudRes = await publishDesignToConvex(newLook, {
                    authorHandle: newLook.authorHandle,
                    sessionToken,
                  });
                  if (cloudRes) {
                    finalized = {
                      ...newLook,
                      slug: cloudRes.slug,
                      issueCode: cloudRes.issueCode,
                      isCloudSynced: true,
                    };
                  }
                } catch {
                  // Graceful local save if offline or free limit hit
                }
              }
              upsertUserDesign(finalized);
              setActiveDraft(finalized);
              setView('stage');
              showToast(
                pick(locale, {
                  en: `Published “${finalized.titleEn}” with Fit Physics & Studio Embed ready!`,
                  es: `«${finalized.titleEn}» publicado con física de ajuste y widget listos.`,
                  zh: `已发布「${finalized.title}」，身形物理与独立站嵌入组件已自动生成！`,
                }),
              );
            }}
            onClose={() => setUploadModalOpen(false)}
          />
        )}
      </Suspense>

      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[85] px-5 py-2.5 rounded-full bg-[#111111] text-white text-xs font-medium shadow-[0_14px_36px_-10px_rgba(17,17,17,0.42)] max-w-[90vw] text-center animate-page-enter pointer-events-none">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
