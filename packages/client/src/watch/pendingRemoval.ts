import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import { useCallback, useSyncExternalStore } from 'react';

interface Held {
  mediaId: string;
  send: () => void;
  cancelled: (() => void) | null;
}

const NOTHING_HIDDEN: ReadonlySet<string> = new Set();

export interface HeldRemoval {
  cancel(): void;
  send(): void;
  whenCancelled(listener: () => void): void;
}

export interface PendingRemoval {
  hold(mediaId: string, send: () => void): HeldRemoval;
  cancel(mediaId: string): void;
  settled(mediaId: string): void;
  hidden(): ReadonlySet<string>;
  subscribe(listener: () => void): () => void;
}

function createPendingRemoval(): PendingRemoval {
  let held: Held | null = null;
  let hidden = NOTHING_HIDDEN;
  const listeners = new Set<() => void>();

  const setHidden = (next: ReadonlySet<string>) => {
    hidden = next;
    for (const listener of listeners) listener();
  };
  const show = (mediaId: string) => {
    if (!hidden.has(mediaId)) return;
    const next = new Set(hidden);
    next.delete(mediaId);
    setHidden(next.size ? next : NOTHING_HIDDEN);
  };
  const release = (which: Held | null): Held | null => {
    if (!which || held !== which) return null;
    held = null;
    return which;
  };

  return {
    hold(mediaId, send) {
      const before = held;
      const mine: Held = { mediaId, send, cancelled: null };
      held = mine;
      setHidden(new Set(hidden).add(mediaId));
      if (before && before.mediaId !== mediaId) before.send();
      return {
        cancel: () => {
          if (release(mine)) show(mediaId);
        },
        send: () => release(mine)?.send(),
        whenCancelled: (listener) => {
          mine.cancelled = listener;
        },
      };
    },
    cancel(mediaId) {
      if (held?.mediaId !== mediaId) return;
      const cancelled = release(held);
      if (!cancelled) return;
      show(mediaId);
      cancelled.cancelled?.();
    },
    settled: show,
    hidden: () => hidden,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

const byQueryClient = new WeakMap<QueryClient, PendingRemoval>();

export function pendingRemoval(qc: QueryClient): PendingRemoval {
  let pending = byQueryClient.get(qc);
  if (!pending) {
    pending = createPendingRemoval();
    byQueryClient.set(qc, pending);
  }
  return pending;
}

/**
 * A list query's `select` that leaves out the items of a Media whose Remove waits on its
 * Undo toast, kept up to date. `mediaIdOf` must not change between renders.
 */
export function useWithoutHiddenMedia<T>(mediaIdOf: (item: T) => string): (items: T[]) => T[] {
  const pending = pendingRemoval(useQueryClient());
  const hidden = useSyncExternalStore(pending.subscribe, pending.hidden, pending.hidden);
  return useCallback(
    (items: T[]) => (hidden.size ? items.filter((item) => !hidden.has(mediaIdOf(item))) : items),
    [hidden, mediaIdOf],
  );
}
