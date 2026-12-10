/**
 * The Tracks a screen has sent and not yet shown, keyed by the result row's key. A Track
 * is `sent` until the server answers, then `confirmed` until the entries list holds its
 * Watch Entry: the Status badge, not the server's reply, ends the spinner.
 */
export type PendingTracks = ReadonlyMap<string, 'sent' | 'confirmed'>;

/** What a result row shows in place of its "+". */
export type RowState = 'untracked' | 'pending' | 'tracked';

/** The keys the entries list holds a Watch Entry for: a Set, or the screen's Map of them. */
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

/** Forgets the confirmed Tracks whose badge now shows. The same value when none does. */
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
