import type { ConvexClient } from 'convex/browser';
import type { api as ConvexApiType } from '../../convex/_generated/api';
import type { Id } from '../../convex/_generated/dataModel';
import {
  buildCandidateHandleSuggestions,
  normalizeHandle,
  validateHandle,
} from '../../convex/authCrypto';
import { ENV_CONFIG } from '../config/creator';
import {
  AuthSessionState,
  BackdropMood,
  CommerceReadinessStatus,
  DesignerDirectoryEntry,
  DesignerProfile,
  FashionDesign,
  GarmentDNA,
  HandleAliasSummary,
  HandleAvailabilityResult,
  HemBlockCode,
  InspirationComment,
  Locale,
  MicroBatchDrop,
  MicroBatchPledge,
  RemixChildSummary,
  StudioBespokeInquiry,
  StudioFitRoiSummary,
} from '../types/fashion';

let clientSingleton: ConvexClient | null = null;
let api: typeof ConvexApiType = null as unknown as typeof ConvexApiType;
let clientPromise: Promise<ConvexClient | null> | null = null;

export function isConvexEnabled(): boolean {
  return Boolean(ENV_CONFIG.convexUrl && ENV_CONFIG.convexUrl.startsWith('http'));
}

async function getClientAsync(): Promise<ConvexClient | null> {
  if (!isConvexEnabled()) return null;
  if (clientSingleton) return clientSingleton;
  if (!clientPromise) {
    clientPromise = Promise.all([
      import('convex/browser'),
      import('../../convex/_generated/api'),
    ])
      .then(([{ ConvexClient: ConvexClientCtor }, apiMod]) => {
        api = apiMod.api;
        clientSingleton = new ConvexClientCtor(ENV_CONFIG.convexUrl);
        return clientSingleton;
      })
      .catch(() => {
        clientPromise = null;
        return null;
      });
  }
  return clientPromise;
}

interface RawConvexDesign {
  _id: string;
  slug: string;
  issueCode: string;
  title: string;
  titleEn: string;
  voiceQuote: string;
  authorHandle: string;
  moodNote?: string;
  backdropMood?: string;
  remixedFromId?: string;
  remixedFromSlug?: string;
  remixedFromTitle?: string;
  remixedFromHandle?: string;
  dna: GarmentDNA;
  customImageUrl?: string;
  backImageUrl?: string;
  detailImageUrl?: string;
  editorialIssue?: string;
  cutoutApplied?: boolean;
  likes: number;
  remixes: number;
  featured: boolean;
  createdAt: number;
}

export function mapConvexDesign(doc: RawConvexDesign): FashionDesign {
  const createdDate = new Date(doc.createdAt).toISOString().slice(0, 10);
  const backdrop: BackdropMood =
    doc.backdropMood === 'concrete' || doc.backdropMood === 'midnight'
      ? doc.backdropMood
      : 'paper';

  return {
    id: doc._id,
    slug: doc.slug,
    issueCode: doc.issueCode,
    title: doc.title,
    titleEn: doc.titleEn,
    voiceQuote: doc.voiceQuote,
    authorHandle: doc.authorHandle,
    moodNote: doc.moodNote,
    backdropMood: backdrop,
    remixedFrom: doc.remixedFromHandle
      ? {
          id: doc.remixedFromId || doc.remixedFromSlug || '',
          slug: doc.remixedFromSlug,
          title: doc.remixedFromTitle || '',
          authorHandle: doc.remixedFromHandle,
        }
      : undefined,
    dna: doc.dna,
    turns: [
      {
        id: `cvx-u-${doc._id}`,
        role: 'user',
        text: doc.voiceQuote,
        timestamp: createdDate,
      },
    ],
    versions: [
      {
        version: 1,
        label: 'Published',
        title: doc.title,
        titleEn: doc.titleEn,
        promptQuote: doc.voiceQuote,
        dna: doc.dna,
        createdAt: createdDate,
      },
    ],
    customImageUrl: doc.customImageUrl,
    backImageUrl: doc.backImageUrl,
    detailImageUrl: doc.detailImageUrl,
    editorialIssue: doc.editorialIssue,
    cutoutApplied: doc.cutoutApplied,
    likes: doc.likes,
    remixes: doc.remixes,
    createdAt: createdDate,
    published: true,
    isCloudSynced: true,
  };
}

