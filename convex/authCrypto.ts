// Pure Web Crypto helpers compatible with Convex's default V8 runtime

const RESERVED_HANDLES = new Set([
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
  'status',
  'blog',
  'about',
  'look',
  'looks',
  'designer',
  'designers',
  'atelier',
  'runway',
  'embed',
  'fashiontalk',
  'studio',
  'studios',
  'fit',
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
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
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
