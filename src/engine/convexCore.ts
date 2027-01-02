import type { ConvexClient } from 'convex/browser';
import type { api as ConvexApiType } from '../../convex/_generated/api';
import { ENV_CONFIG } from '../config/creator';
import {
  AuthSessionState,
  BackdropMood,
  DesignerDirectoryEntry,
  FashionDesign,
  GarmentDNA,
  RemixChildSummary,
} from '../types/fashion';

let clientSingleton: ConvexClient | null = null;
let apiRef: typeof ConvexApiType = null as unknown as typeof ConvexApiType;
let clientPromise: Promise<ConvexClient | null> | null = null;

export function isConvexEnabled(): boolean {
  return Boolean(ENV_CONFIG.convexUrl && ENV_CONFIG.convexUrl.startsWith('http'));
}

export function getLoadedConvexApi(): typeof ConvexApiType {
  return apiRef;
}

export async function getConvexClientAsync(): Promise<ConvexClient | null> {
  if (!isConvexEnabled()) return null;
  if (clientSingleton) return clientSingleton;
  if (!clientPromise) {
    clientPromise = Promise.all([
      import('convex/browser'),
      import('../../convex/_generated/api'),
    ])
      .then(([{ ConvexClient: ConvexClientCtor }, apiMod]) => {
        apiRef = apiMod.api;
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

export interface RawConvexDesign {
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
  void getConvexClientAsync().then((client) => {
    if (!client || cancelled) return;
    try {
      unsub = client.onUpdate(
        apiRef.designs.listPublic,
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

export function subscribeDesignersDirectory(
  onUpdate: (designers: DesignerDirectoryEntry[]) => void,
): () => void {
  if (!isConvexEnabled()) return () => {};
  let cancelled = false;
  let unsub: (() => void) | null = null;
  void getConvexClientAsync().then((client) => {
    if (!client || cancelled) return;
    try {
      unsub = client.onUpdate(apiRef.auth.listDesigners, { limit: 36 }, (rows) => {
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

export async function fetchDesignBySlug(
  slug: string,
): Promise<{ design: FashionDesign; remixes: RemixChildSummary[] } | null> {
  const client = await getConvexClientAsync();
  if (!client) return null;
  try {
    const res = await client.query(apiRef.designs.getBySlug, { slug });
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

export async function fetchAuthSession(sessionToken: string): Promise<AuthSessionState | null> {
  if (!sessionToken) return null;
  const client = await getConvexClientAsync();
  if (!client) return null;
  try {
    const res = await client.query(apiRef.auth.getSession, { sessionToken });
    return res as unknown as AuthSessionState | null;
  } catch {
    return null;
  }
}