export function subscribePublicShowcase(
  sort: 'newest' | 'popular',
  onUpdate: (designs: FashionDesign[]) => void,
  onError?: (err: Error) => void,
): () => void {
  if (!isConvexEnabled()) return () => {};
  let cancelled = false;
  let unsub: (() => void) | null = null;
  void getClientAsync().then((client) => {
    if (!client || cancelled) return;
    try {
      unsub = client.onUpdate(
        api.designs.listPublic,
        { sort, limit: 48 },
        (rows) => {
          if (cancelled) return;
          const mapped = (rows as unknown as RawConvexDesign[]).map(mapConvexDesign);
          onUpdate(mapped);
        },
        (err) => {
          if (!cancelled) onError?.(err);
        },
      );
    } catch (err) {
      if (!cancelled) onError?.(err instanceof Error ? err : new Error(String(err)));
    }
  });
  return () => {
    cancelled = true;
    unsub?.();
  };
}

export async function fetchDesignBySlug(
  slug: string,
): Promise<{ design: FashionDesign; remixes: RemixChildSummary[] } | null> {
  const client = await getClientAsync();
  if (!client) return null;
  try {
    const res = await client.query(api.designs.getBySlug, { slug });
    if (!res) return null;
    return {
      design: mapConvexDesign(res.design as unknown as RawConvexDesign),
      remixes: res.remixes.map((r) => ({
        slug: r.slug,
        title: r.title,
        titleEn: r.titleEn,
        authorHandle: r.authorHandle,
        issueCode: r.issueCode,
        primaryHex: r.primaryHex,
      })),
    };
  } catch {
    return null;
  }
}

async function uploadDataUrlToConvexStorage(
  client: ConvexClient,
  dataUrl: string,
  opts?: { sessionToken?: string; purpose?: 'design' | 'avatar' },
): Promise<Id<'_storage'> | undefined> {
  try {
    const uploadUrl = await client.mutation(api.designs.generateUploadUrl, {
      sessionToken: opts?.sessionToken || undefined,
      purpose: opts?.purpose,
    });
    const blob = await (await fetch(dataUrl)).blob();
    const uploadRes = await fetch(uploadUrl, {
      method: 'POST',
      headers: { 'Content-Type': blob.type || 'image/webp' },
      body: blob,
    });
    if (!uploadRes.ok) return undefined;
    const json = (await uploadRes.json()) as { storageId?: Id<'_storage'> };
    return json.storageId;
  } catch {
    return undefined;
  }
}

function readStoredSessionToken(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const raw = localStorage.getItem('fashion-talk:session-token:v1');
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as unknown;
    return typeof parsed === 'string' && parsed.trim() ? parsed.trim() : undefined;
  } catch {
    return undefined;
  }
}

export async function publishDesignToConvex(
  design: FashionDesign,
  options?: { moodNote?: string; authorHandle?: string; sessionToken?: string | null },
): Promise<{ id: string; slug: string; issueCode: string } | null> {
  const client = await getClientAsync();
  if (!client) return null;

  const activeSessionToken = options?.sessionToken || readStoredSessionToken();
  const uploadOpts = {
    sessionToken: activeSessionToken,
    purpose: 'design' as const,
  };
  let storageId: Id<'_storage'> | undefined;
  let backStorageId: Id<'_storage'> | undefined;
  let detailStorageId: Id<'_storage'> | undefined;
  if (activeSessionToken) {
    if (design.customImageUrl && design.customImageUrl.startsWith('data:')) {
      storageId = await uploadDataUrlToConvexStorage(client, design.customImageUrl, uploadOpts);
    }
    if (design.backImageUrl && design.backImageUrl.startsWith('data:')) {
      backStorageId = await uploadDataUrlToConvexStorage(client, design.backImageUrl, uploadOpts);
    }
    if (design.detailImageUrl && design.detailImageUrl.startsWith('data:')) {
      detailStorageId = await uploadDataUrlToConvexStorage(client, design.detailImageUrl, uploadOpts);
    }
  }

  const res = await client.mutation(api.designs.publishDesign, {
    issueCode: design.issueCode,
    title: design.title,
    titleEn: design.titleEn,
    voiceQuote: design.voiceQuote,
    authorHandle: options?.authorHandle || design.authorHandle,
    moodNote: options?.moodNote || design.moodNote,
    backdropMood: design.backdropMood || 'paper',
    remixedFromId: design.remixedFrom?.id,
    remixedFromSlug: design.remixedFrom?.slug,
    remixedFromTitle: design.remixedFrom?.title,
    remixedFromHandle: design.remixedFrom?.authorHandle,
    dna: design.dna,
    customImageUrl:
      design.customImageUrl && !design.customImageUrl.startsWith('data:')
        ? design.customImageUrl
        : undefined,
    customImageStorageId: storageId,
    backImageUrl:
      design.backImageUrl && !design.backImageUrl.startsWith('data:')
        ? design.backImageUrl
        : undefined,
    backImageStorageId: backStorageId,
    detailImageUrl:
      design.detailImageUrl && !design.detailImageUrl.startsWith('data:')
        ? design.detailImageUrl
        : undefined,
    detailImageStorageId: detailStorageId,
    editorialIssue: design.editorialIssue,
    cutoutApplied: design.cutoutApplied,
    sessionToken: activeSessionToken,
  });

  return {
    id: String(res.id),
    slug: res.slug,
    issueCode: res.issueCode,
  };
}

