export function isFresh(syncedAt: string | null, maxAgeHours: number, now: Date): boolean {
  return syncedAt !== null && now.getTime() - new Date(syncedAt).getTime() < maxAgeHours * 3600_000;
}
