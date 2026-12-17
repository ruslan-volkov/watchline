export type DownloadState = 'onNas' | 'queued';

export function downloadLabel(state: DownloadState): string {
  return state === 'onNas' ? 'Sur le NAS' : 'queued';
}

export function progressLabel(watched: number, total: number): string {
  const label = `Terminé · ${watched}/${total}`;
  return label;
}

export const releaseLabel = (date: string | null) => (date ? date : 'Date non annoncée');
