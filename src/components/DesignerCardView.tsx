import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Camera,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  GitFork,
  Globe,
  Heart,
  Image as ImageIcon,
  Loader2,
  MapPin,
  Palette,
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
  getLocalizedDesignerBio,
  getLocalizedTitle,
  getLocalizedVoiceQuote,
} from '../data/lookLocalization';
import {
  buildStudioBioCopy,
  buildStudioShopifyScriptTag,
  buildStudioStoreEmbedCode,
  buildStudioVCard,
  CALLING_CARD_THEMES,
  extractStudioSignaturePalette,
} from '../engine/callingCardKit';
import {
  checkHandleAvailabilityInConvex,
  computeFallbackStudioRoiSummary,
  fetchDesignerByHandle,
  subscribeStudioInquiries,
  subscribeStudioRoiSummary,
  updateDesignerProfileInConvex,
} from '../engine/convexBridge';
import { formatBuildLabel } from '../engine/fitPhysics';
import { optimizeAvatarPhotoFile } from '../engine/imageOptimizer';
import { CallingCardFormat, renderDesignerCallingCard } from '../engine/posterRenderer';
import { sanitizeExternalHref } from '../engine/routeResolver';
import { resolveArtDirectionVisual } from '../engine/visualDirector';
import { GarmentImage } from './GarmentImage';
import {
  AuthSessionState,
  BodyBuild,
  CallingCardTheme,
  DesignerProfile,
  FashionDesign,
  HandleAliasSummary,
  HandleAvailabilityResult,
  Locale,
  StudioBespokeInquiry,
  StudioFitRoiSummary,
} from '../types/fashion';

interface DesignerCardViewProps {
  handle: string;
  locale: Locale;
  authSession: AuthSessionState | null;
  sessionToken: string | null;
  fallbackLooks: FashionDesign[];
  initialEdit?: boolean;
  initialStoreKitOpen?: boolean;
  onBack: () => void;
  onInspectLook: (look: FashionDesign) => void;
  onRemixLook: (look: FashionDesign) => void;
  onOpenPoster: (look: FashionDesign) => void;
  onOpenMcpHub: () => void;
  onOpenSupportModal?: () => void;
  onOpenAuthModal?: () => void;
  onRequestCustomOrder?: (look: FashionDesign) => void;
  onProfileUpdated: (updated: DesignerProfile) => void;
}

