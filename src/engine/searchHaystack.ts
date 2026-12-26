import { FashionDesign } from '../types/fashion';

interface CachedHaystack {
  dnaRef: FashionDesign['dna'];
  titleRef: string;
  haystack: string;
}

const haystackWeakCache = new WeakMap<FashionDesign, CachedHaystack>();

/**
 * Zero-dependency O(1) `WeakMap<FashionDesign, CachedHaystack>` gallery text index.
 * Kept separate from `omniboxEngine` so Explore first paint can filter gallery cards
 * synchronously without pulling 65+ KB of multi-size & passport engines onto the critical path.
 */
export function getDesignSearchHaystack(item: FashionDesign): string {
  const hit = haystackWeakCache.get(item);
  if (hit && hit.dnaRef === item.dna && hit.titleRef === item.title) {
    return hit.haystack;
  }
  const haystack = [
    item.title,
    item.titleEn,
    item.authorHandle,
    item.voiceQuote,
    item.dna.category,
    item.dna.silhouette,
    item.dna.collar,
    item.dna.primaryTexture,
    item.dna.length,
    ...item.dna.styleTags,
    ...item.dna.fabrics.map((f) => `${f.name} ${f.nameEn}`),
    ...item.dna.palette.map((p) => `${p.name} ${p.nameEn}`),
  ]
    .join(' ')
    .toLowerCase();

  haystackWeakCache.set(item, {
    dnaRef: item.dna,
    titleRef: item.title,
    haystack,
  });
  return haystack;
}
