/**
 * Zero-Friction Viral Card & Permalink Sharing Utility (`$0` Dependencies)
 *
 * Unifies clipboard copy, desktop `.png` file download, and 1-tap mobile native share sheet
 * (`navigator.canShare({ files: [pngFile] })` on iOS Safari & Android Chrome) so mobile users
 * can post 4:5 proportion verdict cards + interactive deep links directly into WeChat,
 * Xiaohongshu, Instagram Stories, WhatsApp, or iMessage without leaving the browser.
 */

export async function copyTextSafe(text: string): Promise<boolean> {
  if (!text) return false;

  if (typeof navigator !== 'undefined' && typeof navigator.clipboard?.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to resilient DOM textarea copy for WeChat / WhatsApp / IG in-app WebViews
    }
  }

  if (typeof document !== 'undefined' && document.body) {
    let ta: HTMLTextAreaElement | null = null;
    try {
      ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.setAttribute('aria-hidden', 'true');
      ta.style.cssText =
        'position:fixed;top:-9999px;left:-9999px;width:1px;height:1px;opacity:0;pointer-events:none;';
      document.body.appendChild(ta);
      ta.focus({ preventScroll: true });
      ta.select();
      ta.setSelectionRange(0, text.length);
      const ok =
        typeof document.execCommand === 'function' ? document.execCommand('copy') : false;
      return Boolean(ok);
    } catch {
      return false;
    } finally {
      if (ta && ta.parentNode) {
        ta.parentNode.removeChild(ta);
      }
    }
  }

  return false;
}

export function dataUrlToPngFile(dataUrl: string, filename: string): File | null {
  if (!dataUrl || !dataUrl.startsWith('data:image/png;base64,')) return null;
  try {
    const base64 = dataUrl.slice('data:image/png;base64,'.length);
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new File([bytes], filename, { type: 'image/png' });
  } catch {
    return null;
  }
}

export function triggerPngDownload(dataUrl: string, filename: string): void {
  if (!dataUrl || typeof document === 'undefined' || !document.body) return;
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

/**
 * Centralizes UTF-8 / binary Blob downloads (`.dxf`, `.svg`, `.vcf`, `.json`) with automatic
 * deferred `URL.revokeObjectURL` cleanup so Safari/iOS WebKit finishes reading the blob URL cleanly.
 */
export function triggerBlobDownload(
  content: BlobPart,
  mimeType: string,
  filename: string,
): void {
  if (typeof document === 'undefined' || !document.body || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  triggerPngDownload(url, filename);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface ShareViralCardOptions {
  pngDataUrl: string;
  filename: string;
  title: string;
  text: string;
  shareUrl: string;
  preferNativeFileShare?: boolean;
}

/**
 * On mobile/touch devices (`preferNativeFileShare !== false` and `matchMedia('(pointer: coarse)')`),
 * opens the OS share sheet with BOTH the 4:5 PNG `File` and `shareUrl` attached in 1 tap.
 * Falls back cleanly to direct `.png` download (and copies `shareUrl` to clipboard) on desktop.
 */
export async function shareOrDownloadViralCardPng(
  opts: ShareViralCardOptions,
): Promise<'shared-native' | 'downloaded'> {
  const { pngDataUrl, filename, title, text, shareUrl, preferNativeFileShare = true } = opts;

  const isCoarseMobile =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;

  if (
    preferNativeFileShare &&
    isCoarseMobile &&
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function'
  ) {
    const file = dataUrlToPngFile(pngDataUrl, filename);
    if (file && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title,
          text,
          url: shareUrl,
        });
        return 'shared-native';
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return 'shared-native';
        }
      }
    }
  }

  await copyTextSafe(shareUrl);
  triggerPngDownload(pngDataUrl, filename);
  return 'downloaded';
}