const ACCENT_SWATCHES = ['#1F3A3D', '#141312', '#8F2429', '#4B5257', '#233554', '#563D57', '#555E4A', '#9A6B3F'];
const THEME_ORDER: CallingCardTheme[] = ['ivory', 'linen', 'noir'];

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
  initialEdit = false,
  initialStoreKitOpen = false,
  onBack,
  onInspectLook,
  onRemixLook,
  onOpenPoster,
  onOpenMcpHub,
  onOpenSupportModal,
  onOpenAuthModal,
  onRequestCustomOrder,
  onProfileUpdated,
}) => {
  const [profile, setProfile] = useState<DesignerProfile | null>(null);
  const [isUnclaimedHandle, setIsUnclaimedHandle] = useState(false);
  const [looks, setLooks] = useState<FashionDesign[]>([]);
  const [aliases, setAliases] = useState<HandleAliasSummary[]>([]);
  const [redirectedFrom, setRedirectedFrom] = useState<string | undefined>(undefined);
  const [inquiries, setInquiries] = useState<StudioBespokeInquiry[]>([]);
  const [loading, setLoading] = useState(true);

  // Calling card UX controls
  const [activeTheme, setActiveTheme] = useState<CallingCardTheme>('ivory');
  const [cardFormat, setCardFormat] = useState<CallingCardFormat>('business');
  const [storeKitOpen, setStoreKitOpen] = useState(initialStoreKitOpen);
  const [embedTab, setEmbedTab] = useState<'script' | 'iframe'>('script');
  const [roiSummary, setRoiSummary] = useState<StudioFitRoiSummary | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [downloadingCard, setDownloadingCard] = useState(false);

  // Owner inline editor state
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [renameSuccessMsg, setRenameSuccessMsg] = useState<string | null>(null);

  const [formHandle, setFormHandle] = useState('');
  const [formName, setFormName] = useState('');
  const [formBio, setFormBio] = useState('');
  const [formLocation, setFormLocation] = useState('');
  const [formSpecialty, setFormSpecialty] = useState('');
  const [formWebsite, setFormWebsite] = useState('');
  const [formInstagram, setFormInstagram] = useState('');
  const [formTiktok, setFormTiktok] = useState('');
  const [formX, setFormX] = useState('');
  const [formFacebook, setFormFacebook] = useState('');
  const [formAvailable, setFormAvailable] = useState(true);
  const [formHex, setFormHex] = useState('#1F3A3D');
  const [formAvatarUrl, setFormAvatarUrl] = useState<string>('');
  const [formTheme, setFormTheme] = useState<CallingCardTheme>('ivory');

  const [checkingHandle, setCheckingHandle] = useState(false);
  const [handleCheck, setHandleCheck] = useState<HandleAvailabilityResult | null>(null);

  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const initialEditAppliedRef = useRef(false);

  const cleanHandle = handle.replace(/^@/, '').toLowerCase();
  const activeHandle = profile?.handle?.toLowerCase() || cleanHandle;
  const isOwner = Boolean(
    authSession &&
      (authSession.user.handle.toLowerCase() === activeHandle ||
        authSession.user.handle.toLowerCase() === cleanHandle),
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    setRedirectedFrom(undefined);
    initialEditAppliedRef.current = false;
    fetchDesignerByHandle(cleanHandle)
      .then((res) => {
        if (!active) return;
        if (res) {
          setIsUnclaimedHandle(false);
          setProfile(res.profile);
          setActiveTheme(res.profile.cardTheme || 'ivory');
          setLooks(res.looks);
          setAliases(res.aliases || []);
          setRedirectedFrom(res.redirectedFrom);
          if (res.redirectedFrom && res.profile.handle !== cleanHandle) {
            try {
              window.history.replaceState({}, '', `/@${encodeURIComponent(res.profile.handle)}`);
            } catch {
              // ignore
            }
          }
        } else {
          const matchedLooks = fallbackLooks.filter(
            (l) => l.authorHandle.replace(/^@/, '').toLowerCase() === cleanHandle,
          );
          const ownerFallback = isOwner && authSession ? authSession.user : null;
          setIsUnclaimedHandle(!ownerFallback && matchedLooks.length === 0);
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
          setAliases([]);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [cleanHandle, fallbackLooks, isOwner, authSession]);

  useEffect(() => {
    return subscribeStudioInquiries(activeHandle, (rows) => {
      setInquiries(rows);
    });
  }, [activeHandle]);

  useEffect(() => {
    setRoiSummary(null);
    return subscribeStudioRoiSummary(activeHandle, (summary) => {
      setRoiSummary(summary);
    });
  }, [activeHandle]);

  useEffect(() => {
    if (initialStoreKitOpen) {
      setStoreKitOpen(true);
    }
  }, [initialStoreKitOpen, cleanHandle]);

  useEffect(() => {
    if (initialEdit && isOwner && profile && !loading && !initialEditAppliedRef.current) {
      initialEditAppliedRef.current = true;
      startEditing();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialEdit, isOwner, profile, loading]);

  useEffect(() => {
    if (!editing) return;
    const raw = formHandle.trim();
    if (!raw) {
      setHandleCheck(null);
      setCheckingHandle(false);
      return;
    }
    let cancelled = false;
    setCheckingHandle(true);
    const timer = window.setTimeout(() => {
      checkHandleAvailabilityInConvex(raw, sessionToken)
        .then((res) => {
          if (!cancelled) setHandleCheck(res);
        })
        .catch(() => {
          if (!cancelled) setHandleCheck(null);
        })
        .finally(() => {
          if (!cancelled) setCheckingHandle(false);
        });
    }, 320);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [editing, formHandle, sessionToken]);

  const signaturePalette = useMemo(
    () => (profile ? extractStudioSignaturePalette(profile, looks) : []),
    [profile, looks],
  );

  const startEditing = () => {
    if (!profile) return;
    setFormHandle(profile.handle);
    setFormName(profile.displayName);
    setFormBio(profile.bio);
    setFormLocation(profile.location);
    setFormSpecialty(profile.specialty);
    setFormWebsite(profile.website || '');
    setFormInstagram(profile.instagram || '');
    setFormTiktok(profile.tiktok || '');
    setFormX(profile.xHandle || '');
    setFormFacebook(profile.facebook || '');
    setFormAvailable(profile.availableForWork);
    setFormHex(profile.avatarHex);
    setFormAvatarUrl(profile.avatarImageUrl || '');
    setFormTheme(profile.cardTheme || activeTheme);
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
        website: formWebsite,
        instagram: formInstagram,
        tiktok: formTiktok,
        xHandle: formX,
        facebook: formFacebook,
        availableForWork: formAvailable,
        avatarHex: formHex,
        avatarImageUrl: formAvatarUrl,
        cardTheme: formTheme,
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

  const copyWithFeedback = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1800);
    } catch {
      // ignore
    }
  };

  const handleDownloadCallingCard = async (formatOverride?: CallingCardFormat) => {
    if (!profile) return;
    const fmt = formatOverride ?? cardFormat;
    setDownloadingCard(true);
    try {
      const dataUrl = await renderDesignerCallingCard(profile, looks, locale, {
        format: fmt,
        theme: activeTheme,
      });
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `${profile.handle}-calling-card-${fmt}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } finally {
      setDownloadingCard(false);
    }
  };

  const handleDownloadVCard = () => {
    if (!profile) return;
    const origin =
      typeof window !== 'undefined' ? window.location.origin : ENV_CONFIG.siteUrl;
    const vcf = buildStudioVCard(profile, origin, locale);
    const blob = new Blob([vcf], { type: 'text/vcard;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${profile.handle}-studio.vcf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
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

  const theme = CALLING_CARD_THEMES[editing ? formTheme : activeTheme];
  const isDarkCard = (editing ? formTheme : activeTheme) === 'noir';
  const bioText = getLocalizedDesignerBio(profile, locale);
  const origin =
    typeof window !== 'undefined' ? window.location.origin : ENV_CONFIG.siteUrl;
  const directCardUrl = `${origin}/@${profile.handle}`;
  const vanityHost = `${profile.handle}.fashiontalk.app`;
  const totalLikes = looks.reduce((sum, l) => sum + l.likes, 0);
  const portraitUrl =
    (editing ? formAvatarUrl : profile.avatarImageUrl) ||
    (looks[0] ? resolveArtDirectionVisual(looks[0]).imageUrl : undefined);
  const bioCopyText = buildStudioBioCopy(profile, origin, locale);
  const storeIframeCode = buildStudioStoreEmbedCode(profile, looks[0], origin);
  const storeScriptCode = buildStudioShopifyScriptTag(profile, looks[0], origin);
  const storeEmbedCode = embedTab === 'script' ? storeScriptCode : storeIframeCode;
  const featuredSlug = looks[0]?.slug || looks[0]?.id || 'ft-001-rain-night-trench';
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
    <div className="max-w-[1260px] mx-auto px-4 sm:px-10 pt-6 pb-24 space-y-12 animate-page-enter">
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

        {/* Tactile Card Paper Finish Switcher */}
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full ft-card">
          <Palette className="w-3.5 h-3.5 ft-muted" />
          <span className="text-[11px] ft-muted hidden sm:inline">
            {pick(locale, { en: 'Card Finish', es: 'Acabado', zh: '名片纸质' })}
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
                }}
                className={`px-2.5 py-0.5 rounded-full text-[11px] cursor-pointer ${
                  active ? 'ft-pill-active' : 'ft-secondary hover:text-[var(--ink)]'
                }`}
              >
                {pick(locale, {
                  en: spec.labelEn.split(' ')[1] || spec.labelEn,
                  es: spec.labelEs.split(' ')[0],
                  zh: tid === 'ivory' ? '象牙白' : tid === 'linen' ? '暖亚麻' : '曜石黑',
                })}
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
              en: `Redirected from former studio link @${redirectedFrom} (90-day rename protection active).`,
              es: `Redirigido desde el enlace anterior @${redirectedFrom} (protección de 90 días activa).`,
              zh: `已从旧链接 @${redirectedFrom} 自动跳转至此最新名片（90 天防抢注保护生效中）。`,
            })}
          </span>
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
        <div className="p-6 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* LEFT: 3:4 Editorial Portrait Avatar + Quick Metrics Strip */}
          <div className="lg:col-span-4 space-y-3.5">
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
          <div className="lg:col-span-8 space-y-6">
            {/* Status Row */}
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium"
                style={{ backgroundColor: theme.surface, color: theme.ink }}
              >
                <span>fashiontalk.app/@{profile.handle}</span>
              </span>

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
                  })}{' '}
                  · {totalLikes}{' '}
                  {pick(locale, {
                    en: totalLikes === 1 ? 'save' : 'saves',
                    es: totalLikes === 1 ? 'guardado' : 'guardados',
                    zh: '收藏',
                  })}
                </span>
              </span>
            </div>

            {/* Studio Name & Craft Metadata */}
            <div className="space-y-2">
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

            {/* Editorial Bio */}
            <p
              className="text-[14.5px] sm:text-[15.5px] leading-relaxed max-w-2xl"
              style={{ color: isDarkCard ? '#D6D1C7' : '#4A4740' }}
            >
              {bioText}
            </p>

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

            {/* Social & Store Links */}
            {socialItems.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[12.5px]">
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

            {/* Primary Action Row: Share Link · Export PNG (Portrait/Business) · Save Contact .vcf · Store & Bio Kit */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => void copyWithFeedback('link', directCardUrl)}
                className="px-5 py-2.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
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
                    ? pick(locale, { en: 'Card Link Copied', es: 'Enlace Copiado', zh: '名片链接已复制' })
                    : pick(locale, { en: 'Copy Card Link', es: 'Copiar Enlace', zh: '复制名片链接' })}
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
                  className="px-4 py-2 rounded-full text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-80 transition-opacity cursor-pointer"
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
                      zh: '保存名片图',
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
                    ? pick(locale, { en: '16:9 Card', es: '16:9', zh: '横版名片' })
                    : pick(locale, { en: '4:5 Story', es: '4:5', zh: '竖版画报' })}
                </button>
              </div>

              <button
                type="button"
                onClick={handleDownloadVCard}
                className="px-4 py-2.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-85 transition-opacity cursor-pointer"
                style={{ backgroundColor: theme.surface, color: theme.ink }}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>
                  {pick(locale, {
                    en: 'Save Contact',
                    es: 'Guardar Contacto',
                    zh: '存入通讯录',
                  })}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setStoreKitOpen((v) => !v)}
                className="px-4 py-2.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                style={{
                  backgroundColor: storeKitOpen ? theme.accent : theme.surface,
                  color: storeKitOpen ? '#FFFFFF' : theme.ink,
                }}
              >
                <Store className="w-3.5 h-3.5" />
                <span>
                  {pick(locale, {
                    en: 'Store & Bio Kit',
                    es: 'Kit Tienda y Bio',
                    zh: '网店防退货与 Bio 工具',
                  })}
                </span>
              </button>

              {profile.availableForWork && !isOwner && looks[0] && onRequestCustomOrder && (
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
                      zh: '预约定制 / 联系工作室',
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
            </div>
          </div>
        </div>

        {/* =============================================================== */}
        {/* EXPANDABLE BIO & STORE RETURN-RATE KILLER KIT                   */}
        {/* =============================================================== */}
        {storeKitOpen && (
          <div
            className="px-6 sm:px-10 lg:px-12 py-7 grid grid-cols-1 lg:grid-cols-2 gap-6 animate-page-enter"
            style={{
              backgroundColor: theme.surface,
              borderTop: `1px solid ${theme.border}`,
            }}
          >
            {/* Left: Instagram / TikTok / X Bio Ready-to-Paste Copy */}
            <div
              className="p-5 rounded-2xl space-y-3"
              style={{ backgroundColor: theme.bg, border: `1px solid ${theme.border}` }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold">
                  {pick(locale, {
                    en: '1 · Ready-to-Paste Bio (IG / TikTok / X)',
                    es: '1 · Bio Lista para IG / TikTok / X',
                    zh: '1 · 社媒简介一键复制（TikTok / IG / X）',
                  })}
                </span>
                <button
                  type="button"
                  onClick={() => void copyWithFeedback('bio', bioCopyText)}
                  className="px-3 py-1 rounded-full bg-[#111111] hover:bg-[#B54332] text-white text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copiedId === 'bio' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>
                    {copiedId === 'bio'
                      ? pick(locale, { en: 'Copied', es: 'Copiado', zh: '已复制' })
                      : pick(locale, { en: 'Copy Bio', es: 'Copiar', zh: '复制简介' })}
                  </span>
                </button>
              </div>
              <pre
                className="text-xs leading-relaxed whitespace-pre-wrap font-sans p-3.5 rounded-xl"
                style={{ backgroundColor: theme.surface, color: theme.ink }}
              >
                {bioCopyText}
              </pre>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleDownloadCallingCard('portrait')}
                  className="text-[11.5px] font-medium hover:underline inline-flex items-center gap-1 cursor-pointer"
                  style={{ color: theme.accent }}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>
                    {pick(locale, {
                      en: 'Download 4:5 Story Card',
                      es: 'Descargar Story 4:5',
                      zh: '下载 4:5 竖版名片图',
                    })}
                  </span>
                </button>
                <span style={{ color: theme.muted }}>·</span>
                <button
                  type="button"
                  onClick={() => void handleDownloadCallingCard('business')}
                  className="text-[11.5px] font-medium hover:underline inline-flex items-center gap-1 cursor-pointer"
                  style={{ color: theme.accent }}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>
                    {pick(locale, {
                      en: 'Download 16:9 Business Card',
                      es: 'Descargar Tarjeta 16:9',
                      zh: '下载 16:9 商务名片',
                    })}
                  </span>
                </button>
              </div>
            </div>

            {/* Right: Free Shopify / Online Store Fit-Checker Embed (Return-Rate Killer) */}
            <div
              className="p-5 rounded-2xl space-y-3"
              style={{ backgroundColor: theme.bg, border: `1px solid ${theme.border}` }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold inline-flex items-center gap-1.5">
                  <Code2 className="w-3.5 h-3.5" style={{ color: theme.accent }} />
                  <span>
                    {pick(locale, {
                      en: '2 · Zero-Code Shopify SDK & Return-Saved ROI',
                      es: '2 · SDK Shopify y ROI Anti-Devoluciones',
                      zh: '2 · 一行代码 Shopify 防退货脚本与实时拦截看板',
                    })}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => void copyWithFeedback('embed', storeEmbedCode)}
                  className="px-3 py-1 rounded-full bg-[#111111] hover:bg-[#B54332] text-white text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copiedId === 'embed' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>
                    {copiedId === 'embed'
                      ? pick(locale, { en: 'Copied', es: 'Copiado', zh: '已复制' })
                      : pick(locale, { en: 'Copy Code', es: 'Copiar', zh: '复制代码' })}
                  </span>
                </button>
              </div>

              {/* Live Return-Rate Saved & Fit ROI Telemetry Strip */}
              <div
                className="grid grid-cols-3 gap-2 p-2.5 rounded-xl text-center"
                style={{ backgroundColor: theme.surface }}
              >
                <div>
                  <p className="font-mono-tech text-sm font-semibold" style={{ color: theme.ink }}>
                    {effectiveRoi.fitChecks}
                  </p>
                  <p className="text-[10px]" style={{ color: theme.muted }}>
                    {pick(locale, { en: 'Fit Checks', es: 'Pruebas Talla', zh: '身形实测次数' })}
                  </p>
                </div>
                <div>
                  <p className="font-mono-tech text-sm font-semibold" style={{ color: theme.accent }}>
                    {effectiveRoi.highRiskIntercepted}
                  </p>
                  <p className="text-[10px]" style={{ color: theme.muted }}>
                    {pick(locale, { en: 'Mismatches Caught', es: 'Riesgos Evitados', zh: '高危尺码拦截' })}
                  </p>
                </div>
                <div>
                  <p className="font-mono-tech text-sm font-semibold text-[#2E6A4F]">
                    ${effectiveRoi.estimatedSavingsUsd}
                  </p>
                  <p className="text-[10px]" style={{ color: theme.muted }}>
                    {pick(locale, {
                      en: `~${effectiveRoi.estimatedReturnsPrevented} Returns Saved`,
                      es: `~${effectiveRoi.estimatedReturnsPrevented} Devol. Evitadas`,
                      zh: `预估省 ${effectiveRoi.estimatedReturnsPrevented} 单退货`,
                    })}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div
                  className="inline-flex p-0.5 rounded-full text-[10.5px]"
                  style={{ backgroundColor: theme.surface }}
                >
                  <button
                    type="button"
                    onClick={() => setEmbedTab('script')}
                    className="px-2.5 py-1 rounded-full font-medium cursor-pointer"
                    style={{
                      backgroundColor: embedTab === 'script' ? theme.ink : 'transparent',
                      color: embedTab === 'script' ? theme.bg : theme.muted,
                    }}
                  >
                    {pick(locale, {
                      en: '1-Line <script> (Shopify)',
                      es: '1-Línea <script>',
                      zh: 'Shopify 悬浮按钮 <script>',
                    })}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEmbedTab('iframe')}
                    className="px-2.5 py-1 rounded-full font-medium cursor-pointer"
                    style={{
                      backgroundColor: embedTab === 'iframe' ? theme.ink : 'transparent',
                      color: embedTab === 'iframe' ? theme.bg : theme.muted,
                    }}
                  >
                    {pick(locale, {
                      en: 'Inline <iframe>',
                      es: '<iframe> Integrado',
                      zh: '内嵌卡片 <iframe>',
                    })}
                  </button>
                </div>

                {profile.plan === 'pro' && (
                  <span className="text-[10px] font-mono-tech text-[#2E6A4F]">
                    WHITE-LABEL ACTIVE
                  </span>
                )}
              </div>

              <pre
                className="text-[10.5px] leading-relaxed overflow-x-auto p-3 rounded-xl font-mono"
                style={{ backgroundColor: theme.surface, color: theme.ink }}
              >
                {storeEmbedCode}
              </pre>
              <div className="flex items-center justify-between gap-2">
                <a
                  href={`/embed/look/${encodeURIComponent(featuredSlug)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11.5px] font-medium hover:underline inline-flex items-center gap-1"
                  style={{ color: theme.accent }}
                >
                  <span>
                    {pick(locale, {
                      en: 'Preview Live Store Widget',
                      es: 'Previsualizar Widget',
                      zh: '新窗口预览组件效果',
                    })}
                  </span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                {profile.availableForWork && !isOwner && looks[0] && onRequestCustomOrder && (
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
                      zh: '预约定制 / 联系工作室',
                    })}
                  </span>
                </button>
              )}

              {isOwner && (
                  <div className="inline-flex items-center gap-3">
                    {onOpenSupportModal && (
                      <button
                        type="button"
                        onClick={onOpenSupportModal}
                        className="text-[11.5px] font-medium hover:underline inline-flex items-center gap-1 cursor-pointer"
                        style={{ color: theme.accent }}
                      >
                        <Store className="w-3 h-3" />
                        <span>
                          {profile.plan === 'pro'
                            ? pick(locale, {
                                en: 'Manage Studio Pro',
                                es: 'Gestionar Pro',
                                zh: '管理 Studio Pro',
                              })
                            : pick(locale, {
                                en: 'Studio Pro ($5/mo)',
                                es: 'Studio Pro ($5/mes)',
                                zh: '开通 Studio Pro',
                              })}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onOpenMcpHub}
                      className="text-[11.5px] hover:underline inline-flex items-center gap-1 cursor-pointer"
                      style={{ color: theme.muted }}
                    >
                      <Wand2 className="w-3 h-3" />
                      <span>{pick(locale, { en: 'Connect My AI', es: 'Conectar IA', zh: '连接个人 AI' })}</span>
                    </button>
                  </div>
                )}
              </div>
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

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
                  <div className="flex items-center gap-1.5">
                    {checkingHandle ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8A867E]" />
                        <span className="text-[#8A867E]">
                          {pick(locale, {
                            en: 'Checking studio link availability…',
                            es: 'Comprobando disponibilidad…',
                            zh: '正在实时查重…',
                          })}
                        </span>
                      </>
                    ) : handleCheck ? (
                      handleCheck.available ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#2E5A44]" />
                          <span className="text-[#2E5A44]">
                            {handleCheck.status === 'current'
                              ? pick(locale, {
                                  en: `Current link: fashiontalk.app/@${handleCheck.normalized}`,
                                  es: `Enlace actual: fashiontalk.app/@${handleCheck.normalized}`,
                                  zh: `当前正在使用的链接：fashiontalk.app/@${handleCheck.normalized}`,
                                })
                              : handleCheck.status === 'reclaimable'
                                ? pick(locale, {
                                    en: `Your protected previous link — reclaim @${handleCheck.normalized} anytime.`,
                                    es: `Tu enlace anterior protegido: puedes reclamar @${handleCheck.normalized}.`,
                                    zh: `这是你受保护的旧链接，可随时免费切回 @${handleCheck.normalized}。`,
                                  })
                                : pick(locale, {
                                    en: `Available — @${handleCheck.normalized} is ready to claim.`,
                                    es: `Disponible: @${handleCheck.normalized} está libre.`,
                                    zh: `可用 — @${handleCheck.normalized} 尚未被占用。`,
                                  })}
                          </span>
                        </>
                      ) : (
                        <>
                          <AlertCircle className="w-3.5 h-3.5 text-[#B54332]" />
                          <span className="text-[#B54332]">
                            {handleCheck.status === 'taken'
                              ? pick(locale, {
                                  en: `@${handleCheck.normalized} is already taken by another studio.`,
                                  es: `@${handleCheck.normalized} ya está ocupado por otro estudio.`,
                                  zh: `@${handleCheck.normalized} 已被其他工作室占用。`,
                                })
                              : handleCheck.status === 'protected_alias'
                                ? pick(locale, {
                                    en: `@${handleCheck.normalized} is locked under another studio’s 90-day rename protection.`,
                                    es: `@${handleCheck.normalized} está bajo protección de 90 días de otro estudio.`,
                                    zh: `@${handleCheck.normalized} 正处于其他工作室的 90 天防抢注保护期内。`,
                                  })
                                : handleCheck.reason}
                          </span>
                        </>
                      )
                    ) : null}
                  </div>
                  <span className="text-[11px] text-[#8A867E]">
                    {pick(locale, {
                      en: 'Old link redirects safely for 90 days · All looks auto-update',
                      es: 'El enlace anterior redirige 90 días · Tus looks se actualizan solos',
                      zh: '改名后旧链接自动跳转保护 90 天 · 已发作品自动同步署名',
                    })}
                  </span>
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

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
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

            <div>
              <label className="block text-[11px] font-medium uppercase tracking-wider text-[#6B6860] mb-1.5">
                {pick(locale, { en: 'Studio Bio', es: 'Biografía del Estudio', zh: '工作室简介' })}
              </label>
              <textarea
                rows={2}
                value={formBio}
                onChange={(e) => setFormBio(e.target.value)}
                className="w-full px-4 py-3 rounded-2xl bg-white ring-1 ring-[#111111]/[0.08] text-sm text-[#111111] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2">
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
        <div className="flex items-baseline justify-between">
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em]">
            {pick(locale, {
              en: 'Studio Lookbook',
              es: 'Colección del Estudio',
              zh: '工作室作品画册',
            })}
          </h2>
          <span className="text-xs ft-muted">
            {looks.length}{' '}
            {pick(locale, {
              en: looks.length === 1 ? 'piece' : 'pieces',
              es: looks.length === 1 ? 'pieza' : 'piezas',
              zh: '件作品',
            })}
          </span>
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
