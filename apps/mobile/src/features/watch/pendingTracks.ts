export type PendingTracks = ReadonlyMap<string, 'sent' | 'confirmed'>;

export type RowState = 'untracked' | 'pending' | 'tracked';

export interface TrackedKeys {
  has(key: string): boolean;
}

export const noPendingTracks: PendingTracks = new Map();

export function trackStarted(pending: PendingTracks, key: string): PendingTracks {
  return new Map(pending).set(key, 'sent');
}

export function trackConfirmed(pending: PendingTracks, key: string): PendingTracks {
  if (!pending.has(key)) return pending;
  return new Map(pending).set(key, 'confirmed');
}

export function trackFailed(pending: PendingTracks, key: string): PendingTracks {
  if (!pending.has(key)) return pending;
  const next = new Map(pending);
  next.delete(key);
  return next;
}

export function withoutShown(pending: PendingTracks, tracked: TrackedKeys): PendingTracks {
  const shown = [...pending].filter(([key, phase]) => phase === 'confirmed' && tracked.has(key));
  if (shown.length === 0) return pending;
  const next = new Map(pending);
  for (const [key] of shown) next.delete(key);
  return next;
}

export function rowState(pending: PendingTracks, key: string, tracked: TrackedKeys): RowState {
  const phase = pending.get(key);
  if (phase === 'sent') return 'pending';
  if (tracked.has(key)) return 'tracked';
  return phase === 'confirmed' ? 'pending' : 'untracked';
}
