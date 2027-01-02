import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Award,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  GitFork,
  Globe,
  Heart,
  Image as ImageIcon,
  Loader2,
  MapPin,
  MessageCircle,
  Palette,
  QrCode,
  Ruler,
  Scissors,
  ShieldCheck,
  Sparkles,
  Store,
  UserPlus,
  Wand2,
} from 'lucide-react';
import { ENV_CONFIG } from '../config/creator';
import { pick } from '../data/i18n';
import {
  buildReadableBioTemplates,
  getLocalizedDesignerBio,
  getLocalizedTitle,
  getLocalizedVoiceQuote,
} from '../data/lookLocalization';
import {
  buildAiPromoteMyCardBrief,
  buildCardMarkdownDossierUrl,
  buildExternalAiPromoLaunchUrls,
  buildRackItemFitCheckUrl,
  buildRackItemWhatsAppOrderUrl,
  buildStudioBioCopy,
  buildStudioLineSheetPostCopy,
  buildStudioVCard,
  buildWhatsAppDirectChatUrl,
  buildWhatsAppShareCardUrl,
  BUYER_FIT_QUICK_LENGTHS_CM,
  BuyerFitQuickCategory,
  BuyerUsualSize,
  CALLING_CARD_MOTIFS,
  CALLING_CARD_THEME_ORDER,
  CALLING_CARD_THEMES,
  CARD_VISITOR_HEIGHT_CHIPS,
  CARD_VISITOR_SIZE_CHIPS,
  computeCardVisitorFitHint,
  evaluateRackItemOnVisitorHeight,
  extractStudioSignaturePalette,
  formatWhatsAppDisplay,
  replaceWhatsAppCountryPrefix,
  resolveOfferingLabel,
  sanitizeCardOfferings,
  sanitizeStudioRackItems,
  STUDIO_CRAFT_RACK_PRESETS,
  STUDIO_HIGHLIGHT_BADGES,
} from '../engine/callingCardKit';
import {
  applyStudioCraftSelection,
  buildCompactCardShareUrl,
  buildDirectBuyerDmFitKit,
  composeZeroTypingStudioCopy,
  createCleanZeroTypingStudioDraft,
  derivePreviewHandle,
  draftToDesignerProfile,
  resolvePreviewSampleLooks,
  STUDIO_CITY_CHIPS,
  STUDIO_CRAFT_CHIPS,
  StudioCardPreviewDraft,
  WHATSAPP_COUNTRY_PREFIXES,
} from '../engine/cardPreviewCodec';
import {
  computeFallbackStudioRoiSummary,
  fetchDesignerByHandle,
  subscribeStudioInquiries,
  subscribeStudioRoiSummary,
  updateDesignerProfileInConvex,
} from '../engine/convexBridge';
import { formatBuildLabel } from '../engine/fitPhysics';
import { copyTextSafe, triggerBlobDownload, triggerPngDownload } from '../engine/nativeShare';
import type { CallingCardFormat } from '../engine/posterRenderer';
import { sanitizeExternalHref } from '../engine/routeResolver';
import { resolveArtDirectionVisual } from '../engine/visualDirector';
import { GarmentImage } from './GarmentImage';
import { HandleAvailabilityBar } from './HandleAvailabilityBar';
import { ReadableStudioBio } from './ReadableStudioBio';
import type { SupportModalFocus } from './SupportProjectModal';

const StudioMarketingPreviewPanel = lazy(() =>
  import('./StudioMarketingPreviewPanel').then((m) => ({
    default: m.StudioMarketingPreviewPanel,
  })),
);
const StudioQrPassModal = lazy(() => import('./StudioQrPassModal'));
import {
  AuthSessionState,
  BodyBuild,
  CallingCardMotif,
  CallingCardTheme,
  DesignerProfile,
  FashionDesign,
  HandleAliasSummary,
  HandleAvailabilityResult,
  Locale,
  StudioBespokeInquiry,
  StudioFitRoiSummary,
  UserFitProfile,
} from '../types/fashion';

interface DesignerCardViewProps {
  handle: string;
  locale: Locale;
  authSession: AuthSessionState | null;
  sessionToken: string | null;
  fallbackLooks: FashionDesign[];
  fitProfile?: UserFitProfile;
  hasSavedFitProfile?: boolean;
  onUpdateFitProfile?: (next: UserFitProfile) => void;
  initialEdit?: boolean;
  initialStoreKitOpen?: boolean;
  initialPreviewDraft?: StudioCardPreviewDraft | null;
  onBack: () => void;
  onInspectLook: (look: FashionDesign) => void;
  onRemixLook: (look: FashionDesign) => void;
  onOpenPoster: (look: FashionDesign) => void;
  onOpenMcpHub: () => void;
  onOpenUploadModal?: () => void;
  onOpenSupportModal?: (focus?: SupportModalFocus) => void;
  onOpenAuthModal?: () => void;
  onRequestCustomOrder?: (look: FashionDesign) => void;
  onProfileUpdated: (updated: DesignerProfile) => void;
}

const ACCENT_SWATCHES = ['#1F3A3D', '#141312', '#8F2429', '#B83B5E', '#4B5257', '#233554', '#555E4A', '#9A6B3F'];
const THEME_ORDER: readonly CallingCardTheme[] = CALLING_CARD_THEME_ORDER;
const MOTIF_ORDER: readonly CallingCardMotif[] = ['ribbon', 'shears', 'sparkle', 'monogram'];

function formatExternalHref(raw: string, base?: string): string {
  return sanitizeExternalHref(raw, base) || '#';
}

function extractCleanHandle(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\/(www\.)?(instagram\.com|tiktok\.com|x\.com|twitter\.com|facebook\.com)\/?/i, '')
    .replace(/^@+/, '')
    .replace(/\/+$/, '');
}

/**
 * V1.1 Flagship Studio Calling Card & Growth Hub:
 * - Physical x Digital luxury calling card with 3 live finishes (Gallery Ivory / Warm Linen / Editorial Noir)
 * - Studio portrait avatar, woven 5-color signature palette strip, live handle deduplication + 90-day protection
 * - Dual PNG export (Portrait 4:5 for IG/TikTok/X & Horizontal 16:9 Business Card) + 1-tap Save Contact (.vcf vCard)
 * - Built-in Store & Bio Growth Kit (IG/TikTok bio copy + 1-line Shopify/Web Fit-Checker embed)
 */
