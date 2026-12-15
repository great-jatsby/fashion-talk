/**
 * Formal Static Asset MIME & Cache-Poisoning Guard (Invariant I-19 / Bug B20)
 *
 * Root cause prevented:
 * In SPA deployments (`not_found_handling: "single-page-application"`), a missing `/assets/*.js`
 * or `/assets/*.css` chunk during a rolling deploy can resolve to `index.html` (`200 OK`,
 * `Content-Type: text/html`). If a wildcard `/assets/*` header rule or PWA Service Worker stamps
 * `Cache-Control: public, max-age=31536000, immutable` or persists that `text/html` payload under
 * the `.js` cache key, subsequent ESM dynamic imports permanently fail with MIME errors even after
 * the real JS asset finishes uploading.
 */

export interface AssetCacheClassification {
  valid: boolean;
  shouldPersistInCache: boolean;
  status: number;
  cacheControl: string;
}

const CODE_OR_STYLE_ASSET_RE = /\.(?:m?js|css|wasm|map)(?:\?.*)?$/i;

export function isTypedStaticAssetPath(pathname: string): boolean {
  return pathname.startsWith('/assets/') && CODE_OR_STYLE_ASSET_RE.test(pathname);
}

export function classifyStaticAssetResponse(
  pathname: string,
  status: number,
  contentType?: string | null,
): AssetCacheClassification {
  const normalizedCt = (contentType || '').toLowerCase();
  const isHtmlFallback = normalizedCt.includes('text/html');

  if (isTypedStaticAssetPath(pathname)) {
    if (status !== 200 || isHtmlFallback) {
      return {
        valid: false,
        shouldPersistInCache: false,
        status: isHtmlFallback ? 404 : status,
        cacheControl: 'no-store, no-cache, must-revalidate',
      };
    }
    return {
      valid: true,
      shouldPersistInCache: true,
      status: 200,
      cacheControl: 'public, max-age=31536000, immutable',
    };
  }

  const okNonHtml = status === 200 && !(pathname.startsWith('/assets/') && isHtmlFallback);
  return {
    valid: okNonHtml,
    shouldPersistInCache: okNonHtml,
    status: okNonHtml ? status : isHtmlFallback && pathname.startsWith('/assets/') ? 404 : status,
    cacheControl: okNonHtml
      ? 'public, max-age=604800, stale-while-revalidate=86400'
      : 'no-store, no-cache, must-revalidate',
  };
}