export async function toggleLikeInConvex(slug: string, liked: boolean): Promise<void> {
  const client = await getClientAsync();
  if (!client || !slug) return;
  try {
    await client.mutation(api.designs.toggleLike, {
      slug,
      delta: liked ? 1 : -1,
    });
  } catch {
    // ignore network error
  }
}

export function subscribeDesignComments(
  designSlug: string,
  onUpdate: (comments: InspirationComment[]) => void,
): () => void {
  if (!isConvexEnabled() || !designSlug) return () => {};
  let cancelled = false;
  let unsub: (() => void) | null = null;
  void getClientAsync().then((client) => {
    if (!client || cancelled) return;
    try {
      unsub = client.onUpdate(api.designs.listComments, { designSlug }, (rows) => {
        if (cancelled) return;
        const mapped: InspirationComment[] = rows.map((r) => ({
          id: String(r._id),
          designSlug: r.designSlug,
          authorHandle: r.authorHandle,
          body: r.body,
          createdAt: r.createdAt,
        }));
        onUpdate(mapped);
      });
    } catch {
      // ignore
    }
  });
  return () => {
    cancelled = true;
    unsub?.();
  };
}

export async function postDesignComment(
  designSlug: string,
  authorHandle: string,
  body: string,
  sessionToken?: string | null,
): Promise<boolean> {
  const client = await getClientAsync();
  if (!client || !designSlug || !body.trim()) return false;
  try {
    await client.mutation(api.designs.addComment, {
      designSlug,
      authorHandle,
      body,
      sessionToken: sessionToken || readStoredSessionToken(),
    });
    return true;
  } catch {
    return false;
  }
}

// ============================================================================
// ENTERPRISE EMAIL OTP 2FA AUTH, SESSIONS, DESIGNER CARDS & OPEN MCP TOKENS
// ============================================================================

export async function requestEmailOtpInConvex(email: string, locale: Locale) {
  const client = await getClientAsync();
  if (!client) {
    return { ok: false, error: 'BACKEND_OFFLINE' as const };
  }
  return await client.action(api.authActions.requestEmailOtp, { email, locale });
}

export async function verifyOtpInConvex(params: {
  challengeId: string;
  email: string;
  code: string;
  rememberDays: number;
  deviceLabel: string;
  claimDraft?: {
    handle?: string;
    displayName?: string;
    bio?: string;
    specialty?: string;
    location?: string;
    cardTheme?: 'ivory' | 'noir' | 'linen';
    avatarHex?: string;
    instagram?: string;
    website?: string;
  };
}) {
  const client = await getClientAsync();
  if (!client) {
    return { ok: false as const, error: 'BACKEND_OFFLINE' as const };
  }
  return await client.mutation(api.auth.verifyOtpAndCreateSession, params);
}

export async function fetchAuthSession(sessionToken: string): Promise<AuthSessionState | null> {
  if (!sessionToken) return null;
  const client = await getClientAsync();
  if (!client) return null;
  try {
    const res = await client.query(api.auth.getSession, { sessionToken });
    return res as unknown as AuthSessionState | null;
  } catch {
    return null;
  }
}

