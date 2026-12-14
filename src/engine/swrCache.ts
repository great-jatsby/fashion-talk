import { DesignerDirectoryEntry, FashionDesign } from '../types/fashion';

const SWR_KEYS = {
  feed: 'fashion-talk:swr-feed:v10',
  designers: 'fashion-talk:swr-designers:v10',
};

const MAX_CACHE_AGE_MS = 24 * 60 * 60 * 1000; // 24h stale-while-revalidate window
const preloadedImages = new Set<string>();

interface CacheEnvelope<T> {
  ts: number;
  data: T;
}

export function readSwrFeed(): FashionDesign[] | null {
  try {
    const raw = localStorage.getItem(SWR_KEYS.feed);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEnvelope<FashionDesign[]>;
    if (!parsed?.data?.length || Date.now() - parsed.ts > MAX_CACHE_AGE_MS) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

export function writeSwrFeed(designs: FashionDesign[]): void {
  if (!designs.length) return;
  try {
    // Store compact snapshot (exclude any huge inline data: URLs to keep localStorage instant)
    const compact = designs.slice(0, 32).map((d) => ({
      ...d,
      customImageUrl: d.customImageUrl?.startsWith('data:') ? undefined : d.customImageUrl,
    }));
    const payload: CacheEnvelope<FashionDesign[]> = { ts: Date.now(), data: compact };
    localStorage.setItem(SWR_KEYS.feed, JSON.stringify(payload));
  } catch {
    // ignore quota errors
  }
}

export function readSwrDesigners(): DesignerDirectoryEntry[] | null {
  try {
    const raw = localStorage.getItem(SWR_KEYS.designers);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEnvelope<DesignerDirectoryEntry[]>;
    if (!parsed?.data?.length || Date.now() - parsed.ts > MAX_CACHE_AGE_MS) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

export function writeSwrDesigners(designers: DesignerDirectoryEntry[]): void {
  if (!designers.length) return;
  try {
    const payload: CacheEnvelope<DesignerDirectoryEntry[]> = {
      ts: Date.now(),
      data: designers.slice(0, 36),
    };
    localStorage.setItem(SWR_KEYS.designers, JSON.stringify(payload));
  } catch {
    // ignore quota errors
  }
}

/**
 * Maps local top-level full-res editorial prints (/looks/look-XX.jpg) to fast-decode 640px
 * thumbnails (/looks/thumbs/look-XX.jpg) without rewriting nested directories like /looks/ai-lab/*.jpg.
 */
export function toThumbnailUrl(url: string): string {
  if (!url) return url;
  const topLevelMatch = /^\/looks\/([^/]+\.jpg)$/.exec(url);
  if (topLevelMatch) {
    return `/looks/thumbs/${topLevelMatch[1]}`;
  }
  return url;
}

/**
 * Speculatively preloads an image URL once per session so flipping ← → in the Showcase
 * renders in <1ms with zero network stall.
 */
export function preloadImageUrl(url?: string | null): void {
  if (!url || typeof window === 'undefined' || preloadedImages.has(url)) return;
  preloadedImages.add(url);
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
}
