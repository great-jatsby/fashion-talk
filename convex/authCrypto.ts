// Pure Web Crypto helpers compatible with Convex's default V8 runtime

export const RESERVED_HANDLES = new Set([
  'www',
  'staging',
  'prod',
  'production',
  'api',
  'admin',
  'app',
  'auth',
  'login',
  'signup',
  'mail',
  'smtp',
  'mcp',
  'cdn',
  'static',
  'assets',
  'docs',
  'help',
  'support',
  'donate',
  'patron',
  'status',
  'blog',
  'about',
  'look',
  'looks',
  'piece',
  'design',
  'designs',
  'garment',
  'designer',
  'designers',
  'atelier',
  'ateliers',
  'runway',
  'embed',
  'fashiontalk',
  'studio',
  'studios',
  'card',
  'cards',
  'card-preview',
  'preview',
  'start',
  'quickstart',
  'launch',
  'deploy',
  'demo',
  'tour',
  'video',
  'twin',
  'passport',
  'fit-id',
  'fit-passport',
  'saved',
  'closet',
  'archive',
  'my-designs',
  'protocol',
  'developers',
  'api-docs',
  'explore',
  'gallery',
  'home',
  'profile',
  'creator',
  'brand',
  'fit',
  'fit-check',
  'will-it-fit',
  'capsule',
  'pack',
  'wardrobe',
  'duel',
  'vs',
  'compare-height',
  'compare',
  'shop',
  'store',
  'billing',
  'privacy',
  'terms',
]);

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function randomHex(byteCount: number): string {
  const buf = new Uint8Array(byteCount);
  crypto.getRandomValues(buf);
  return bytesToHex(buf);
}

export function generateSixDigitOtp(): string {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  const code = buf[0] % 1_000_000;
  return String(code).padStart(6, '0');
}

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}

export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 180;
}

export function normalizeHandle(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '')
    .slice(0, 24)
    .replace(/^[-_]+|[-_]+$/g, '');
}

export function validateHandle(handle: string): { valid: boolean; reason?: string } {
  if (handle.length < 3) {
    return { valid: false, reason: 'Handle must be at least 3 characters.' };
  }
  if (handle.length > 24) {
    return { valid: false, reason: 'Handle must be 24 characters or fewer.' };
  }
  if (!/^[a-z0-9][a-z0-9_-]*[a-z0-9]$/.test(handle)) {
    return {
      valid: false,
      reason: 'Use lowercase letters, numbers, hyphens, or underscores.',
    };
  }
  if (RESERVED_HANDLES.has(handle)) {
    return { valid: false, reason: 'This studio handle is reserved.' };
  }
  return { valid: true };
}

/**
 * Generates clean, fashion-native candidate studio handles for 1-click deduplication fallback
 * whenever a requested handle is already claimed, reserved, or too short.
 */
export function buildCandidateHandleSuggestions(rawHandle: string): string[] {
  const cleaned = normalizeHandle(rawHandle)
    .replace(/[-_]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const stripped =
    cleaned && !RESERVED_HANDLES.has(cleaned) && cleaned.length >= 2
      ? cleaned.replace(/_?(studio|atelier|maison|official|lab)$/i, '').replace(/^_+|_+$/g, '')
      : '';
  const core = stripped.length >= 2 ? stripped : cleaned.length >= 2 ? cleaned : 'my';

  const trimTo24 = (prefix: string, body: string, suffix: string): string => {
    const maxBody = Math.max(2, 24 - prefix.length - suffix.length);
    const slicedBody = body.slice(0, maxBody).replace(/^_+|_+$/g, '') || 'my';
    return normalizeHandle(`${prefix}${slicedBody}${suffix}`).replace(/-/g, '_');
  };

  const candidates = [
    trimTo24('', core, '_atelier'),
    trimTo24('maison_', core, ''),
    trimTo24('', core, '_studio'),
    trimTo24('atelier_', core, ''),
    trimTo24('', core, '_lab'),
    trimTo24('', core, '_official'),
  ];

  const unique: string[] = [];
  for (const c of candidates) {
    if (c !== cleaned && !unique.includes(c) && validateHandle(c).valid) {
      unique.push(c);
    }
  }
  return unique;
}