export async function logoutSessionInConvex(sessionToken: string): Promise<void> {
  if (!sessionToken) return;
  const client = await getClientAsync();
  if (!client) return;
  try {
    await client.mutation(api.auth.logoutSession, { sessionToken });
  } catch {
    // ignore
  }
}

export async function revokeAllSessionsInConvex(sessionToken: string): Promise<number> {
  if (!sessionToken) return 0;
  const client = await getClientAsync();
  if (!client) return 0;
  try {
    const res = await client.mutation(api.auth.revokeAllSessions, { sessionToken });
    return res.count;
  } catch {
    return 0;
  }
}

export async function checkHandleAvailabilityInConvex(
  handle: string,
  sessionToken?: string | null,
): Promise<HandleAvailabilityResult> {
  const client = await getClientAsync();
  const normalized = normalizeHandle(handle);
  if (!client) {
    const check = validateHandle(normalized);
    return {
      available: check.valid,
      status: check.valid ? 'available' : 'invalid',
      normalized,
      reason: check.reason,
      suggestions: check.valid ? [] : buildCandidateHandleSuggestions(handle).slice(0, 3),
    };
  }
  const res = await client.query(api.auth.checkHandleAvailability, {
    handle,
    sessionToken: sessionToken || undefined,
  });
  return res as unknown as HandleAvailabilityResult;
}

export async function updateDesignerProfileInConvex(
  sessionToken: string,
  updates: Partial<{
    handle: string;
    displayName: string;
    bio: string;
    bioEs: string;
    bioZh: string;
    location: string;
    specialty: string;
    avatarHex: string;
    avatarImageUrl: string;
    cardTheme: 'ivory' | 'noir' | 'linen';
    website: string;
    instagram: string;
    tiktok: string;
    facebook: string;
    xHandle: string;
    xiaohongshu: string;
    availableForWork: boolean;
  }>,
): Promise<
  | {
      ok: true;
      user: DesignerProfile;
      handleChanged?: boolean;
      previousHandle?: string;
      aliases?: HandleAliasSummary[];
    }
  | { ok: false; error: string; nextAllowedAt?: number }
> {
  const client = await getClientAsync();
  if (!client) return { ok: false, error: 'BACKEND_OFFLINE' };

  // Offload compressed portrait dataUrls to `_storage` (`avatarStorageId`, <=96KB) so `users` DB documents stay <2KB!
  let avatarStorageId: Id<'_storage'> | undefined;
  let safeAvatarImageUrl = updates.avatarImageUrl;
  if (updates.avatarImageUrl && updates.avatarImageUrl.startsWith('data:')) {
    avatarStorageId = await uploadDataUrlToConvexStorage(client, updates.avatarImageUrl, {
      sessionToken,
      purpose: 'avatar',
    });
    if (avatarStorageId) {
      safeAvatarImageUrl = undefined;
    }
  }

  const res = await client.mutation(api.auth.updateDesignerProfile, {
    sessionToken,
    ...updates,
    avatarImageUrl: safeAvatarImageUrl,
    avatarStorageId,
  });
  return res as unknown as
    | {
        ok: true;
        user: DesignerProfile;
        handleChanged?: boolean;
        previousHandle?: string;
        aliases?: HandleAliasSummary[];
      }
    | { ok: false; error: string; nextAllowedAt?: number };
}

export async function createAgentTokenInConvex(sessionToken: string, label: string) {
  const client = await getClientAsync();
  if (!client) return { ok: false as const, error: 'BACKEND_OFFLINE' };
  return await client.mutation(api.auth.createAgentToken, { sessionToken, label });
}

export async function revokeAgentTokenInConvex(sessionToken: string, tokenId: string) {
  const client = await getClientAsync();
  if (!client) return false;
  const res = await client.mutation(api.auth.revokeAgentToken, {
    sessionToken,
    tokenId: tokenId as Id<'agentTokens'>,
  });
  return res.ok;
}

export function subscribeDesignersDirectory(
  onUpdate: (designers: DesignerDirectoryEntry[]) => void,
): () => void {
  if (!isConvexEnabled()) return () => {};
  let cancelled = false;
  let unsub: (() => void) | null = null;
  void getClientAsync().then((client) => {
    if (!client || cancelled) return;
    try {
      unsub = client.onUpdate(api.auth.listDesigners, { limit: 36 }, (rows) => {
        if (!cancelled) onUpdate(rows as unknown as DesignerDirectoryEntry[]);
      });
    } catch {
      // ignore
    }
  });
  return () => {
    cancelled = true;
    unsub?.();
  };
}