export const DesignerCardView: React.FC<DesignerCardViewProps> = ({
  handle,
  locale,
  authSession,
  sessionToken,
  fallbackLooks,
  fitProfile,
  hasSavedFitProfile = false,
  onUpdateFitProfile,
  initialEdit = false,
  initialStoreKitOpen = false,
  initialPreviewDraft = null,
  onBack,
  onInspectLook,
  onRemixLook,
  onOpenPoster,
  onOpenMcpHub,
  onOpenUploadModal,
  onOpenSupportModal,
  onOpenAuthModal,
  onRequestCustomOrder,
  onProfileUpdated,
}) => {
  const [profile, setProfile] = useState<DesignerProfile | null>(() =>
    initialPreviewDraft ? draftToDesignerProfile(initialPreviewDraft) : null,
  );
  const [isUnclaimedHandle, setIsUnclaimedHandle] = useState<boolean>(() =>
    Boolean(initialPreviewDraft),
  );
  const [livePreviewDraft, setLivePreviewDraft] = useState<StudioCardPreviewDraft | null>(
    initialPreviewDraft,
  );
  const [previewDecoratorOpen, setPreviewDecoratorOpen] = useState<boolean>(false);
  // Calm subtractive default: ONLY open the heavy Store & MCP panel when explicitly requested via Store Kit!
  const [marketingPreviewOpen, setMarketingPreviewOpen] = useState<boolean>(
    Boolean(initialStoreKitOpen),
  );
  const [marketingInitialChannel, setMarketingInitialChannel] = useState<'social' | 'deploy'>(
    initialStoreKitOpen ? 'deploy' : 'social',
  );
  const [looks, setLooks] = useState<FashionDesign[]>(() =>
    initialPreviewDraft ? resolvePreviewSampleLooks(initialPreviewDraft, fallbackLooks) : [],
  );
  const [aliases, setAliases] = useState<HandleAliasSummary[]>([]);
  const [redirectedFrom, setRedirectedFrom] = useState<string | undefined>(undefined);
  const [inquiries, setInquiries] = useState<StudioBespokeInquiry[]>([]);
  const [loading, setLoading] = useState<boolean>(() => !initialPreviewDraft);

  // Calling card UX controls
  const [activeTheme, setActiveTheme] = useState<CallingCardTheme>(
    () => initialPreviewDraft?.cardTheme || 'ivory',
  );
  const [cardFormat, setCardFormat] = useState<CallingCardFormat>('business');
  const [roiSummary, setRoiSummary] = useState<StudioFitRoiSummary | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [downloadingCard, setDownloadingCard] = useState(false);
  const [showQrPass, setShowQrPass] = useState(false);
  const [aiPromoKitOpen, setAiPromoKitOpen] = useState(false);
  const [buyerFitLinkOpen, setBuyerFitLinkOpen] = useState(false);
  const [buyerFitCat, setBuyerFitCat] = useState<BuyerFitQuickCategory>('coat');
  const [buyerFitCm, setBuyerFitCm] = useState<number>(118);
  const [buyerFitMultiSize, setBuyerFitMultiSize] = useState<boolean>(true);
  const [visitorHeightCm, setVisitorHeightCm] = useState<number | null>(() =>
    hasSavedFitProfile && fitProfile ? fitProfile.heightCm : null,
  );
  const [visitorUsualSize, setVisitorUsualSize] = useState<BuyerUsualSize | null>(
    () => fitProfile?.usualSize ?? null,
  );

  // Owner inline editor & 1-click quick link rename state
  const [editing, setEditing] = useState(false);
  const [quickRenameOpen, setQuickRenameOpen] = useState(false);
  const [quickHandleInput, setQuickHandleInput] = useState('');
  const [quickHandleResult, setQuickHandleResult] = useState<HandleAvailabilityResult | null>(null);
  const [quickHandleChecking, setQuickHandleChecking] = useState(false);
  const [claimedLiveStudio, setClaimedLiveStudio] = useState<{
    handle: string;
    displayName: string;
    redirectedFrom?: string;
    profile: DesignerProfile;
    looks: FashionDesign[];
    aliases: HandleAliasSummary[];
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [renameSuccessMsg, setRenameSuccessMsg] = useState<string | null>(null);

  const [formHandle, setFormHandle] = useState('');
  const [formName, setFormName] = useState('');
  const [formBio, setFormBio] = useState('');
  const [formLocation, setFormLocation] = useState('');
  const [formSpecialty, setFormSpecialty] = useState('');
  const [formWhatsapp, setFormWhatsapp] = useState('');
  const [formWebsite, setFormWebsite] = useState('');
  const [formInstagram, setFormInstagram] = useState('');
  const [formTiktok, setFormTiktok] = useState('');
  const [formX, setFormX] = useState('');
  const [formFacebook, setFormFacebook] = useState('');
  const [formAvailable, setFormAvailable] = useState(true);
  const [formHex, setFormHex] = useState('#1F3A3D');
  const [formAvatarUrl, setFormAvatarUrl] = useState<string>('');
  const [formTheme, setFormTheme] = useState<CallingCardTheme>('ivory');
  const [formMotif, setFormMotif] = useState<CallingCardMotif>('ribbon');

  const [checkingHandle, setCheckingHandle] = useState(false);
  const [handleCheck, setHandleCheck] = useState<HandleAvailabilityResult | null>(null);

  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const previewCoverInputRef = useRef<HTMLInputElement | null>(null);
  const initialEditAppliedRef = useRef(false);

  const cleanHandle = handle.replace(/^@/, '').toLowerCase();
  const activeHandle = profile?.handle?.toLowerCase() || cleanHandle;
  const isOwner = Boolean(
    authSession &&
      (authSession.user.handle.toLowerCase() === activeHandle ||
        authSession.user.handle.toLowerCase() === cleanHandle),
  );

  useEffect(() => {
    setLivePreviewDraft(initialPreviewDraft);
    if (initialStoreKitOpen) {
      setMarketingInitialChannel('deploy');
      setMarketingPreviewOpen(true);
    } else {
      setMarketingPreviewOpen(false);
    }
  }, [initialPreviewDraft, initialStoreKitOpen, cleanHandle]);

  useEffect(() => {
    let active = true;
    setClaimedLiveStudio(null);
    setQuickRenameOpen(false);
    if (initialPreviewDraft) {
      const synthesized = draftToDesignerProfile(initialPreviewDraft);
      setIsUnclaimedHandle(true);
      setProfile(synthesized);
      setActiveTheme(synthesized.cardTheme || 'linen');
      setLooks(resolvePreviewSampleLooks(initialPreviewDraft, fallbackLooks));
      setAliases([]);
      setLoading(false);

      // Forward-compatibility check: if this preview handle was subsequently claimed (or renamed!) in Convex, offer 1-tap switch to official live card!
      fetchDesignerByHandle(cleanHandle)
        .then((liveRes) => {
          if (!active || !liveRes) return;
          setClaimedLiveStudio({
            handle: liveRes.profile.handle,
            displayName: liveRes.profile.displayName,
            redirectedFrom: liveRes.redirectedFrom,
            profile: liveRes.profile,
            looks: liveRes.looks,
            aliases: liveRes.aliases || [],
          });
        })
        .catch(() => {
          // ignore offline
        });

      return () => {
        active = false;
      };
    }

    setLoading(true);
    setRedirectedFrom(undefined);
    initialEditAppliedRef.current = false;
    fetchDesignerByHandle(cleanHandle)
      .then((res) => {
        if (!active) return;
        if (res) {
          setIsUnclaimedHandle(false);
          setLivePreviewDraft(null);
          setProfile(res.profile);
          setActiveTheme(res.profile.cardTheme || 'ivory');
          setLooks(res.looks);
          setAliases(res.aliases || []);
          setRedirectedFrom(res.redirectedFrom);
          const canonicalPath = `/@${encodeURIComponent(res.profile.handle)}`;
          if (
            typeof window !== 'undefined' &&
            !window.location.hostname.endsWith(`.${res.profile.handle}.fashiontalk.app`) &&
            window.location.pathname !== canonicalPath &&
            !window.location.pathname.startsWith('/preview/')
          ) {
            try {
              window.history.replaceState({}, '', `${canonicalPath}${window.location.search}`);
            } catch {
              // ignore
            }
          }
        } else {
          const matchedLooks = fallbackLooks.filter(
            (l) => l.authorHandle.replace(/^@/, '').toLowerCase() === cleanHandle,
          );
          const ownerFallback = isOwner && authSession ? authSession.user : null;
          const unclaimed = !ownerFallback && matchedLooks.length === 0;
          setIsUnclaimedHandle(unclaimed);
          if (unclaimed) {
            const prettyName = cleanHandle
              .split(/[_-]+/)
              .filter(Boolean)
              .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
              .join(' ');
            const autoDraft = createCleanZeroTypingStudioDraft({
              displayName: prettyName || `@${cleanHandle}`,
              locale,
            });
            const draftProfile = draftToDesignerProfile(autoDraft);
            setLivePreviewDraft(autoDraft);
            setMarketingPreviewOpen(false);
            setProfile(draftProfile);
            setActiveTheme(draftProfile.cardTheme || 'sakura');
            setLooks(resolvePreviewSampleLooks(autoDraft, fallbackLooks));
          } else {
            const fallbackProfile: DesignerProfile =
              ownerFallback ?? {
                id: `local-${cleanHandle}`,
                handle: cleanHandle,
                displayName: `@${cleanHandle}`,
                bio: 'Independent fashion creator on Fashion Talk.',
                location: 'Global Atelier',
                specialty: 'Contemporary Design',
                avatarHex: matchedLooks[0]?.dna.palette[0]?.hex ?? '#1F3A3D',
                avatarImageUrl: matchedLooks[0]?.customImageUrl,
                cardTheme: 'ivory',
                availableForWork: true,
                mcpConnected: false,
                plan: 'free',
              };
            setProfile(fallbackProfile);
            setActiveTheme(fallbackProfile.cardTheme || 'ivory');
            setLooks(matchedLooks);
          }
          setAliases([]);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [cleanHandle, fallbackLooks, isOwner, authSession, initialPreviewDraft]);

  const handleUpdateLivePreviewDraft = (next: StudioCardPreviewDraft) => {
    setLivePreviewDraft(next);
    const nextProfile = draftToDesignerProfile(next);
    setProfile(nextProfile);
    setActiveTheme(nextProfile.cardTheme || 'linen');
    setLooks(resolvePreviewSampleLooks(next, fallbackLooks));
    try {
      const cleanOrigin =
        typeof window !== 'undefined' && window.location.origin.startsWith('http')
          ? window.location.origin
          : ENV_CONFIG.siteUrl;
      const nextUrl = buildCompactCardShareUrl(next, cleanOrigin, locale);
      const parsed = new URL(nextUrl);
      window.history.replaceState({}, '', `${parsed.pathname}${parsed.search}`);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!isOwner || !sessionToken) {
      setInquiries([]);
      return;
    }
    return subscribeStudioInquiries(
      activeHandle,
      (rows) => {
        setInquiries(rows);
      },
      sessionToken,
    );
  }, [activeHandle, isOwner, sessionToken]);

  useEffect(() => {
    setRoiSummary(null);
    return subscribeStudioRoiSummary(activeHandle, (summary) => {
      setRoiSummary(summary);
    });
  }, [activeHandle]);

  useEffect(() => {
    if (initialEdit && isOwner && profile && !loading && !initialEditAppliedRef.current) {
      initialEditAppliedRef.current = true;
      startEditing();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialEdit, isOwner, profile, loading]);

  const signaturePalette = useMemo(
    () => (profile ? extractStudioSignaturePalette(profile, looks) : []),
    [profile, looks],
  );

  const startEditing = () => {
    if (!profile) return;
    setFormHandle(profile.handle);
    setFormName(profile.displayName);
    setFormBio(getLocalizedDesignerBio(profile, locale));
    setFormLocation(profile.location);
    setFormSpecialty(profile.specialty);
    setFormWhatsapp(profile.whatsapp || '');
    setFormWebsite(profile.website || '');
    setFormInstagram(profile.instagram || '');
    setFormTiktok(profile.tiktok || '');
    setFormX(profile.xHandle || '');
    setFormFacebook(profile.facebook || '');
    setFormAvailable(profile.availableForWork);
    setFormHex(profile.avatarHex);
    setFormAvatarUrl(profile.avatarImageUrl || '');
    setFormTheme(profile.cardTheme || activeTheme);
    setFormMotif(profile.cardMotif || 'ribbon');
    setEditError(null);
    setRenameSuccessMsg(null);
    setHandleCheck({
      available: true,
      status: 'current',
      normalized: profile.handle,
    });
    setEditing(true);
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    setEditError(null);
    try {
      const { optimizeAvatarPhotoFile } = await import('../engine/imageOptimizer');
      const optimized = await optimizeAvatarPhotoFile(file);
      setFormAvatarUrl(optimized.dataUrl);
      if (optimized.extractedPalette[0]?.hex) {
        setFormHex(optimized.extractedPalette[0].hex);
      }
    } catch {
      setEditError(
        pick(locale, {
          en: 'Could not process that portrait image. Try a JPG, PNG, or WebP photo.',
          es: 'No pudimos procesar esa foto. Prueba JPG, PNG o WebP.',
          zh: '头像处理失败，请换一张 JPG / PNG / WebP 图片。',
        }),
      );
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionToken) return;
    if (handleCheck && !handleCheck.available) {
      setEditError(handleCheck.reason || 'This studio link is unavailable.');
      return;
    }
    setSaving(true);
    setEditError(null);
    try {
      const res = await updateDesignerProfileInConvex(sessionToken, {
        handle: formHandle,
        displayName: formName,
        bio: formBio,
        location: formLocation,
        specialty: formSpecialty,
        whatsapp: formWhatsapp,
        website: formWebsite,
        instagram: formInstagram,
        tiktok: formTiktok,
        xHandle: formX,
        facebook: formFacebook,
        availableForWork: formAvailable,
        avatarHex: formHex,
        avatarImageUrl: formAvatarUrl,
        cardTheme: formTheme,
        cardMotif: formMotif,
      });
      if (!res.ok) {
        if (res.error === 'HANDLE_TAKEN') {
          setEditError(
            pick(locale, {
              en: 'That studio link is already claimed by another designer.',
              es: 'Ese enlace de estudio ya está ocupado por otro diseñador.',
              zh: '该工作室链接已被其他设计师占用，请换一个名称。',
            }),
          );
        } else if (res.error === 'HANDLE_PROTECTED_ALIAS') {
          setEditError(
            pick(locale, {
              en: 'This handle is reserved under another studio’s 90-day rename protection.',
              es: 'Este enlace está protegido durante 90 días por otro estudio.',
              zh: '该链接正处于其他工作室的 90 天更名保护期内，暂不可占用。',
            }),
          );
        } else if (res.error === 'HANDLE_COOLDOWN') {
          const until = res.nextAllowedAt
            ? new Date(res.nextAllowedAt).toLocaleDateString()
            : '14 days';
          setEditError(
            pick(locale, {
              en: `To prevent link squatting, studio handle changes pause for 14 days after two renames. Next change available: ${until}.`,
              es: `Para evitar acaparamiento, tras 2 cambios hay una espera de 14 días. Próximo cambio: ${until}.`,
              zh: `为防止恶意抢注占用，连续改名 2 次后需冷却 14 天。下次可修改时间：${until}。`,
            }),
          );
        } else {
          setEditError(res.error);
        }
        return;
      }

      setProfile(res.user);
      setActiveTheme(res.user.cardTheme || formTheme);
      if (res.aliases) setAliases(res.aliases);
      if (res.handleChanged && res.previousHandle) {
        setRenameSuccessMsg(
          pick(locale, {
            en: `Studio link updated to @${res.user.handle}. Your old link (@${res.previousHandle}) stays protected & redirects here for 90 days.`,
            es: `Enlace actualizado a @${res.user.handle}. Tu enlace anterior (@${res.previousHandle}) redirige aquí protegido durante 90 días.`,
            zh: `工作室链接已更新为 @${res.user.handle}。旧链接 @${res.previousHandle} 将自动为你保留并跳转 90 天，防止他人冒名抢注。`,
          }),
        );
        try {
          window.history.replaceState({}, '', `/@${encodeURIComponent(res.user.handle)}`);
        } catch {
          // ignore
        }
      }
      onProfileUpdated(res.user);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const handleQuickRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionToken || !profile) return;
    if (quickHandleResult && !quickHandleResult.available) {
      setEditError(quickHandleResult.reason || 'Handle unavailable');
      return;
    }
    setSaving(true);
    setEditError(null);
    try {
      const res = await updateDesignerProfileInConvex(sessionToken, {
        handle: quickHandleInput.trim(),
      });
      if (!res.ok) {
        setEditError(
          res.error === 'HANDLE_COOLDOWN'
            ? pick(locale, {
                en: 'Handle rename is in 14-day anti-squatting cooldown after two changes.',
                es: 'El cambio de enlace está en pausa de 14 días tras dos cambios.',
                zh: '连续修改 2 次链接后进入 14 天防抢注冷却期。',
              })
            : res.error,
        );
        return;
      }
      setProfile(res.user);
      if (res.aliases) setAliases(res.aliases);
      if (res.handleChanged && res.previousHandle) {
        setRenameSuccessMsg(
          pick(locale, {
            en: `Link updated to @${res.user.handle}! Old link @${res.previousHandle} stays forward-compatible & redirects here automatically.`,
            es: `¡Enlace actualizado a @${res.user.handle}! Tu enlace anterior @${res.previousHandle} sigue redirigiendo aquí.`,
            zh: `名片链接已更新为 @${res.user.handle}！旧链接 @${res.previousHandle} 已开启向前兼容自动跳转与 90 天防抢注保护。`,
          }),
        );
        try {
          window.history.replaceState({}, '', `/@${encodeURIComponent(res.user.handle)}`);
        } catch {
          // ignore
        }
      }
      onProfileUpdated(res.user);
      setQuickRenameOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const copyWithFeedback = async (id: string, text: string) => {
    const ok = await copyTextSafe(text);
    if (ok) {
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1800);
    }
  };

  const handleDownloadCallingCard = async (formatOverride?: CallingCardFormat) => {
    if (!profile) return;
    const fmt = formatOverride ?? cardFormat;
    const cardOrigin =
      typeof window !== 'undefined' ? window.location.origin : ENV_CONFIG.siteUrl;
    const exportCardUrl = livePreviewDraft
      ? buildCompactCardShareUrl(livePreviewDraft, cardOrigin, locale)
      : `${cardOrigin}/@${profile.handle}`;
    setDownloadingCard(true);
    try {
      const { renderDesignerCallingCard } = await import('../engine/posterRenderer');
      const dataUrl = await renderDesignerCallingCard(profile, looks, locale, {
        format: fmt,
        theme: activeTheme,
        cardUrl: exportCardUrl,
      });
      triggerPngDownload(dataUrl, `${profile.handle}-calling-card-${fmt}.png`);
    } finally {
      setDownloadingCard(false);
    }
  };

  const handleDownloadVCard = () => {
    if (!profile) return;
    const origin =
      typeof window !== 'undefined' ? window.location.origin : ENV_CONFIG.siteUrl;
    const vcf = buildStudioVCard(profile, origin, locale);
    triggerBlobDownload(vcf, 'text/vcard;charset=utf-8', `${profile.handle}-studio.vcf`);
  };

  if (loading || !profile) {
    return (
      <div className="max-w-5xl mx-auto px-5 py-24 flex flex-col items-center justify-center gap-3 ft-muted">
        <Loader2 className="w-6 h-6 animate-spin text-[var(--ink)]" />
        <span className="text-xs font-medium tracking-wide">
          {pick(locale, {
            en: 'Loading studio calling card…',
            es: 'Cargando tarjeta de estudio…',
            zh: '正在载入工作室数字名片…',
          })}
        </span>
      </div>
    );
  }

  const theme = CALLING_CARD_THEMES[editing ? formTheme : activeTheme] ?? CALLING_CARD_THEMES.ivory;
  const isDarkCard = theme.isDark;
  const activeMotifId: CallingCardMotif | undefined = editing ? formMotif : profile.cardMotif;
  const activeMotifSpec = activeMotifId ? CALLING_CARD_MOTIFS[activeMotifId] : null;
  const origin =
    typeof window !== 'undefined' ? window.location.origin : ENV_CONFIG.siteUrl;
  const isPreviewMode = Boolean(livePreviewDraft);
  const directCardUrl = isPreviewMode && livePreviewDraft
    ? buildCompactCardShareUrl(livePreviewDraft, origin, locale)
    : `${origin}/@${profile.handle}`;
  const visitorFitHint = computeCardVisitorFitHint(visitorHeightCm, visitorUsualSize, locale);
  const whatsappDirectChatUrl = buildWhatsAppDirectChatUrl(
    editing ? formWhatsapp : profile.whatsapp,
    profile.displayName,
    directCardUrl,
    locale,
    {
      buyerHeightCm: visitorHeightCm,
      buyerUsualSize: visitorUsualSize,
    },
  );
  const whatsappDisplay = formatWhatsAppDisplay(editing ? formWhatsapp : profile.whatsapp);
  const activeRackItems = livePreviewDraft?.rackItems ?? [];
  const whatsappShareCardUrl = buildWhatsAppShareCardUrl(
    profile,
    directCardUrl,
    locale,
    activeRackItems,
  );
  const dropMenuPostCopy = buildStudioLineSheetPostCopy(
    profile,
    directCardUrl,
    locale,
    activeRackItems,
  );
  const aiPromoBrief = buildAiPromoteMyCardBrief(
    profile,
    directCardUrl,
    locale,
    activeRackItems,
  );
  const aiPromoLaunchers = buildExternalAiPromoLaunchUrls(aiPromoBrief);
  const aiMarkdownDossierUrl = buildCardMarkdownDossierUrl(directCardUrl);
  const studioBuyerFitKit = buildDirectBuyerDmFitKit(
    {
      handle: profile.handle,
      displayName: profile.displayName,
      whatsapp: editing ? formWhatsapp : profile.whatsapp,
    },
    looks[0]?.slug || 'ft-001-rain-night-trench',
    origin,
    locale,
    {
      category: buyerFitCat,
      garmentLengthCm: buyerFitCm,
      includeSizeMatrix: buyerFitMultiSize,
    },
  );
  const vanityHost = `${profile.handle}.fashiontalk.app`;
  const totalLikes = looks.reduce((sum, l) => sum + l.likes, 0);
  const portraitUrl =
    (editing ? formAvatarUrl : profile.avatarImageUrl) ||
    (looks[0] ? resolveArtDirectionVisual(looks[0]).imageUrl : undefined);
  const effectiveRoi =
    roiSummary ??
    computeFallbackStudioRoiSummary(
      profile.handle,
      looks.length,
      totalLikes,
      inquiries.length,
    );

  const socialItems = [
    profile.website ? { label: 'Website / Store', href: formatExternalHref(profile.website) } : null,
    profile.instagram
      ? {
          label: `Instagram @${extractCleanHandle(profile.instagram)}`,
          href: formatExternalHref(profile.instagram, 'https://instagram.com/'),
        }
      : null,
    profile.tiktok
      ? {
          label: `TikTok @${extractCleanHandle(profile.tiktok)}`,
          href: formatExternalHref(profile.tiktok, 'https://www.tiktok.com/@'),
        }
      : null,
    profile.xHandle
      ? {
          label: `X @${extractCleanHandle(profile.xHandle)}`,
          href: formatExternalHref(profile.xHandle, 'https://x.com/'),
        }
      : null,
    profile.facebook
      ? {
          label: `Facebook`,
          href: formatExternalHref(profile.facebook, 'https://facebook.com/'),
        }
      : null,
  ].filter(Boolean) as Array<{ label: string; href: string }>;

  return (
    <div className="max-w-[1260px] mx-auto px-4 sm:px-10 pt-5 sm:pt-6 pb-28 sm:pb-24 space-y-9 sm:space-y-12 animate-page-enter">
      {/* Quiet Top Breadcrumb + Live Card Finish Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-[13px] font-medium ft-secondary hover:text-[var(--ink)] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>
            {pick(locale, {
              en: 'All Studios',
              es: 'Todos los Estudios',
              zh: '返回工作室名录',
            })}
          </span>
        </button>

        {/* Tactile Card Paper Finish Switcher (5 Luxury Themes) */}
        <div className="inline-flex flex-wrap items-center gap-1 px-2.5 py-1 rounded-full ft-card">
          <Palette className="w-3.5 h-3.5 ft-muted" />
          <span className="text-[11px] ft-muted hidden sm:inline mr-0.5">
            {pick(locale, { en: 'Finish', es: 'Acabado', zh: '名片配色' })}
          </span>
          {THEME_ORDER.map((tid) => {
            const spec = CALLING_CARD_THEMES[tid];
            const active = (editing ? formTheme : activeTheme) === tid;
            return (
              <button
                key={tid}
                type="button"
                onClick={() => {
                  setActiveTheme(tid);
                  if (editing) setFormTheme(tid);
                  if (livePreviewDraft) {
                    handleUpdateLivePreviewDraft({ ...livePreviewDraft, cardTheme: tid });
                  }
                }}
                className={`px-2.5 py-0.5 rounded-full text-[11px] inline-flex items-center gap-1 cursor-pointer ${
                  active ? 'ft-pill-active' : 'ft-secondary hover:text-[var(--ink)]'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full ring-1 ring-black/15 shrink-0"
                  style={{ backgroundColor: spec.bg }}
                />
                <span>
                  {pick(locale, {
                    en: spec.shortEn,
                    es: spec.shortEs,
                    zh: spec.shortZh,
                  })}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Redirect / Rename Continuity Notices */}
      {redirectedFrom && (
        <div className="px-5 py-3.5 rounded-2xl ft-card flex items-center gap-2.5 text-xs ft-secondary">
          <ShieldCheck className="w-4 h-4 text-[var(--signal-sage)] shrink-0" />
          <span>
            {pick(locale, {
              en: `Forward-compatible redirect from former link @${redirectedFrom} → @${profile.handle} (all old links & embeds remain valid).`,
              es: `Redirección compatible activa desde @${redirectedFrom} → @${profile.handle}.`,
              zh: `向前兼容跳转生效：已从历史旧链接 @${redirectedFrom} 自动无缝跳转至最新名片 @${profile.handle}。`,
            })}
          </span>
        </div>
      )}

      {/* Forward-Compatible Preview -> Official Claimed Live Studio Banner */}
      {claimedLiveStudio && isPreviewMode && (
        <div className="px-5 py-3.5 rounded-2xl ft-card border border-[var(--signal-sage)]/35 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-[var(--signal-sage)] shrink-0" />
            <span>
              {pick(locale, {
                en: `This handle is officially claimed and live as ${claimedLiveStudio.displayName} (@${claimedLiveStudio.handle}).`,
                es: `Este estudio ya está activo oficialmente como ${claimedLiveStudio.displayName} (@${claimedLiveStudio.handle}).`,
                zh: `该名片已正式认领上线：${claimedLiveStudio.displayName} (@${claimedLiveStudio.handle})。`,
              })}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setLivePreviewDraft(null);
              setIsUnclaimedHandle(false);
              setProfile(claimedLiveStudio.profile);
              setActiveTheme(claimedLiveStudio.profile.cardTheme || 'ivory');
              setLooks(claimedLiveStudio.looks);
              setAliases(claimedLiveStudio.aliases);
              setRedirectedFrom(claimedLiveStudio.redirectedFrom);
              setClaimedLiveStudio(null);
              try {
                window.history.replaceState(
                  {},
                  '',
                  `/@${encodeURIComponent(claimedLiveStudio.handle)}`,
                );
              } catch {
                // ignore
              }
            }}
            className="px-3.5 py-1.5 rounded-full ft-btn-primary text-[11px] font-medium cursor-pointer"
          >
            {pick(locale, {
              en: `View Official Live Card (@${claimedLiveStudio.handle}) →`,
              es: `Ver Tarjeta Oficial (@${claimedLiveStudio.handle}) →`,
              zh: `切换到正式上线名片 (@${claimedLiveStudio.handle}) →`,
            })}
          </button>
        </div>
      )}

      {renameSuccessMsg && (
        <div className="px-5 py-3.5 rounded-2xl ft-wash flex items-center gap-2.5 text-xs text-[var(--signal-sage)]">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{renameSuccessMsg}</span>
        </div>
      )}

      {isUnclaimedHandle && (
        <div className="px-5 py-4 rounded-2xl ft-card flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-[var(--signal-vermilion)] shrink-0" />
            <span>
              {pick(locale, {
                en: `Studio link @${cleanHandle} isn’t claimed yet — sign in to claim fashiontalk.app/@${cleanHandle} free!`,
                es: `El enlace @${cleanHandle} aún está libre — inicia sesión para reclamarlo gratis.`,
                zh: `专属名片链接 @${cleanHandle} 尚未被领取——登录后即可免费认领 fashiontalk.app/@${cleanHandle}！`,
              })}
            </span>
          </div>
          {onOpenAuthModal && !authSession && (
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="px-4 py-1.5 rounded-full ft-btn-primary text-xs font-medium cursor-pointer"
            >
              {pick(locale, { en: 'Claim This Link', es: 'Reclamar Enlace', zh: '免费认领此链接' })}
            </button>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* FLAGSHIP LUXURY STUDIO CALLING CARD                               */}
      {/* ================================================================= */}
      <section
        className="rounded-[28px] overflow-hidden shadow-[0_28px_72px_-30px_rgba(17,17,17,0.18)] transition-colors duration-300"
        style={{
          backgroundColor: theme.bg,
          color: theme.ink,
          border: `1px solid ${theme.border}`,
        }}
      >
        <div className="p-5 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 lg:gap-12 items-center">
          {/* MOBILE COMPACT CALLING CARD HEADER (< 640px): Side-by-Side Portrait + Title so Bio & Actions fit above the fold! */}
          <div className="sm:hidden flex items-start gap-3.5">
            <div className="relative w-24 aspect-[3/4] rounded-xl overflow-hidden shrink-0 shadow-md">
              {portraitUrl ? (
                <GarmentImage
                  src={portraitUrl}
                  alt={profile.displayName}
                  label={profile.displayName}
                  primaryHex={profile.avatarHex}
                  eager={true}
                />
              ) : (
                <div
                  className="w-full h-full flex items-center justify-center text-white text-3xl font-semibold"
                  style={{ backgroundColor: profile.avatarHex || '#1F3A3D' }}
                >
                  {profile.displayName.slice(0, 1).toUpperCase()}
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {profile.plan === 'pro' && (
                  <span
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold"
                    style={{
                      backgroundColor: isDarkCard ? 'rgba(99,181,142,0.18)' : 'rgba(46,90,68,0.11)',
                      color: isDarkCard ? '#7BD3A4' : '#2E5A44',
                    }}
                  >
                    <ShieldCheck className="w-3 h-3" />
                    <span>Studio Pro</span>
                  </span>
                )}
                {profile.isFoundingPatron && (
                  <span
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium"
                    style={{
                      backgroundColor: isDarkCard ? 'rgba(218,185,120,0.16)' : 'rgba(154,107,63,0.11)',
                      color: isDarkCard ? '#E8C889' : '#7C5329',
                    }}
                  >
                    <Heart className="w-2.5 h-2.5 fill-current" />
                    <span>Patron</span>
                  </span>
                )}
              </div>

              <h1 className="font-couture text-[28px] font-medium tracking-[-0.02em] leading-[1.05]">
                {profile.displayName}
              </h1>

              <p className="text-xs truncate" style={{ color: theme.muted }}>
                <span style={{ color: theme.ink }} className="font-medium">
                  @{profile.handle}
                </span>{' '}
                · {profile.location}
              </p>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void copyWithFeedback('vanity', directCardUrl)}
                  className="px-2.5 py-1 rounded-full text-[10.5px] font-mono-tech inline-flex items-center gap-1.5 cursor-pointer max-w-full"
                  style={{ backgroundColor: theme.surface, color: theme.ink }}
                >
                  <Globe className="w-3 h-3 shrink-0" style={{ color: theme.accent }} />
                  <span className="truncate">{vanityHost}</span>
                  <span className="opacity-70 shrink-0">
                    {copiedId === 'vanity'
                      ? '✓'
                      : pick(locale, { en: 'Copy', es: 'Copiar', zh: '复制' })}
                  </span>
                </button>
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuickHandleInput(profile.handle);
                      setEditError(null);
                      setQuickRenameOpen((v) => !v);
                    }}
                    className="px-2.5 py-1 rounded-full text-[10.5px] font-medium inline-flex items-center gap-1 cursor-pointer"
                    style={{ backgroundColor: theme.surface, color: theme.accent }}
                  >
                    <Edit3 className="w-2.5 h-2.5" />
                    <span>{pick(locale, { en: 'Rename', es: 'Cambiar', zh: '改链接' })}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* DESKTOP / TABLET LEFT: 3:4 Editorial Portrait Avatar */}
          <div className="hidden sm:block lg:col-span-4 space-y-3.5">
            <div className="relative aspect-[3/4] max-w-[320px] lg:max-w-none mx-auto rounded-2xl overflow-hidden shadow-[0_18px_48px_-20px_rgba(17,17,17,0.28)]">
              {portraitUrl ? (
                <GarmentImage
                  src={portraitUrl}
                  alt={profile.displayName}
                  label={profile.displayName}
                  primaryHex={profile.avatarHex}
                  eager={true}
                />
              ) : (
                <div
                  className="w-full h-full flex items-center justify-center text-white text-6xl font-semibold"
                  style={{ backgroundColor: profile.avatarHex || '#1F3A3D' }}
                >
                  {profile.displayName.slice(0, 1).toUpperCase()}
                </div>
              )}

              {/* Subtle Top Handle Pill */}
              <button
                type="button"
                onClick={() => void copyWithFeedback('vanity', directCardUrl)}
                className="absolute bottom-3 left-3 right-3 px-3 py-2 rounded-xl bg-[#111111]/76 hover:bg-[#111111]/90 backdrop-blur-md text-white text-[11px] font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer"
              >
                <span className="truncate inline-flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-[#F3B0A4] shrink-0" />
                  <span className="truncate">{vanityHost}</span>
                </span>
                <span className="text-[10px] text-white/75 shrink-0">
                  {copiedId === 'vanity'
                    ? pick(locale, { en: 'Copied', es: 'Copiado', zh: '已复制' })
                    : pick(locale, { en: 'Copy', es: 'Copiar', zh: '复制' })}
                </span>
              </button>
            </div>
          </div>

          {/* RIGHT: Studio Identity, Signature Palette, Actions & Growth Toolkit */}
          <div className="lg:col-span-8 space-y-4 sm:space-y-6">
            {/* Status Row (Desktop/Tablet) */}
            <div className="hidden sm:flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium"
                style={{ backgroundColor: theme.surface, color: theme.ink }}
              >
                <span>fashiontalk.app/@{profile.handle}</span>
              </span>

              {activeMotifSpec && (
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium"
                  style={{ backgroundColor: theme.surface, color: theme.accent }}
                >
                  <span>{activeMotifSpec.symbol}</span>
                  <span>
                    {pick(locale, {
                      en: activeMotifSpec.labelEn,
                      es: activeMotifSpec.labelEs,
                      zh: activeMotifSpec.labelZh,
                    })}
                  </span>
                </span>
              )}

              {isOwner && (
                <button
                  type="button"
                  onClick={() => {
                    setQuickHandleInput(profile.handle);
                    setEditError(null);
                    setQuickRenameOpen((v) => !v);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-medium cursor-pointer transition-opacity hover:opacity-85"
                  style={{
                    backgroundColor: quickRenameOpen ? theme.accent : theme.surface,
                    color: quickRenameOpen ? '#FFFFFF' : theme.accent,
                  }}
                >
                  <Edit3 className="w-3 h-3" />
                  <span>
                    {pick(locale, {
                      en: quickRenameOpen ? 'Close Link Check' : 'Change / Check Link',
                      es: quickRenameOpen ? 'Cerrar' : 'Cambiar Enlace',
                      zh: quickRenameOpen ? '收起链接修改' : '修改 / 查重链接',
                    })}
                  </span>
                </button>
              )}

              {profile.plan === 'pro' && (
                <span
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold"
                  style={{
                    backgroundColor: isDarkCard ? 'rgba(99,181,142,0.18)' : 'rgba(46,90,68,0.11)',
                    color: isDarkCard ? '#7BD3A4' : '#2E5A44',
                  }}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>
                    {pick(locale, {
                      en: 'Verified Studio Pro',
                      es: 'Estudio Pro Verificado',
                      zh: '认证 Studio Pro',
                    })}
                  </span>
                </span>
              )}

              {profile.isFoundingPatron && (
                <span
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-medium"
                  style={{
                    backgroundColor: isDarkCard ? 'rgba(218,185,120,0.16)' : 'rgba(154,107,63,0.11)',
                    color: isDarkCard ? '#E8C889' : '#7C5329',
                  }}
                >
                  <Heart className="w-3 h-3 fill-current" />
                  <span>
                    {pick(locale, {
                      en: 'Founding Patron',
                      es: 'Mecenas Fundador',
                      zh: '创世赞助人',
                    })}
                  </span>
                </span>
              )}

              {profile.availableForWork && (
                <span
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium"
                  style={{
                    backgroundColor: isDarkCard ? 'rgba(224,109,88,0.16)' : 'rgba(181,67,50,0.09)',
                    color: theme.accent,
                  }}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: theme.accent }}
                  />
                  <span>
                    {pick(locale, {
                      en: 'Open for Custom Orders',
                      es: 'Encargos Abiertos',
                      zh: '开放定制与联名合作',
                    })}
                  </span>
                </span>
              )}

              {!isPreviewMode && !isUnclaimedHandle && (
                <span
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px]"
                  style={{ backgroundColor: theme.surface, color: theme.muted }}
                >
                  <span>
                    {looks.length}{' '}
                    {pick(locale, {
                      en: looks.length === 1 ? 'piece' : 'pieces',
                      es: looks.length === 1 ? 'pieza' : 'piezas',
                      zh: '件作品',
                    })}
                    {totalLikes > 0
                      ? ` · ${totalLikes} ${pick(locale, {
                          en: totalLikes === 1 ? 'save' : 'saves',
                          es: totalLikes === 1 ? 'guardado' : 'guardados',
                          zh: '收藏',
                        })}`
                      : ''}
                  </span>
                </span>
              )}
            </div>

            {/* Studio Name & Craft Metadata (Hidden on <640px since rendered beside portrait above) */}
            <div className="hidden sm:block space-y-2">
              <h1 className="font-couture text-4xl sm:text-6xl font-medium tracking-[-0.025em] leading-[1.03]">
                {profile.displayName}
              </h1>
              <div
                className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]"
                style={{ color: theme.muted }}
              >
                <span style={{ color: theme.ink }} className="font-medium">
                  @{profile.handle}
                </span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" />
                  {profile.location}
                </span>
                <span>·</span>
                <span>{profile.specialty}</span>
              </div>
            </div>

            {/* 1-Click Focused Link Rename, Deduplication & Forward-Compatible Redirect Bar */}
            {quickRenameOpen && isOwner && (
              <form
                onSubmit={handleQuickRenameSubmit}
                className="p-4 rounded-2xl bg-[#FAF9F6] text-[#111111] ring-1 ring-[#111111]/10 space-y-3 animate-page-enter"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#111111]">
                    {pick(locale, {
                      en: 'Rename Studio Link',
                      es: 'Cambiar Enlace',
                      zh: '修改名片链接',
                    })}
                  </span>
                  <span className="text-[11px] text-[#2E6A4F] font-medium">
                    {pick(locale, {
                      en: '90d protection · Old links redirect automatically',
                      es: 'Protección 90d · Redirección automática',
                      zh: '90 天防抢注 · 旧链永久自动跳转',
                    })}
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <div className="flex-1 flex items-center rounded-full bg-white ring-1 ring-[#111111]/12 px-3.5 py-2">
                    <span className="font-mono-tech text-xs text-[#6B6860] mr-0.5">
                      fashiontalk.app/@
                    </span>
                    <input
                      type="text"
                      value={quickHandleInput}
                      onChange={(e) => setQuickHandleInput(e.target.value)}
                      placeholder="your_new_handle"
                      className="flex-1 bg-transparent font-mono-tech text-xs font-medium text-[#111111] focus:outline-none min-w-0"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={
                      saving ||
                      quickHandleChecking ||
                      !quickHandleInput.trim() ||
                      quickHandleResult?.status === 'current' ||
                      Boolean(quickHandleResult && !quickHandleResult.available)
                    }
                    className="px-4 py-2 rounded-full bg-[#111111] hover:bg-[#B54332] disabled:opacity-35 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors shrink-0"
                  >
                    {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                    <span>
                      {pick(locale, {
                        en: 'Update Link',
                        es: 'Actualizar Enlace',
                        zh: '确认更换链接',
                      })}
                    </span>
                  </button>
                </div>

                <HandleAvailabilityBar
                  handle={quickHandleInput}
                  sessionToken={sessionToken}
                  locale={locale}
                  onSelectSuggestion={(sug) => setQuickHandleInput(sug)}
                  onResultChange={(res, checking) => {
                    setQuickHandleResult(res);
                    setQuickHandleChecking(checking);
                  }}
                />

                {editError && <p className="text-xs text-[#B54332]">{editError}</p>}

                {aliases.length > 0 && (
                  <div className="pt-2 border-t border-[#111111]/8 flex flex-wrap items-center gap-2 text-[11px] text-[#5C5954]">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#2E6A4F] shrink-0" />
                    <span>
                      {pick(locale, {
                        en: 'Forward-compatible previous links (click to copy & test redirect):',
                        es: 'Enlaces anteriores compatibles (clic para copiar):',
                        zh: '向前兼容的历史旧链接（点击可复制测试自动跳转）：',
                      })}
                    </span>
                    {aliases.map((a) => (
                      <button
                        key={a.handle}
                        type="button"
                        onClick={() => void copyWithFeedback(`alias-${a.handle}`, `${origin}/@${a.handle}`)}
                        className="px-2.5 py-0.5 rounded-full bg-[#EFECE5] hover:bg-[#E4DFD4] text-[#111111] font-mono-tech text-[10.5px] cursor-pointer"
                      >
                        @{a.handle} → @{profile.handle}{' '}
                        {copiedId === `alias-${a.handle}` ? '✓' : ''}
                      </button>
                    ))}
                  </div>
                )}
              </form>
            )}

            {/* Magazine-Grade Readable Studio Bio */}
            <ReadableStudioBio
              profile={profile}
              locale={locale}
              variant="card"
              isDarkSurface={isDarkCard}
              accentColor={theme.accent}
            />

            {/* Studio Service & Craft Highlight Badges (Zero-Typing Decoration!) */}
            {profile.offerings && profile.offerings.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {profile.offerings.map((tag) => (
                  <span
                    key={tag}
                    className="px-2.5 py-1 rounded-full text-[11px] font-medium inline-flex items-center gap-1"
                    style={{ backgroundColor: theme.surface, color: theme.accent }}
                  >
                    <span>✦</span>
                    <span>{resolveOfferingLabel(tag, locale)}</span>
                  </span>
                ))}
              </div>
            )}

            {/* Woven Signature Palette DNA Strip */}
            {signaturePalette.length > 0 && (
              <div className="flex flex-wrap items-center gap-3">
                <span
                  className="text-[11px] font-medium uppercase tracking-[0.12em]"
                  style={{ color: theme.muted }}
                >
                  {pick(locale, {
                    en: 'Signature Palette',
                    es: 'Paleta Firma',
                    zh: '工作室标志色卡',
                  })}
                </span>
                <div className="flex items-center gap-2">
                  {signaturePalette.map((sw) => (
                    <span
                      key={sw.hex}
                      title={`${sw.name} (${sw.hex})`}
                      className={`w-5 h-5 rounded-full shadow-2xs ${
                        isDarkCard ? 'ring-1 ring-white/30' : 'ring-1 ring-black/15'
                      }`}
                      style={{ backgroundColor: sw.hex }}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* 2-Tap Client Height & Usual-Size Fit Pre-Check (Pre-fills Studio WhatsApp Inquiry!) */}
            <div
              className="p-3 rounded-2xl space-y-2 text-[11.5px]"
              style={{ backgroundColor: theme.surface }}
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className="inline-flex items-center gap-1 font-medium mr-1"
                  style={{ color: theme.muted }}
                >
                  <Ruler className="w-3.5 h-3.5" style={{ color: theme.accent }} />
                  <span>
                    {pick(locale, {
                      en: '2-tap fit check:',
                      es: 'Tu estatura y talla:',
                      zh: '点选身高尺码测衣长：',
                    })}
                  </span>
                </span>
                {CARD_VISITOR_HEIGHT_CHIPS.map((h) => {
                  const active = visitorHeightCm === h;
                  return (
                    <button
                      key={h}
                      type="button"
                      onClick={() => {
                        const nextH = visitorHeightCm === h ? null : h;
                        setVisitorHeightCm(nextH);
                        if (nextH !== null && fitProfile && onUpdateFitProfile) {
                          onUpdateFitProfile({
                            ...fitProfile,
                            heightCm: nextH,
                            build: nextH <= 160 ? 'petite' : nextH >= 178 ? 'tall' : fitProfile.build,
                          });
                        }
                      }}
                      className="px-2 py-0.5 rounded-full font-mono-tech text-[10.5px] cursor-pointer transition-opacity"
                      style={{
                        backgroundColor: active
                          ? isDarkCard
                            ? '#FAF9F6'
                            : '#111111'
                          : isDarkCard
                            ? 'rgba(255,255,255,0.08)'
                            : theme.bg,
                        color: active
                          ? isDarkCard
                            ? '#111111'
                            : '#FFFFFF'
                          : theme.ink,
                      }}
                    >
                      {h}cm
                    </button>
                  );
                })}
                <span className="opacity-30 mx-0.5">|</span>
                {CARD_VISITOR_SIZE_CHIPS.map((sz) => {
                  const active = visitorUsualSize === sz;
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => {
                        const nextSz = visitorUsualSize === sz ? null : sz;
                        setVisitorUsualSize(nextSz);
                        if (fitProfile && onUpdateFitProfile) {
                          onUpdateFitProfile({
                            ...fitProfile,
                            usualSize: nextSz ?? undefined,
                          });
                        }
                      }}
                      className="px-2 py-0.5 rounded-full font-mono-tech text-[10.5px] cursor-pointer transition-opacity"
                      style={{
                        backgroundColor: active
                          ? theme.accent
                          : isDarkCard
                            ? 'rgba(255,255,255,0.08)'
                            : theme.bg,
                        color: active ? '#FFFFFF' : theme.ink,
                      }}
                    >
                      {sz}
                    </button>
                  );
                })}
              </div>

              {visitorFitHint && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 animate-page-enter">
                  <span className="font-medium leading-snug" style={{ color: theme.ink }}>
                    ✦ {visitorFitHint.adviceText}
                  </span>
                  {!whatsappDirectChatUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        void copyWithFeedback(
                          'fit-note',
                          `${profile.displayName} (@${profile.handle}) — ${visitorFitHint.compactWhatsappTag}`,
                        )
                      }
                      className="px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold cursor-pointer"
                      style={{ backgroundColor: theme.accent, color: '#FFFFFF' }}
                    >
                      {copiedId === 'fit-note'
                        ? pick(locale, { en: 'Fit Note Copied ✓', es: 'Copiado ✓', zh: '尺码备注已复制 ✓' })
                        : pick(locale, { en: 'Copy Fit Note', es: 'Copiar Nota', zh: '复制尺码备注' })}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Social, WhatsApp Direct Inquiry & Store Links */}
            {(whatsappDirectChatUrl || socialItems.length > 0) && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[12.5px]">
                {whatsappDirectChatUrl && (
                  <a
                    href={whatsappDirectChatUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-opacity hover:opacity-90"
                    style={{
                      backgroundColor: isDarkCard ? 'rgba(37,211,102,0.18)' : 'rgba(30,126,72,0.12)',
                      color: isDarkCard ? '#6CE39D' : '#19673B',
                    }}
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>
                      {visitorFitHint
                        ? pick(locale, {
                            en: `WhatsApp Inquiry (${[visitorHeightCm ? `${visitorHeightCm}cm` : '', visitorUsualSize || ''].filter(Boolean).join(' · ')})`,
                            es: `Consultar WhatsApp (${[visitorHeightCm ? `${visitorHeightCm}cm` : '', visitorUsualSize || ''].filter(Boolean).join(' · ')})`,
                            zh: `带尺码咨询 WhatsApp (${[visitorHeightCm ? `${visitorHeightCm}cm` : '', visitorUsualSize || ''].filter(Boolean).join('·')})`,
                          })
                        : pick(locale, {
                            en: `WhatsApp ${whatsappDisplay || ''}`.trim(),
                            es: `WhatsApp ${whatsappDisplay || ''}`.trim(),
                            zh: `WhatsApp 咨询 ${whatsappDisplay || ''}`.trim(),
                          })}
                    </span>
                    <ArrowUpRight className="w-3 h-3 opacity-75" />
                  </a>
                )}
                {socialItems.map((item) => (
                  <a
                    key={item.label}
                    href={item.href}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium hover:opacity-75 transition-opacity"
                    style={{ color: theme.ink }}
                  >
                    <span>{item.label}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 opacity-60" />
                  </a>
                ))}
              </div>
            )}

            {/* Focused Primary Action Bar: WhatsApp · Copy Link · IG/WeChat Bio · Save PNG · Decorate / Edit */}
            <div className="space-y-2.5 pt-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href={whatsappShareCardUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-opacity hover:opacity-90 cursor-pointer"
                  style={{
                    backgroundColor: '#1E7E48',
                    color: '#FFFFFF',
                  }}
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>
                    {pick(locale, {
                      en: 'Send to WhatsApp',
                      es: 'Enviar a WhatsApp',
                      zh: '一键发 WhatsApp',
                    })}
                  </span>
                </a>

                <button
                  type="button"
                  onClick={() => void copyWithFeedback('link', directCardUrl)}
                  className="px-5 py-2.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  style={{
                    backgroundColor: isDarkCard ? '#FAF9F6' : '#111111',
                    color: isDarkCard ? '#111111' : '#FFFFFF',
                  }}
                >
                  {copiedId === 'link' ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {copiedId === 'link'
                      ? pick(locale, { en: 'Card Link Copied!', es: '¡Enlace Copiado!', zh: '名片链接已复制！' })
                      : pick(locale, { en: 'Copy Card Link', es: 'Copiar Enlace', zh: '复制名片链接' })}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowQrPass(true)}
                  className="px-3.5 py-2.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-85 transition-opacity cursor-pointer"
                  style={{ backgroundColor: theme.surface, color: theme.ink }}
                >
                  <QrCode className="w-3.5 h-3.5" style={{ color: theme.accent }} />
                  <span>
                    {pick(locale, {
                      en: 'QR Pass',
                      es: 'Pase QR',
                      zh: '扫码名片',
                    })}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const baseBio = buildStudioBioCopy(profile, origin, locale).replace(
                      `${origin.replace(/\/+$/, '')}/@${profile.handle}`,
                      directCardUrl,
                    );
                    void copyWithFeedback('ig-bio', baseBio);
                  }}
                  className="px-3.5 py-2.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-85 transition-opacity cursor-pointer"
                  style={{ backgroundColor: theme.surface, color: theme.ink }}
                >
                  {copiedId === 'ig-bio' ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {copiedId === 'ig-bio'
                      ? pick(locale, { en: 'Bio Copied!', es: '¡Bio Copiada!', zh: '主页简介已复制！' })
                      : pick(locale, { en: 'Copy IG / WeChat Bio', es: 'Copiar Bio Redes', zh: '复制 IG / 微信简介' })}
                  </span>
                </button>

                {/* Dual-Format PNG Export Pill */}
                <div
                  className="inline-flex items-center rounded-full p-0.5"
                  style={{ backgroundColor: theme.surface }}
                >
                  <button
                    type="button"
                    onClick={() => void handleDownloadCallingCard()}
                    disabled={downloadingCard}
                    className="px-3.5 py-2 rounded-full text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-80 transition-opacity cursor-pointer"
                    style={{ color: theme.ink }}
                  >
                    {downloadingCard ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Download className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {pick(locale, {
                        en: 'Save Card PNG',
                        es: 'Guardar PNG',
                        zh: '存名片图',
                      })}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCardFormat((f) => (f === 'business' ? 'portrait' : 'business'))
                    }
                    className="px-2.5 py-1.5 mr-0.5 rounded-full text-[10.5px] font-medium transition-colors cursor-pointer whitespace-nowrap"
                    style={{
                      backgroundColor: isDarkCard ? 'rgba(255,255,255,0.12)' : theme.bg,
                      color: isDarkCard ? '#F3F0EA' : theme.muted,
                    }}
                    title="Switch between Horizontal Business Card (16:9) and Portrait Story Card (4:5)"
                  >
                    {cardFormat === 'business'
                      ? pick(locale, { en: '16:9', es: '16:9', zh: '横版' })
                      : pick(locale, { en: '4:5', es: '4:5', zh: '竖版' })}
                  </button>
                </div>

                {isPreviewMode && livePreviewDraft && (
                  <button
                    type="button"
                    onClick={() => setPreviewDecoratorOpen((v) => !v)}
                    className="px-4 py-2.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    style={{
                      backgroundColor: previewDecoratorOpen ? theme.accent : theme.surface,
                      color: previewDecoratorOpen ? '#FFFFFF' : theme.ink,
                    }}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {pick(locale, {
                        en: previewDecoratorOpen ? 'Done Decorating ✓' : 'Decorate Card',
                        es: previewDecoratorOpen ? 'Listo ✓' : 'Decorar Tarjeta',
                        zh: previewDecoratorOpen ? '完成装扮 ✓' : '装扮名片',
                      })}
                    </span>
                  </button>
                )}

                {isOwner && (
                  <button
                    type="button"
                    onClick={startEditing}
                    className="px-4 py-2.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    style={{
                      backgroundColor: isDarkCard ? 'rgba(255,255,255,0.12)' : '#EDEAE2',
                      color: theme.ink,
                    }}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>
                      {pick(locale, {
                        en: 'Edit Card & Link',
                        es: 'Editar Tarjeta',
                        zh: '编辑名片与链接',
                      })}
                    </span>
                  </button>
                )}

                {profile.availableForWork && !isOwner && !isPreviewMode && looks[0] && onRequestCustomOrder && (
                  <button
                    type="button"
                    onClick={() => onRequestCustomOrder(looks[0])}
                    className="px-4 py-2.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition-opacity hover:opacity-90 cursor-pointer"
                    style={{ backgroundColor: theme.accent, color: '#FFFFFF' }}
                  >
                    <Scissors className="w-3.5 h-3.5" />
                    <span>
                      {pick(locale, {
                        en: 'Request Custom Order',
                        es: 'Pedir a Medida',
                        zh: '预约定制',
                      })}
                    </span>
                  </button>
                )}
              </div>

              {/* Quiet Secondary Utility Strip (Never Clutters Primary Card Actions!) */}
              <div
                className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-[11.5px]"
                style={{ color: theme.muted }}
              >
                <button
                  type="button"
                  onClick={handleDownloadVCard}
                  className="inline-flex items-center gap-1 hover:opacity-80 cursor-pointer"
                >
                  <UserPlus className="w-3 h-3" />
                  <span>
                    {pick(locale, {
                      en: 'Save Contact (.vcf)',
                      es: 'Guardar Contacto (.vcf)',
                      zh: '存入手机通讯录 (.vcf)',
                    })}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setBuyerFitLinkOpen((v) => !v)}
                  className="inline-flex items-center gap-1 hover:opacity-80 cursor-pointer font-medium"
                  style={{ color: buyerFitLinkOpen ? theme.accent : theme.ink }}
                >
                  <Ruler className="w-3 h-3" style={{ color: theme.accent }} />
                  <span>
                    {pick(locale, {
                      en: buyerFitLinkOpen
                        ? 'Hide Buyer Size-Check Link ▴'
                        : 'Send Buyer Size-Check Link ▾',
                      es: buyerFitLinkOpen
                        ? 'Ocultar Enlace Talla ▴'
                        : 'Enviar Enlace Talla DM ▾',
                      zh: buyerFitLinkOpen
                        ? '收起买家测码直购链 ▴'
                        : '发给买家的防退货测码链 ▾',
                    })}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setAiPromoKitOpen((v) => !v)}
                  className="inline-flex items-center gap-1 hover:opacity-80 cursor-pointer font-medium"
                  style={{ color: aiPromoKitOpen ? theme.accent : theme.ink }}
                >
                  <Wand2 className="w-3 h-3" style={{ color: theme.accent }} />
                  <span>
                    {pick(locale, {
                      en: aiPromoKitOpen
                        ? 'Hide AI Promo Copywriter ▴'
                        : 'Let My AI Promote This Card ▾',
                      es: aiPromoKitOpen
                        ? 'Ocultar Kit Promo IA ▴'
                        : 'Promocionar con Mi IA ▾',
                      zh: aiPromoKitOpen
                        ? '收起 AI 宣发助手 ▴'
                        : '让我的 AI 读名片写宣发 ▾',
                    })}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setMarketingPreviewOpen((v) => !v)}
                  className="inline-flex items-center gap-1 hover:opacity-80 cursor-pointer"
                  style={{ color: marketingPreviewOpen ? theme.accent : theme.muted }}
                >
                  <Store className="w-3 h-3" />
                  <span>
                    {pick(locale, {
                      en: marketingPreviewOpen
                        ? 'Hide Website Widget & AI Tools ▴'
                        : 'Website Fit Widget & AI Tools ▾',
                      es: marketingPreviewOpen
                        ? 'Ocultar Herramientas Web ▴'
                        : 'Widget Web y Herramientas IA ▾',
                      zh: marketingPreviewOpen
                        ? '收起独立站测码组件与进阶工具 ▴'
                        : '展开独立站测码组件与 AI 工具 ▾',
                    })}
                  </span>
                </button>

                {onOpenSupportModal && (
                  <button
                    type="button"
                    onClick={() => onOpenSupportModal(isOwner ? 'studio_pro' : 'patron')}
                    className="inline-flex items-center gap-1 hover:opacity-80 cursor-pointer"
                    style={{ color: theme.accent }}
                  >
                    {isOwner ? <Award className="w-3 h-3" /> : <Heart className="w-3 h-3" />}
                    <span>
                      {isOwner
                        ? profile.plan === 'pro'
                          ? pick(locale, { en: 'Studio Pro ✓', es: 'Studio Pro ✓', zh: 'Studio Pro ✓' })
                          : pick(locale, { en: 'Studio Pro ($5/mo)', es: 'Studio Pro ($5/mes)', zh: '升级 Studio Pro' })
                        : pick(locale, { en: 'Support Public Good', es: 'Apoyar Proyecto', zh: '公益支持 / Pro' })}
                    </span>
                  </button>
                )}
              </div>

              {/* 2-Tap Studio-Branded Buyer Size-Check & Direct WhatsApp Order Link Generator */}
              {buyerFitLinkOpen && (
                <div
                  className="p-3.5 rounded-2xl space-y-2.5 text-xs animate-page-enter"
                  style={{ backgroundColor: theme.surface }}
                >
                  <p className="leading-relaxed" style={{ color: theme.muted }}>
                    {pick(locale, {
                      en: 'Tap garment type & length to send buyers a 3-second height-fit check link in WhatsApp or IG DM — buyers tap once to message you their exact height & size:',
                      es: 'Elige prenda y largo en cm para enviar a tus clientes un test de altura en 3s que enlaza directo a tu WhatsApp:',
                      zh: '无需网店：2 步点选品类与衣长，把专属测码链接发到微信、WhatsApp 或 IG 私信——客人测完可一键带身高尺码跳回你的 WhatsApp 下单：',
                    })}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'coat' as const, en: 'Coat', es: 'Abrigo', zh: '大衣' },
                        { id: 'dress' as const, en: 'Dress', es: 'Vestido', zh: '连衣裙' },
                        { id: 'trench' as const, en: 'Trench', es: 'Gabardina', zh: '风衣' },
                        { id: 'blazer' as const, en: 'Blazer', es: 'Blazer', zh: '西装' },
                        { id: 'top' as const, en: 'Top', es: 'Top', zh: '上衣' },
                      ] as const
                    ).map((c) => {
                      const active = buyerFitCat === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setBuyerFitCat(c.id);
                            setBuyerFitCm(BUYER_FIT_QUICK_LENGTHS_CM[c.id][2]);
                          }}
                          className="px-2.5 py-0.5 rounded-full text-[11px] font-medium cursor-pointer"
                          style={{
                            backgroundColor: active
                              ? isDarkCard
                                ? '#FAF9F6'
                                : '#111111'
                              : isDarkCard
                                ? 'rgba(255,255,255,0.08)'
                                : theme.bg,
                            color: active
                              ? isDarkCard
                                ? '#111111'
                                : '#FFFFFF'
                              : theme.ink,
                          }}
                        >
                          {pick(locale, { en: c.en, es: c.es, zh: c.zh })}
                        </button>
                      );
                    })}
                    <span className="opacity-30 mx-0.5">|</span>
                    {BUYER_FIT_QUICK_LENGTHS_CM[buyerFitCat].map((cm) => {
                      const active = buyerFitCm === cm;
                      return (
                        <button
                          key={cm}
                          type="button"
                          onClick={() => setBuyerFitCm(cm)}
                          className="px-2 py-0.5 rounded-full font-mono-tech text-[11px] cursor-pointer"
                          style={{
                            backgroundColor: active
                              ? theme.accent
                              : isDarkCard
                                ? 'rgba(255,255,255,0.08)'
                                : theme.bg,
                            color: active ? '#FFFFFF' : theme.ink,
                          }}
                        >
                          {cm}cm
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => setBuyerFitMultiSize((v) => !v)}
                      className="px-2.5 py-0.5 rounded-full text-[11px] font-medium cursor-pointer"
                      style={{
                        backgroundColor: buyerFitMultiSize
                          ? theme.accent
                          : isDarkCard
                            ? 'rgba(255,255,255,0.08)'
                            : theme.bg,
                        color: buyerFitMultiSize ? '#FFFFFF' : theme.ink,
                      }}
                    >
                      {pick(locale, {
                        en: buyerFitMultiSize ? 'XS–XL Table ✓' : 'Single cm',
                        es: buyerFitMultiSize ? 'Tabla XS–XL ✓' : '1 Largo',
                        zh: buyerFitMultiSize ? '含 XS–XL 全码 ✓' : '仅单衣长',
                      })}
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        void copyWithFeedback('buyer-fit-dm', studioBuyerFitKit.dmMessage)
                      }
                      className="px-4 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      style={{
                        backgroundColor: isDarkCard ? '#FAF9F6' : '#111111',
                        color: isDarkCard ? '#111111' : '#FFFFFF',
                      }}
                    >
                      {copiedId === 'buyer-fit-dm' ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {copiedId === 'buyer-fit-dm'
                          ? pick(locale, {
                              en: 'Buyer Fit Link Copied!',
                              es: '¡Enlace Copiado!',
                              zh: '买家测码话术已复制！',
                            })
                          : pick(locale, {
                              en: 'Copy Buyer Fit Message',
                              es: 'Copiar Mensaje de Talla',
                              zh: '复制买家测码话术',
                            })}
                      </span>
                    </button>

                    <a
                      href={studioBuyerFitKit.whatsappBroadcastUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3.5 py-2 rounded-full bg-[#1E7E48] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>
                        {pick(locale, {
                          en: 'Send Fit Link on WhatsApp ↗',
                          es: 'Enviar por WhatsApp ↗',
                          zh: '发测码链到 WhatsApp ↗',
                        })}
                      </span>
                    </a>
                  </div>
                </div>
              )}

              {/* 1-Tap External AI Promotion Kit (Any AI Agent Reads This Card Link & Writes Multi-Platform Campaigns!) */}
              {aiPromoKitOpen && (
                <div
                  className="p-3.5 rounded-2xl space-y-2.5 text-xs animate-page-enter"
                  style={{ backgroundColor: theme.surface }}
                >
                  <p className="leading-relaxed" style={{ color: theme.muted }}>
                    {pick(locale, {
                      en: 'This card link includes an AI-readable press dossier. Copy the prompt below or open your own AI in 1 tap to write WhatsApp, Instagram, TikTok, and Xiaohongshu campaigns pointing back to your card:',
                      es: 'Este enlace incluye un dossier legible por IA. Copia el prompt o abre tu propia IA en 1 toque para redactar campañas para WhatsApp, Instagram y TikTok:',
                      zh: '你的名片链接已内置外部 AI 可直读的宣发档案。一键复制指令或唤起你常用的 AI（豆包 / Kimi / ChatGPT / Claude），自动生成带名片回流链接的微信、WhatsApp、小红书与 IG 文案：',
                    })}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void copyWithFeedback('ai-promo-brief', aiPromoBrief)}
                      className="px-4 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      style={{
                        backgroundColor: isDarkCard ? '#FAF9F6' : '#111111',
                        color: isDarkCard ? '#111111' : '#FFFFFF',
                      }}
                    >
                      {copiedId === 'ai-promo-brief' ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {copiedId === 'ai-promo-brief'
                          ? pick(locale, {
                              en: 'Promo Brief Copied!',
                              es: '¡Prompt Copiado!',
                              zh: 'AI 宣发指令已复制！',
                            })
                          : pick(locale, {
                              en: 'Copy AI Promo Brief',
                              es: 'Copiar Prompt Promo IA',
                              zh: '复制给我的 AI 写宣发',
                            })}
                      </span>
                    </button>

                    <a
                      href={aiPromoLaunchers.chatgpt}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 rounded-full text-[11px] font-medium inline-flex items-center gap-1 hover:opacity-85"
                      style={{
                        backgroundColor: isDarkCard ? 'rgba(255,255,255,0.1)' : theme.bg,
                        color: theme.ink,
                      }}
                    >
                      <span>ChatGPT</span>
                      <ArrowUpRight className="w-3 h-3 opacity-70" />
                    </a>

                    <a
                      href={aiPromoLaunchers.claude}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 rounded-full text-[11px] font-medium inline-flex items-center gap-1 hover:opacity-85"
                      style={{
                        backgroundColor: isDarkCard ? 'rgba(255,255,255,0.1)' : theme.bg,
                        color: theme.ink,
                      }}
                    >
                      <span>Claude</span>
                      <ArrowUpRight className="w-3 h-3 opacity-70" />
                    </a>

                    <a
                      href={aiPromoLaunchers.perplexity}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 rounded-full text-[11px] font-medium inline-flex items-center gap-1 hover:opacity-85"
                      style={{
                        backgroundColor: isDarkCard ? 'rgba(255,255,255,0.1)' : theme.bg,
                        color: theme.ink,
                      }}
                    >
                      <span>Perplexity</span>
                      <ArrowUpRight className="w-3 h-3 opacity-70" />
                    </a>

                    <a
                      href={aiMarkdownDossierUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 rounded-full font-mono-tech text-[10.5px] inline-flex items-center gap-1 hover:opacity-85"
                      style={{ color: theme.accent }}
                    >
                      <span>AI Dossier (.md)</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {showQrPass && (
          <Suspense fallback={null}>
            <StudioQrPassModal
              open={showQrPass}
              studioName={profile.displayName}
              handle={profile.handle}
              specialty={profile.specialty}
              location={profile.location}
              cardUrl={directCardUrl}
              theme={editing ? formTheme : activeTheme}
              locale={locale}
              onDownloadCardPng={() => void handleDownloadCallingCard()}
              onClose={() => setShowQrPass(false)}
            />
          </Suspense>
        )}

        {/* =============================================================== */}
        {/* ZERO-SIGNUP INLINE 10S CARD DECORATOR (Preview Mode)            */}
        {/* =============================================================== */}
        {previewDecoratorOpen && isPreviewMode && livePreviewDraft && (
          <div className="p-5 sm:p-8 bg-[#FAF9F6] text-[#111111] border-t border-[#111111]/[0.08] space-y-4 animate-page-enter">
            <input
              ref={previewCoverInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                try {
                  const { optimizeAvatarPhotoFile } = await import('../engine/imageOptimizer');
                  const opt = await optimizeAvatarPhotoFile(file);
                  handleUpdateLivePreviewDraft({
                    ...livePreviewDraft,
                    customCoverDataUrl: opt.dataUrl,
                    avatarHex: opt.extractedPalette[0]?.hex || livePreviewDraft.avatarHex,
                  });
                } catch {
                  // ignore
                }
              }}
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#111111]">
                {pick(locale, {
                  en: 'Tap Chips to Decorate Your Studio Card (Share Link Updates Live)',
                  es: 'Toca Etiquetas para Decorar Tu Tarjeta (Enlace en Vivo)',
                  zh: '点选标签实时装扮名片（上方展示与分享链接同步更新）',
                })}
              </span>
              <button
                type="button"
                onClick={() => previewCoverInputRef.current?.click()}
                className="px-3 py-1 rounded-full bg-[#111111] text-white text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Camera className="w-3 h-3" />
                <span>
                  {livePreviewDraft.customCoverDataUrl
                    ? pick(locale, { en: 'Change My Photo ✓', es: 'Cambiar Mi Foto ✓', zh: '更换我的照片 ✓' })
                    : pick(locale, { en: '+ Upload My Photo', es: '+ Subir Mi Foto', zh: '+ 上传我的作品/头像' })}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                value={livePreviewDraft.displayName}
                onChange={(e) => {
                  const val = e.target.value;
                  const composed = composeZeroTypingStudioCopy(
                    livePreviewDraft.craftId || 'silk-bridal',
                    val,
                    livePreviewDraft.location,
                    locale,
                  );
                  handleUpdateLivePreviewDraft({
                    ...livePreviewDraft,
                    displayName: val || 'Your Studio',
                    handle: derivePreviewHandle(val, 'my_atelier'),
                    bio: composed.bio,
                  });
                }}
                placeholder={pick(locale, { en: 'Studio Name', es: 'Nombre del Estudio', zh: '工作室 / 品牌名' })}
                className="rounded-xl bg-white ring-1 ring-black/10 px-3 py-2 text-xs font-medium focus:outline-none"
              />
              <input
                type="tel"
                value={livePreviewDraft.whatsapp || ''}
                onChange={(e) =>
                  handleUpdateLivePreviewDraft({
                    ...livePreviewDraft,
                    whatsapp: e.target.value,
                  })
                }
                placeholder="WhatsApp (+33 6 12 34 56 78)"
                className="rounded-xl bg-white ring-1 ring-black/10 px-3 py-2 text-xs focus:outline-none"
              />
              <input
                type="text"
                value={livePreviewDraft.instagram || ''}
                onChange={(e) =>
                  handleUpdateLivePreviewDraft({
                    ...livePreviewDraft,
                    instagram: e.target.value.replace(/^@+/, '').trim() || undefined,
                  })
                }
                placeholder="Instagram (@your.studio)"
                className="rounded-xl bg-white ring-1 ring-black/10 px-3 py-2 text-xs focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {WHATSAPP_COUNTRY_PREFIXES.map((p) => (
                <button
                  key={p.code}
                  type="button"
                  onClick={() => {
                    handleUpdateLivePreviewDraft({
                      ...livePreviewDraft,
                      whatsapp: replaceWhatsAppCountryPrefix(livePreviewDraft.whatsapp, p.code),
                    });
                  }}
                  className="px-2 py-0.5 rounded-full bg-[#EFECE5] hover:bg-[#1E7E48]/15 text-[10.5px] font-mono-tech cursor-pointer"
                >
                  {p.code}
                </button>
              ))}
            </div>

            {/* Style Chips */}
            <div className="flex flex-wrap items-center gap-1.5">
              {STUDIO_CRAFT_CHIPS.map((chip) => {
                const active = livePreviewDraft.craftId === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => {
                      handleUpdateLivePreviewDraft(
                        applyStudioCraftSelection(livePreviewDraft, chip.id, locale),
                      );
                    }}
                    className={`px-3 py-1 rounded-full text-[11px] cursor-pointer ${
                      active ? 'bg-[#111111] text-white font-medium' : 'bg-[#EFECE5] text-[#3A3630]'
                    }`}
                  >
                    {pick(locale, { en: chip.labelEn, es: chip.labelEs, zh: chip.labelZh })}
                  </button>
                );
              })}
            </div>

            {/* City Chips + Crest Motifs + Highlight Badges */}
            <div className="flex flex-wrap items-center gap-1.5">
              {STUDIO_CITY_CHIPS.map((city) => (
                <button
                  key={city}
                  type="button"
                  onClick={() => {
                    const composed = composeZeroTypingStudioCopy(
                      livePreviewDraft.craftId || 'silk-bridal',
                      livePreviewDraft.displayName,
                      city,
                      locale,
                    );
                    handleUpdateLivePreviewDraft({
                      ...livePreviewDraft,
                      location: city,
                      bio: composed.bio,
                    });
                  }}
                  className={`px-2.5 py-0.5 rounded-full text-[11px] cursor-pointer ${
                    livePreviewDraft.location === city
                      ? 'bg-[#111111] text-white font-medium'
                      : 'bg-white ring-1 ring-black/10 text-[#3A3630]'
                  }`}
                >
                  {city}
                </button>
              ))}
              {MOTIF_ORDER.map((mid) => {
                const mSpec = CALLING_CARD_MOTIFS[mid];
                return (
                  <button
                    key={mid}
                    type="button"
                    onClick={() =>
                      handleUpdateLivePreviewDraft({ ...livePreviewDraft, cardMotif: mid })
                    }
                    className={`px-2.5 py-0.5 rounded-full text-[11px] cursor-pointer ${
                      livePreviewDraft.cardMotif === mid
                        ? 'bg-[#B54332] text-white font-medium'
                        : 'bg-[#EFECE5] text-[#3A3630]'
                    }`}
                  >
                    {mSpec.symbol} {pick(locale, { en: mSpec.labelEn, es: mSpec.labelEs, zh: mSpec.labelZh })}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {STUDIO_HIGHLIGHT_BADGES.map((b) => {
                const selected = (livePreviewDraft.offerings ?? []).includes(b.id);
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      const cur = livePreviewDraft.offerings ?? [];
                      const next = cur.includes(b.id)
                        ? cur.filter((x) => x !== b.id)
                        : cur.length >= 4
                          ? [...cur.slice(1), b.id]
                          : [...cur, b.id];
                      handleUpdateLivePreviewDraft({
                        ...livePreviewDraft,
                        offerings: sanitizeCardOfferings(next) ?? [],
                      });
                    }}
                    className={`px-2.5 py-0.5 rounded-full text-[10.5px] cursor-pointer ${
                      selected
                        ? 'bg-[#1E7E48]/15 text-[#19673B] font-semibold ring-1 ring-[#1E7E48]/30'
                        : 'bg-white ring-1 ring-black/10 text-[#6B6860]'
                    }`}
                  >
                    {selected ? '✓ ' : '+ '}
                    {pick(locale, { en: b.labelEn, es: b.labelEs, zh: b.labelZh })}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  if (livePreviewDraft.rackItems && livePreviewDraft.rackItems.length > 0) {
                    handleUpdateLivePreviewDraft({
                      ...livePreviewDraft,
                      rackItems: undefined,
                    });
                    return;
                  }
                  const preset =
                    STUDIO_CRAFT_RACK_PRESETS[livePreviewDraft.craftId || 'silk-bridal'] ??
                    STUDIO_CRAFT_RACK_PRESETS['silk-bridal'];
                  handleUpdateLivePreviewDraft({
                    ...livePreviewDraft,
                    rackItems: sanitizeStudioRackItems(preset),
                  });
                }}
                className={`px-3 py-0.5 rounded-full text-[10.5px] font-medium cursor-pointer ${
                  livePreviewDraft.rackItems && livePreviewDraft.rackItems.length > 0
                    ? 'bg-[#111111] text-white'
                    : 'bg-white ring-1 ring-black/15 text-[#111111]'
                }`}
              >
                {livePreviewDraft.rackItems && livePreviewDraft.rackItems.length > 0
                  ? pick(locale, {
                      en: `✓ ${livePreviewDraft.rackItems.length}-Piece Line-Sheet On`,
                      es: `✓ Catálogo (${livePreviewDraft.rackItems.length}) Activo`,
                      zh: `✓ 已开启 ${livePreviewDraft.rackItems.length} 款报价尺码架`,
                    })
                  : pick(locale, {
                      en: '+ Add 3-Piece Price & Fit Rack',
                      es: '+ Añadir Catálogo 3 Piezas',
                      zh: '+ 附上 3 款报价尺码架',
                    })}
              </button>
            </div>
          </div>
        )}

        {/* =============================================================== */}
        {/* OWNER INLINE CALLING CARD & CUSTOM LINK EDITOR                  */}
        {/* =============================================================== */}
        {editing && isOwner && (
          <form
            onSubmit={handleSaveProfile}
            className="p-6 sm:p-10 bg-[#FAF9F6] text-[#111111] border-t border-[#111111]/[0.08] space-y-6 animate-page-enter"
          >
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => void handleAvatarUpload(e)}
            />

            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xl font-semibold tracking-[-0.02em] text-[#111111]">
                  {pick(locale, {
                    en: 'Customize Your Calling Card & Studio Link',
                    es: 'Personaliza tu Tarjeta y Enlace',
                    zh: '自定义工作室数字名片与专属链接',
                  })}
                </h3>
                <p className="text-xs text-[#6B6860] mt-0.5">
                  {pick(locale, {
                    en: 'Changes preview live above. Your old handle stays protected for 90 days.',
                    es: 'Los cambios se ven en vivo arriba. Tu enlace anterior se protege 90 días.',
                    zh: '纸质风格与头像上方实时预览；修改链接后旧链接自动防抢注跳转 90 天。',
                  })}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="text-xs font-medium text-[#6B6860] hover:text-[#111111] cursor-pointer"
              >
                {pick(locale, { en: 'Cancel', es: 'Cancelar', zh: '取消' })}
              </button>
            </div>

            {/* Portrait Photo & Card Finish Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-2xl bg-white ring-1 ring-[#111111]/[0.06]">
              <div className="flex items-center gap-4">
                <div className="w-16 h-20 rounded-xl overflow-hidden bg-[#F3F1ED] shrink-0 flex items-center justify-center">
                  {formAvatarUrl ? (
                    <img
                      src={formAvatarUrl}
                      alt="Studio portrait"
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <ImageIcon className="w-5 h-5 text-[#8A867E]" />
                  )}
                </div>
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-[#111111]">
                    {pick(locale, { en: 'Card Portrait Photo', es: 'Foto de Portada', zh: '名片封面人像 / 代表作' })}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => avatarInputRef.current?.click()}
                      disabled={uploadingAvatar}
                      className="px-3 py-1.5 rounded-full bg-[#111111] hover:bg-[#B54332] text-white text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      {uploadingAvatar ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Camera className="w-3 h-3" />
                      )}
                      <span>
                        {pick(locale, { en: 'Upload Portrait', es: 'Subir Foto', zh: '上传封面图' })}
                      </span>
                    </button>
                    {formAvatarUrl && (
                      <button
                        type="button"
                        onClick={() => setFormAvatarUrl('')}
                        className="px-3 py-1.5 rounded-full bg-[#F3F1ED] text-[11px] text-[#5C5954] hover:text-[#111111] cursor-pointer"
                      >
                        {pick(locale, { en: 'Clear', es: 'Quitar', zh: '移除' })}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-[#111111]">
                  {pick(locale, { en: 'Default Calling Card Finish', es: 'Acabado de Tarjeta', zh: '默认名片材质风格' })}
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {THEME_ORDER.map((tid) => {
                    const spec = CALLING_CARD_THEMES[tid];
                    const selected = formTheme === tid;
                    return (
                      <button
                        key={tid}
                        type="button"
                        onClick={() => {
                          setFormTheme(tid);
                          setActiveTheme(tid);
                        }}
                        className={`p-2 rounded-xl text-left text-[11px] transition-all cursor-pointer ${
                          selected
                            ? 'ring-2 ring-[#111111] font-medium'
                            : 'ring-1 ring-[#111111]/10 hover:ring-[#111111]/30'
                        }`}
                        style={{ backgroundColor: spec.bg, color: spec.ink }}
                      >
                        {pick(locale, { en: spec.labelEn, es: spec.labelEs, zh: spec.labelZh })}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Editable Subdomain Handle with Live Deduplication */}
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium uppercase tracking-wider text-[#6B6860] mb-1.5">
                  {pick(locale, {
                    en: 'Studio Link / Handle (Live Availability Check)',
                    es: 'Enlace de Estudio / Handle (Verificación en Vivo)',
                    zh: '工作室专属链接 / Handle（实时查重）',
                  })}
                </label>
                <div className="flex items-center rounded-2xl bg-white ring-1 ring-[#111111]/[0.09] px-4">
                  <span className="text-xs text-[#8A867E] mr-1">fashiontalk.app/@</span>
                  <input
                    type="text"
                    value={formHandle}
                    onChange={(e) => setFormHandle(e.target.value)}
                    placeholder="your_studio_name"
                    className="flex-1 py-3 text-sm font-medium text-[#111111] focus:outline-none min-w-0"
                  />
                </div>

                <div className="mt-2 space-y-2">
                  <HandleAvailabilityBar
                    handle={formHandle}
                    sessionToken={sessionToken}
                    locale={locale}
                    onSelectSuggestion={(sug) => setFormHandle(sug)}
                    onResultChange={(res, checking) => {
                      setHandleCheck(res);
                      setCheckingHandle(checking);
                    }}
                  />
                  <p className="text-[11px] text-[#8A867E]">
                    {pick(locale, {
                      en: 'Forward-compatible: old links, QR codes & deployed store embeds automatically redirect to your new handle · 90-day anti-squat lock.',
                      es: 'Compatible hacia adelante: tus enlaces antiguos y widgets redirigen automáticamente · Protección de 90 días.',
                      zh: '向前兼容保障：改名后所有历史分享旧链、二维码与已部署的店铺测码脚本均自动无缝跳转至新域名，并享 90 天防抢注锁定。',
                    })}
                  </p>
                </div>

                {aliases.length > 0 && (
                  <div className="mt-2.5 px-4 py-2.5 rounded-xl bg-white text-[11px] text-[#5C5954] flex flex-wrap items-center gap-2">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#2E5A44] shrink-0" />
                    <span>
                      {pick(locale, {
                        en: 'Protected previous links:',
                        es: 'Enlaces anteriores protegidos:',
                        zh: '受保护的旧链接（90 天防抢注）：',
                      })}
                    </span>
                    {aliases.map((a) => (
                      <span
                        key={a.handle}
                        className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#F3F1ED] text-[#111111]"
                      >
                        @{a.handle} → {new Date(a.expiresAt).toLocaleDateString()}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-[#6B6860] mb-1.5">
                  {pick(locale, { en: 'Studio / Display Name', es: 'Nombre de Estudio', zh: '设计师 / 工作室名称' })}
                </label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-2xl bg-white ring-1 ring-[#111111]/[0.08] text-sm text-[#111111] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-[#6B6860] mb-1.5">
                  {pick(locale, { en: 'City / Location', es: 'Ciudad', zh: '所在城市' })}
                </label>
                <input
                  type="text"
                  value={formLocation}
                  onChange={(e) => setFormLocation(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-2xl bg-white ring-1 ring-[#111111]/[0.08] text-sm text-[#111111] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-[#6B6860] mb-1.5">
                  {pick(locale, { en: 'Craft Specialty', es: 'Especialidad', zh: '擅长风格方向' })}
                </label>
                <input
                  type="text"
                  value={formSpecialty}
                  onChange={(e) => setFormSpecialty(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-2xl bg-white ring-1 ring-[#111111]/[0.08] text-sm text-[#111111] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-[#6B6860] mb-1.5">
                  {pick(locale, { en: 'Website / Online Store', es: 'Web / Tienda Online', zh: '官网 / 独立站链接' })}
                </label>
                <input
                  type="text"
                  value={formWebsite}
                  onChange={(e) => setFormWebsite(e.target.value)}
                  placeholder="https://yourstudio.com"
                  className="w-full px-4 py-2.5 rounded-2xl bg-white ring-1 ring-[#111111]/[0.08] text-sm text-[#111111] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div>
                <label className="block text-[10.5px] font-medium uppercase text-[#19673B] mb-1">
                  WhatsApp
                </label>
                <input
                  type="tel"
                  value={formWhatsapp}
                  onChange={(e) => setFormWhatsapp(e.target.value)}
                  placeholder="+33 6 12 34 56 78"
                  className="w-full px-3.5 py-2 rounded-xl bg-white ring-1 ring-[#19673B]/20 text-xs text-[#111111] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10.5px] font-medium uppercase text-[#6B6860] mb-1">
                  Instagram
                </label>
                <input
                  type="text"
                  value={formInstagram}
                  onChange={(e) => setFormInstagram(e.target.value)}
                  placeholder="@handle"
                  className="w-full px-3.5 py-2 rounded-xl bg-white ring-1 ring-[#111111]/[0.07] text-xs text-[#111111] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10.5px] font-medium uppercase text-[#6B6860] mb-1">
                  TikTok
                </label>
                <input
                  type="text"
                  value={formTiktok}
                  onChange={(e) => setFormTiktok(e.target.value)}
                  placeholder="@handle"
                  className="w-full px-3.5 py-2 rounded-xl bg-white ring-1 ring-[#111111]/[0.07] text-xs text-[#111111] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10.5px] font-medium uppercase text-[#6B6860] mb-1">
                  X (Twitter)
                </label>
                <input
                  type="text"
                  value={formX}
                  onChange={(e) => setFormX(e.target.value)}
                  placeholder="@handle"
                  className="w-full px-3.5 py-2 rounded-xl bg-white ring-1 ring-[#111111]/[0.07] text-xs text-[#111111] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10.5px] font-medium uppercase text-[#6B6860] mb-1">
                  Facebook
                </label>
                <input
                  type="text"
                  value={formFacebook}
                  onChange={(e) => setFormFacebook(e.target.value)}
                  placeholder="@handle"
                  className="w-full px-3.5 py-2 rounded-xl bg-white ring-1 ring-[#111111]/[0.07] text-xs text-[#111111] focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="block text-[11px] font-medium uppercase tracking-wider text-[#6B6860]">
                  {pick(locale, {
                    en: `Studio Bio (${formBio.length}/600 · Paragraph breaks preserved)`,
                    es: `Biografía del Estudio (${formBio.length}/600)`,
                    zh: `工作室可阅读简介（${formBio.length}/600 字 · 支持换行分段）`,
                  })}
                </label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {buildReadableBioTemplates(
                    {
                      displayName: formName || profile.displayName,
                      specialty: formSpecialty || profile.specialty,
                      location: formLocation || profile.location,
                    },
                    locale,
                  ).map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setFormBio(tpl.text)}
                      className="px-2.5 py-0.5 rounded-full bg-[#EFECE5] hover:bg-[#E4DFD4] text-[10.5px] font-medium text-[#3A3630] cursor-pointer"
                    >
                      + {tpl.label}
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                rows={4}
                maxLength={600}
                value={formBio}
                onChange={(e) => setFormBio(e.target.value)}
                placeholder={pick(locale, {
                  en: 'Write 1–2 short paragraphs about your studio craft, materials, and sizing philosophy…',
                  es: 'Escribe 1–2 párrafos sobre tu artesanía, materiales y filosofía de ajuste…',
                  zh: '建议分 1–2 段介绍工作室的主打面料、版型特色与身高定制服务，访客可展开全文并一键语音收听…',
                })}
                className="w-full px-4 py-3 rounded-2xl bg-white ring-1 ring-[#111111]/[0.08] text-sm leading-relaxed text-[#111111] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-medium uppercase tracking-wider text-[#6B6860]">
                  {pick(locale, { en: 'Signature Tone', es: 'Tono Firma', zh: '主色调' })}
                </span>
                {ACCENT_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setFormHex(hex)}
                    className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                      formHex === hex ? 'ring-2 ring-[#111111] ring-offset-2 scale-105' : ''
                    }`}
                    style={{ backgroundColor: hex }}
                    aria-label={`Select accent tone ${hex}`}
                  />
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium uppercase tracking-wider text-[#6B6860]">
                  {pick(locale, { en: 'Crest', es: 'Insignia', zh: '装饰徽章' })}
                </span>
                {MOTIF_ORDER.map((mid) => {
                  const mSpec = CALLING_CARD_MOTIFS[mid];
                  const active = formMotif === mid;
                  return (
                    <button
                      key={mid}
                      type="button"
                      onClick={() => setFormMotif(mid)}
                      className={`px-2.5 py-1 rounded-full text-[11px] cursor-pointer ${
                        active
                          ? 'bg-[#111111] text-white font-medium'
                          : 'bg-[#EFECE5] text-[#3A3630] hover:bg-[#E4DFD4]'
                      }`}
                    >
                      {mSpec.symbol}{' '}
                      {pick(locale, {
                        en: mSpec.labelEn,
                        es: mSpec.labelEs,
                        zh: mSpec.labelZh,
                      })}
                    </button>
                  );
                })}
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-[#4A4740] cursor-pointer">
                <input
                  type="checkbox"
                  checked={formAvailable}
                  onChange={(e) => setFormAvailable(e.target.checked)}
                  className="accent-[#B54332]"
                />
                <span>
                  {pick(locale, {
                    en: 'Show “Open for Custom Orders” badge',
                    es: 'Mostrar insignia “Encargos Abiertos”',
                    zh: '展示「开放定制与合作」徽章',
                  })}
                </span>
              </label>
            </div>

            {editError && <p className="text-xs text-[#B54332]">{editError}</p>}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving || checkingHandle || Boolean(handleCheck && !handleCheck.available)}
                className="px-6 py-2.5 rounded-full bg-[#111111] hover:bg-[#B54332] disabled:opacity-35 text-white text-xs font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                {saving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>
                  {pick(locale, {
                    en: 'Save Calling Card',
                    es: 'Guardar Tarjeta',
                    zh: '保存名片与链接',
                  })}
                </span>
              </button>
            </div>
          </form>
        )}
      </section>

      {/* ZERO-SIGNUP STUDIO MINI-CATALOG & 3-SECOND BUYER HEIGHT-FIT RACK */}
      {activeRackItems.length > 0 && (
        <section className="space-y-4 animate-page-enter">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="space-y-0.5">
              <span className="font-mono-tech text-[10.5px] uppercase tracking-[0.16em] text-[var(--signal-vermilion)]">
                {pick(locale, {
                  en: 'FEATURED LINE-SHEET · 150–190CM HEIGHT-CALIBRATED',
                  es: 'CATÁLOGO DESTACADO · CALIBRADO 150–190CM',
                  zh: '工作室主推现货 / 定制报价架 · 150–190CM 实时测身高落点',
                })}
              </span>
              <h2 className="text-xl sm:text-2xl font-semibold tracking-[-0.02em]">
                {pick(locale, {
                  en: `Current Pieces from ${profile.displayName}`,
                  es: `Piezas Actuales de ${profile.displayName}`,
                  zh: `${profile.displayName} 主推单品与身高选码`,
                })}
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs ft-muted">
                {visitorHeightCm
                  ? pick(locale, {
                      en: `Calibrated for your ${visitorHeightCm}cm selection`,
                      es: `Calibrado para tu altura (${visitorHeightCm}cm)`,
                      zh: `已按你点选的 ${visitorHeightCm}cm 身高实时换算落点`,
                    })
                  : pick(locale, {
                      en: 'Tap your height on the card above to preview every piece live',
                      es: 'Toca tu estatura arriba para ver cómo cae cada pieza',
                      zh: '点击上方名片中的身高标签，实时预览每件衣服的上身落点',
                    })}
              </span>
              <button
                type="button"
                onClick={() => void copyWithFeedback('drop-menu', dropMenuPostCopy)}
                className="px-3 py-1 rounded-full ft-pill text-[11px] font-semibold text-[var(--signal-vermilion)] inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedId === 'drop-menu' ? (
                  <Check className="w-3 h-3 text-[var(--signal-sage)]" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
                <span>
                  {copiedId === 'drop-menu'
                    ? pick(locale, { en: 'Drop Menu Copied ✓', es: 'Menú Copiado ✓', zh: '上新报价单已复制 ✓' })
                    : pick(locale, { en: 'Copy Drop Menu Post', es: 'Copiar Menú Drop', zh: '复制上新报价文案' })}
                </span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {activeRackItems.map((item, idx) => {
              const fitEval = evaluateRackItemOnVisitorHeight(item, visitorHeightCm, locale);
              const fitUrl = buildRackItemFitCheckUrl(
                item,
                {
                  handle: profile.handle,
                  displayName: profile.displayName,
                  whatsapp: editing ? formWhatsapp : profile.whatsapp,
                },
                origin,
              );
              const orderWaUrl = buildRackItemWhatsAppOrderUrl(
                item,
                {
                  displayName: profile.displayName,
                  whatsapp: editing ? formWhatsapp : profile.whatsapp,
                },
                directCardUrl,
                locale,
                {
                  buyerHeightCm: visitorHeightCm,
                  buyerUsualSize: visitorUsualSize,
                },
              );
              const statusTone =
                fitEval.status === 'buy'
                  ? 'text-[var(--signal-sage)] bg-[var(--signal-sage)]/10'
                  : fitEval.status === 'tailor'
                    ? 'text-[var(--signal-ochre)] bg-[var(--signal-ochre)]/12'
                    : 'text-[var(--signal-vermilion)] bg-[var(--signal-vermilion)]/10';

              return (
                <article
                  key={`${item.title}-${idx}`}
                  className="rounded-2xl ft-card p-4 sm:p-5 flex flex-col justify-between gap-3.5"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] ft-muted">
                          {item.category} · {item.lengthCm} cm
                        </span>
                        <h3 className="text-[15.5px] font-semibold leading-snug mt-0.5">
                          {item.title}
                        </h3>
                      </div>
                      {item.priceTag && (
                        <span className="px-2.5 py-0.5 rounded-full ft-wash font-mono-tech text-xs font-semibold shrink-0">
                          {item.priceTag}
                        </span>
                      )}
                    </div>

                    <p className={`px-2.5 py-1 rounded-xl text-[11.5px] font-medium ${statusTone}`}>
                      {fitEval.badgeText}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <a
                      href={fitUrl}
                      className="px-3.5 py-1.5 rounded-full ft-pill text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Ruler className="w-3 h-3 text-[var(--signal-vermilion)]" />
                      <span>
                        {pick(locale, {
                          en: 'Check XS–XL Fit →',
                          es: 'Probar XS–XL →',
                          zh: '测 XS–XL 尺码 →',
                        })}
                      </span>
                    </a>

                    {orderWaUrl && (
                      <a
                        href={orderWaUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3.5 py-1.5 rounded-full bg-[#1E7E48] text-white text-xs font-semibold inline-flex items-center gap-1 hover:opacity-90"
                      >
                        <MessageCircle className="w-3 h-3" />
                        <span>
                          {pick(locale, {
                            en: 'Order on WhatsApp ↗',
                            es: 'Pedir WhatsApp ↗',
                            zh: 'WhatsApp 询单 ↗',
                          })}
                        </span>
                      </a>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* 4-CHANNEL STUDIO MARKETING & 1-CLICK DEPLOY PREVIEW SHOWCASE */}
      {marketingPreviewOpen && (
        <Suspense fallback={null}>
          <StudioMarketingPreviewPanel
            profile={profile}
            looks={looks}
            locale={locale}
            isPreviewDraft={isPreviewMode}
            previewDraft={livePreviewDraft}
            initialChannel={marketingInitialChannel}
            roiSummary={effectiveRoi}
            onClaimHandle={onOpenAuthModal}
            onDownloadStoryCard={() => void handleDownloadCallingCard('portrait')}
            onInspectLook={onInspectLook}
            onOpenMcpHub={onOpenMcpHub}
            onOpenUploadModal={onOpenUploadModal}
            onOpenStudiosSampleRooms={onBack}
            onOpenSupportModal={onOpenSupportModal}
          />
        </Suspense>
      )}

      {/* INCOMING BESPOKE FIT TICKETS */}
      {inquiries.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-baseline justify-between">
            <h2 className="text-2xl font-semibold tracking-[-0.02em]">
              {pick(locale, {
                en: 'Incoming Custom Fit Requests',
                es: 'Solicitudes de Ajuste Recibidas',
                zh: '买家身形定制与改款需求单',
              })}
            </h2>
            <span className="text-xs font-medium text-[var(--signal-sage)]">
              {inquiries.length}{' '}
              {pick(locale, {
                en: inquiries.length === 1 ? 'request' : 'requests',
                es: inquiries.length === 1 ? 'solicitud' : 'solicitudes',
                zh: '条定制单',
              })}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {inquiries.slice(0, 6).map((inq) => (
              <div
                key={inq.id}
                className="p-5 rounded-2xl ft-card space-y-2.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{inq.designTitle}</span>
                  <span className="text-[11px] px-2.5 py-0.5 rounded-full ft-wash ft-secondary">
                    {inq.heightCm}cm · {formatBuildLabel(inq.build as BodyBuild, locale)} · Size {inq.recommendedSize}
                  </span>
                </div>
                <p className="ft-secondary leading-relaxed">“{inq.alterationSummary}”</p>
                <div className="flex items-center justify-between text-[11px] ft-muted pt-1">
                  <span>{inq.buyerName}</span>
                  <span>{new Date(inq.createdAt).toLocaleDateString()}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* CLEAN STUDIO LOOKBOOK PORTFOLIO WALL */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em]">
              {isPreviewMode || isUnclaimedHandle
                ? pick(locale, {
                    en: 'Sample Height-Fit Showcase (Preview)',
                    es: 'Ejemplo de Galería con Guía de Altura',
                    zh: '上身身高实测效果预览（示例版型）',
                  })
                : pick(locale, {
                    en: 'Studio Lookbook',
                    es: 'Colección del Estudio',
                    zh: '工作室作品画册',
                  })}
            </h2>
            {(isPreviewMode || isUnclaimedHandle) && (
              <p className="text-xs ft-secondary">
                {pick(locale, {
                  en: 'Once you claim your free @handle and upload your own photos, your pieces replace these height-fit examples.',
                  es: 'Al reclamar tu @handle gratis y subir tus fotos, tus prendas reemplazarán estos ejemplos.',
                  zh: '免费认领此名片并上传你自己的作品照片后，这里将替换为你的真实款式与 150–190cm 身高测码卡。',
                })}
              </p>
            )}
          </div>

          {onOpenUploadModal ? (
            <button
              type="button"
              onClick={onOpenUploadModal}
              className="px-4 py-2 rounded-full ft-pill text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
              <span>
                {pick(locale, {
                  en: '+ Upload Studio Photo',
                  es: '+ Subir Foto de Prenda',
                  zh: '+ 上传我的作品照片',
                })}
              </span>
            </button>
          ) : (
            !isPreviewMode &&
            !isUnclaimedHandle && (
              <span className="text-xs ft-muted">
                {looks.length}{' '}
                {pick(locale, {
                  en: looks.length === 1 ? 'piece' : 'pieces',
                  es: looks.length === 1 ? 'pieza' : 'piezas',
                  zh: '件作品',
                })}
              </span>
            )
          )}
        </div>

        {looks.length === 0 ? (
          <div className="rounded-3xl ft-card p-14 text-center space-y-2.5">
            <p className="text-lg font-medium">
              {pick(locale, {
                en: 'No published pieces on this calling card yet.',
                es: 'Aún no hay piezas publicadas en esta tarjeta.',
                zh: '这张名片上还没有公开发布的作品。',
              })}
            </p>
            <p className="text-xs ft-secondary max-w-md mx-auto">
              {pick(locale, {
                en: 'Start from a photo or voice brief on Explore and publish your design — it will appear directly on your studio card.',
                es: 'Empieza desde una foto o idea en Explorar y publica tu diseño: aparecerá aquí al instante.',
                zh: '在探索页上传照片或描述灵感并发布，作品会自动展示在这张数字名片画册中。',
              })}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-10">
            {looks.map((look) => {
              const vis = resolveArtDirectionVisual(look);
              const title = getLocalizedTitle(look, locale);
              const quote = getLocalizedVoiceQuote(look, locale);
              return (
                <article key={look.id} className="flex flex-col group space-y-3">
                  <button
                    type="button"
                    onClick={() => onInspectLook(look)}
                    className="relative aspect-[3/4] rounded-[8px] overflow-hidden ft-wash cursor-pointer text-left transition-transform duration-500 group-hover:-translate-y-1"
                  >
                    <GarmentImage
                      src={vis.thumbnailUrl}
                      fallbackSrc={vis.imageUrl}
                      alt={title}
                      label={title}
                      primaryHex={look.dna.palette[0]?.hex}
                      secondaryHex={look.dna.palette[1]?.hex}
                      cssFilter={vis.cssFilter}
                      className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-700"
                    />
                  </button>

                  <div className="space-y-1.5 px-0.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-[16px] font-medium leading-snug">
                        {title}
                      </h3>
                      <div className="flex items-center gap-1 pt-1 shrink-0">
                        {look.dna.palette.slice(0, 3).map((sw) => (
                          <span
                            key={sw.hex}
                            className="w-2.5 h-2.5 rounded-full ring-1 ring-current/20"
                            style={{ backgroundColor: sw.hex }}
                          />
                        ))}
                      </div>
                    </div>
                    <p className="text-xs ft-secondary line-clamp-2 leading-relaxed">
                      “{quote}”
                    </p>

                    <div className="pt-1.5 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-xs ft-muted">
                        <Heart className="w-3.5 h-3.5" />
                        <span>{look.likes}</span>
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onRemixLook(look)}
                          className="px-3 py-1 rounded-full ft-pill text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                        >
                          <GitFork className="w-3 h-3" />
                          <span>{pick(locale, { en: 'Iterate', es: 'Editar', zh: '改款' })}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenPoster(look)}
                          className="p-1.5 rounded-full ft-pill cursor-pointer"
                          title={pick(locale, {
                            en: 'Export Lookbook Poster',
                            es: 'Exportar Póster',
                            zh: '导出作品海报',
                          })}
                          aria-label={pick(locale, {
                            en: 'Export Lookbook Poster',
                            es: 'Exportar Póster',
                            zh: '导出作品海报',
                          })}
                        >
                          <ImageIcon className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
