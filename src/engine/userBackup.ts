import { BodyBuild, FashionDesign, FitPreference, HeightUnit, UserFitProfile } from '../types/fashion';
import { triggerBlobDownload } from './nativeShare';

const VALID_BUILDS = new Set<BodyBuild>(['petite', 'balanced', 'broad', 'curvy', 'tall']);
const VALID_UNITS = new Set<HeightUnit>(['cm', 'ft']);
const VALID_PREFS = new Set<FitPreference>(['tailored', 'relaxed', 'oversized']);
const VALID_USUAL_SIZES = new Set<NonNullable<UserFitProfile['usualSize']>>([
  'XS',
  'S',
  'M',
  'L',
  'XL',
]);

export interface SanitizedUserBackup {
  userDesigns: FashionDesign[];
  likes: string[];
  fitProfile: UserFitProfile | null;
}

/**
 * Pure, total backup payload sanitizer (`Bug B90` / `C75` fix):
 * Prevents malformed, hand-edited, or corrupted `.json` backup files from injecting `NaN`/infinite
 * heights, out-of-range `[145, 205]` cm values, invalid `usualSize` / `build` enums, or non-string likes.
 */
export function sanitizeUserBackupPayload(
  raw: unknown,
  fallbackProfile: UserFitProfile,
): SanitizedUserBackup {
  if (!raw || typeof raw !== 'object') {
    return { userDesigns: [], likes: [], fitProfile: null };
  }
  const obj = raw as Record<string, unknown>;

  const rawDesigns = Array.isArray(obj.userDesigns) ? obj.userDesigns : [];
  const seenIds = new Set<string>();
  const userDesigns: FashionDesign[] = [];
  for (const item of rawDesigns.slice(0, 200)) {
    if (!item || typeof item !== 'object') continue;
    const d = item as Partial<FashionDesign>;
    if (typeof d.id !== 'string' || !d.id.trim() || seenIds.has(d.id)) continue;
    if (!d.dna || typeof d.dna !== 'object') continue;
    if (typeof d.title !== 'string' && typeof d.titleEn !== 'string') continue;
    seenIds.add(d.id);
    userDesigns.push(d as FashionDesign);
  }

  const rawLikes = Array.isArray(obj.likes) ? obj.likes : [];
  const likeSet = new Set<string>();
  for (const entry of rawLikes.slice(0, 500)) {
    if (typeof entry !== 'string') continue;
    const clean = entry.trim().slice(0, 120);
    if (clean) likeSet.add(clean);
  }

  let fitProfile: UserFitProfile | null = null;
  if (obj.fitProfile && typeof obj.fitProfile === 'object') {
    const fp = obj.fitProfile as Partial<UserFitProfile>;
    const rawH = Number(fp.heightCm);
    const heightCm = Number.isFinite(rawH)
      ? Math.min(205, Math.max(145, Math.round(rawH)))
      : fallbackProfile.heightCm;
    const unit: HeightUnit =
      fp.unit && VALID_UNITS.has(fp.unit) ? fp.unit : fallbackProfile.unit;
    const build: BodyBuild =
      fp.build && VALID_BUILDS.has(fp.build) ? fp.build : fallbackProfile.build;
    const fitPref: FitPreference =
      fp.fitPref && VALID_PREFS.has(fp.fitPref) ? fp.fitPref : fallbackProfile.fitPref;
    const usualSize =
      fp.usualSize && VALID_USUAL_SIZES.has(fp.usualSize)
        ? fp.usualSize
        : undefined;
    fitProfile = {
      heightCm,
      unit,
      build,
      fitPref,
      ...(usualSize ? { usualSize } : {}),
    };
  }

  return {
    userDesigns,
    likes: Array.from(likeSet),
    fitProfile,
  };
}

export function triggerUserBackupDownload(
  fitProfile: UserFitProfile,
  likedIds: Set<string>,
  userDesigns: FashionDesign[],
): void {
  const payload = {
    schema: 'fashion-talk/user-backup/v1',
    exportedAt: new Date().toISOString(),
    fitProfile,
    likes: Array.from(likedIds),
    userDesigns,
  };
  triggerBlobDownload(
    JSON.stringify(payload, null, 2),
    'application/json;charset=utf-8',
    `fashion-talk-backup-${new Date().toISOString().slice(0, 10)}.json`,
  );
}

export async function readUserBackupFile(
  file: File,
  fallbackProfile: UserFitProfile,
): Promise<SanitizedUserBackup> {
  const text = await file.text();
  const parsed: unknown = JSON.parse(text || '{}');
  return sanitizeUserBackupPayload(parsed, fallbackProfile);
}