export async function fetchDesignerByHandle(
  handle: string,
): Promise<{
  profile: DesignerProfile;
  looks: FashionDesign[];
  redirectedFrom?: string;
  aliases: HandleAliasSummary[];
} | null> {
  if (!handle) return null;
  const client = await getClientAsync();
  if (!client) return null;
  try {
    const res = await client.query(api.auth.getDesignerByHandle, { handle });
    if (!res) return null;
    return {
      profile: res.profile as unknown as DesignerProfile,
      looks: (res.looks as unknown as RawConvexDesign[]).map(mapConvexDesign),
      redirectedFrom: res.redirectedFrom,
      aliases: (res.aliases ?? []) as HandleAliasSummary[],
    };
  } catch {
    return null;
  }
}

export async function submitStudioInquiryToConvex(payload: {
  studioHandle: string;
  designSlug: string;
  designTitle: string;
  buyerName: string;
  buyerEmail?: string;
  heightCm: number;
  build: string;
  recommendedSize: string;
  alterationSummary: string;
  fitScoreBefore: number;
}): Promise<{ id: string; studioHandle: string } | null> {
  const client = await getClientAsync();
  if (!client) return null;
  try {
    return await client.mutation(api.designs.submitStudioInquiry, payload);
  } catch {
    return null;
  }
}

export function subscribeStudioInquiries(
  studioHandle: string,
  onUpdate: (rows: StudioBespokeInquiry[]) => void,
  sessionToken?: string | null,
): () => void {
  const activeSessionToken = sessionToken || readStoredSessionToken();
  if (!isConvexEnabled() || !studioHandle || !activeSessionToken) return () => {};
  let cancelled = false;
  let unsub: (() => void) | null = null;
  void getClientAsync().then((client) => {
    if (!client || cancelled) return;
    try {
      unsub = client.onUpdate(
        api.designs.listStudioInquiries,
        { studioHandle, sessionToken: activeSessionToken },
        (rows) => {
          if (cancelled) return;
          onUpdate(
            rows.map((r) => ({
              id: String(r._id),
              studioHandle: r.studioHandle,
              designSlug: r.designSlug,
              designTitle: r.designTitle,
              buyerName: r.buyerName,
              buyerEmail: r.buyerEmail,
              heightCm: r.heightCm,
              build: r.build as StudioBespokeInquiry['build'],
              recommendedSize: r.recommendedSize,
              alterationSummary: r.alterationSummary,
              fitScoreBefore: r.fitScoreBefore,
              createdAt: r.createdAt,
            })),
          );
        },
      );
    } catch {
      // ignore
    }
  });
  return () => {
    cancelled = true;
    unsub?.();
  };
}

export function computeFallbackStudioRoiSummary(
  studioHandle: string,
  looksCount: number,
  totalLikes: number,
  inquiriesCount = 0,
): StudioFitRoiSummary {
  const cleanStudio = studioHandle.replace(/^@+/, '').toLowerCase() || 'atelier';
  const fitChecks = looksCount > 0 ? Math.max(12, Math.round(totalLikes * 0.42)) : 0;
  const widgetViews = looksCount > 0 ? Math.round(fitChecks * 1.65) : 0;
  const highRiskIntercepted = looksCount > 0 ? Math.max(3, Math.round(fitChecks * 0.24)) : 0;
  const bespokeConversions = inquiriesCount;
  const estimatedReturnsPrevented = Math.max(
    bespokeConversions,
    Math.round(highRiskIntercepted * 0.62) + bespokeConversions,
  );
  return {
    studioHandle: cleanStudio,
    widgetViews,
    fitChecks,
    highRiskIntercepted,
    bespokeConversions,
    estimatedReturnsPrevented,
    estimatedSavingsUsd: estimatedReturnsPrevented * 32,
  };
}

export async function recordFitWidgetEventInConvex(payload: {
  studioHandle: string;
  designSlug: string;
  eventType: 'widget_view' | 'fit_check' | 'high_risk_intercepted' | 'bespoke_converted';
  heightCm?: number;
}): Promise<boolean> {
  if (!payload.designSlug) return false;
  const client = await getClientAsync();
  if (!client) return false;
  try {
    const res = await client.mutation(api.fitAnalytics.recordFitWidgetEvent, payload);
    return Boolean(res?.ok);
  } catch {
    return false;
  }
}

