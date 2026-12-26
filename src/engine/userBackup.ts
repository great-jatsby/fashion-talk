import { FashionDesign, UserFitProfile } from '../types/fashion';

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
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `fashion-talk-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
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
