import { FashionDesign } from '../types/fashion';

const MAX_LOCAL_INLINE_PHOTOS = 6;
const MAX_LOCAL_PAYLOAD_CHARS = 3_400_000; // ~3.4 MB ceiling (safely under Safari/Chrome 5 MB localStorage quota)

/**
 * Safely persists user drafts to browser `localStorage` without ever throwing
 * `QuotaExceededError` or bloating mobile device storage:
 * - Keeps full Garment DNA JSON & version history for all creations
 * - Retains inline `data:image/...` photos on the 6 most recent local drafts and strips
 *   inline base64 blobs on older drafts (or if total serialized size exceeds 3.4 MB).
 */
export function trimDesignsForLocalStorageBudget(
  designs: FashionDesign[],
  maxInlinePhotos = MAX_LOCAL_INLINE_PHOTOS,
): FashionDesign[] {
  let inlineCount = 0;
  return designs.map((d) => {
    const hasInlineFront = Boolean(d.customImageUrl?.startsWith('data:'));
    const hasInlineBack = Boolean(d.backImageUrl?.startsWith('data:'));
    const hasInlineDetail = Boolean(d.detailImageUrl?.startsWith('data:'));
    if (!hasInlineFront && !hasInlineBack && !hasInlineDetail) {
      return d;
    }
    inlineCount += 1;
    if (inlineCount <= maxInlinePhotos) {
      // Even on recent drafts, keep only front inline photo in localStorage if secondary slots are huge
      return {
        ...d,
        backImageUrl: hasInlineBack ? undefined : d.backImageUrl,
        detailImageUrl: hasInlineDetail ? undefined : d.detailImageUrl,
      };
    }
    return {
      ...d,
      customImageUrl: hasInlineFront ? undefined : d.customImageUrl,
      backImageUrl: hasInlineBack ? undefined : d.backImageUrl,
      detailImageUrl: hasInlineDetail ? undefined : d.detailImageUrl,
    };
  });
}

export function safeSaveDesignsToLocalStorage(key: string, designs: FashionDesign[]): void {
  try {
    let trimmed = trimDesignsForLocalStorageBudget(designs, MAX_LOCAL_INLINE_PHOTOS);
    let serialized = JSON.stringify(trimmed);
    if (serialized.length > MAX_LOCAL_PAYLOAD_CHARS) {
      trimmed = trimDesignsForLocalStorageBudget(designs, 2);
      serialized = JSON.stringify(trimmed);
    }
    localStorage.setItem(key, serialized);
  } catch {
    // Final emergency fallback: persist pure structured Garment DNA without inline base64 strings
    try {
      const dnaOnly = trimDesignsForLocalStorageBudget(designs, 0);
      localStorage.setItem(key, JSON.stringify(dnaOnly));
    } catch {
      // ignore private-browsing disabled storage
    }
  }
}