export function subscribeStudioRoiSummary(
  studioHandle: string,
  onUpdate: (summary: StudioFitRoiSummary) => void,
): () => void {
  if (!isConvexEnabled() || !studioHandle) return () => {};
  let cancelled = false;
  let unsub: (() => void) | null = null;
  void getClientAsync().then((client) => {
    if (!client || cancelled) return;
    try {
      unsub = client.onUpdate(api.fitAnalytics.getStudioRoiSummary, { studioHandle }, (row) => {
        if (!cancelled && row) onUpdate(row as StudioFitRoiSummary);
      });
    } catch {
      // ignore
    }
  });
  return () => {
    cancelled = true;
    unsub?.();
  };
}

export async function deleteDesignInConvex(
  sessionToken: string,
  slug: string,
): Promise<boolean> {
  if (!sessionToken || !slug) return false;
  const client = await getClientAsync();
  if (!client) return false;
  try {
    const res = await client.mutation(api.designs.deleteDesign, { sessionToken, slug });
    return Boolean(res?.ok);
  } catch {
    return false;
  }
}

export function subscribeMicroBatchForDesign(
  designSlug: string,
  onUpdate: (state: { drop: MicroBatchDrop | null; pledges: MicroBatchPledge[] }) => void,
): () => void {
  if (!isConvexEnabled() || !designSlug) return () => {};
  let cancelled = false;
  let unsub: (() => void) | null = null;
  void getClientAsync().then((client) => {
    if (!client || cancelled) return;
    try {
      unsub = client.onUpdate(
        api.microBatches.getDropStateForDesign,
        { designSlug },
        (row) => {
          if (cancelled || !row) return;
          onUpdate({
            drop: (row.drop as unknown as MicroBatchDrop | null) ?? null,
            pledges: (row.pledges as unknown as MicroBatchPledge[]) ?? [],
          });
        },
      );
    } catch {
      // ignore
    }
  });
  return () => {
    cancelled = true;
    unsub?.();
  };
}

export async function pledgeMicroBatchSlotInConvex(payload: {
  designSlug: string;
  studioHandle: string;
  titleEn: string;
  titleZh: string;
  targetPledges: number;
  baselineCount: number;
  unitPriceUsd: number;
  bespokeSoloPriceUsd: number;
  sampleRoomId: string;
  backerHandle: string;
  backerEmail?: string;
  heightCm: number;
  build: string;
  recommendedSize: string;
  hemBlock: HemBlockCode;
  note?: string;
}): Promise<{
  ok: boolean;
  pledgedCount?: number;
  targetPledges?: number;
  status?: 'open' | 'funded';
} | null> {
  const client = await getClientAsync();
  if (!client) return null;
  try {
    return await client.mutation(api.microBatches.pledgeMicroBatchSlot, payload);
  } catch {
    return null;
  }
}

export async function fetchCommerceStatusFromConvex(): Promise<CommerceReadinessStatus | null> {
  const client = await getClientAsync();
  if (!client) return null;
  try {
    return (await client.query(api.billing.getCommerceStatus, {})) as CommerceReadinessStatus;
  } catch {
    return null;
  }
}

export async function createStripeCheckoutBindingInConvex(
  sessionToken: string,
  tier: 'studio_pro' | 'patron',
): Promise<
  | { ok: true; env: 'staging' | 'production'; referenceId: string; checkoutUrl: string }
  | { ok: false; error: string }
> {
  const client = await getClientAsync();
  if (!client) return { ok: false, error: 'BACKEND_OFFLINE' };
  try {
    return await client.mutation(api.billing.createCheckoutBinding, { sessionToken, tier });
  } catch {
    return { ok: false, error: 'NETWORK_ERROR' };
  }
}

export async function createStudioProPortalSessionInConvex(
  sessionToken: string,
  returnPath?: string,
): Promise<{ ok: boolean; url?: string; error?: string; message?: string }> {
  const client = await getClientAsync();
  if (!client) return { ok: false, error: 'BACKEND_OFFLINE' };
  try {
    return await client.action(api.billingActions.createStudioProPortalSession, {
      sessionToken,
      returnPath,
    });
  } catch {
    return { ok: false, error: 'NETWORK_ERROR' };
  }
}
