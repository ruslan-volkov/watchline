import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import { useCallback, useSyncExternalStore } from 'react';

/** A Remove waiting on its toast: the Media whose entry it erases, and how to send it. */
interface Held {
  mediaId: string;
  send: () => void;
}

const NOTHING_HIDDEN: ReadonlySet<string> = new Set();

/** One held Remove: `cancel` lets go of it, `send` sends it. Once it is no longer the held
 *  Remove (cancelled, sent, or replaced by the next one), both do nothing. */
export interface HeldRemoval {
  cancel(): void;
  send(): void;
}

/**
 * The Removes the user has asked for but the database hasn't done yet, for one QueryClient.
 * The entry of a Media in `hidden` is left out of every list. At most one Remove is held
 * back at a time; the next one sends it.
 */
export interface PendingRemoval {
  /** Holds back the Remove of `mediaId`, sending the one held before it. */
  hold(mediaId: string, send: () => void): HeldRemoval;
  /** Lets go of the held Remove of `mediaId`, if any, without sending it, so its entry
   *  shows again. */
  cancel(mediaId: string): void;
  /** The Remove of `mediaId` has finished, done or refused: its entry is no longer hidden. */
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
      const mine: Held = { mediaId, send };
      held = mine;
      setHidden(new Set(hidden).add(mediaId));
      if (before && before.mediaId !== mediaId) before.send();
      return {
        cancel: () => {
          if (release(mine)) show(mediaId);
        },
        send: () => release(mine)?.send(),
      };
    },
    cancel(mediaId) {
      if (held?.mediaId === mediaId && release(held)) show(mediaId);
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

/** The pending Removes of the app whose cache is `qc`. */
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
