import { FashionDesign, UserFitProfile } from '../types/fashion';
import { triggerBlobDownload } from './nativeShare';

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

export async function readUserBackupFile(file: File): Promise<{
  userDesigns?: FashionDesign[];
  likes?: string[];
  fitProfile?: Partial<UserFitProfile>;
}> {
  const text = await file.text();
  return JSON.parse(text || '{}') as {
    userDesigns?: FashionDesign[];
    likes?: string[];
    fitProfile?: Partial<UserFitProfile>;
  };
}
