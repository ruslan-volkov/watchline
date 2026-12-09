import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';

/** A Remove waiting on its toast: the Media whose entry it erases, and how to send it. */
interface Held {
  mediaId: string;
  send: () => void;
}

const NOTHING_HIDDEN: ReadonlySet<string> = new Set();

/**
 * The Removes the user has asked for but the database hasn't done yet, for one QueryClient.
 * The entry of a Media in `hidden` is left out of every list. At most one Remove is held
 * back at a time; the next one sends it.
 */
export interface PendingRemoval {
  /** Holds back the Remove of `mediaId`, sending the one held before it. */
  hold(mediaId: string, send: () => void): void;
  /** Lets go of the held Remove of `mediaId` without sending it, so its entry shows again. */
  cancel(mediaId: string): void;
  /** Sends the held Remove of `mediaId`; its entry stays hidden until `settled`. */
  send(mediaId: string): void;
  /** The Remove of `mediaId` has finished, done or refused. */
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
  const release = (mediaId: string): Held | null => {
    if (held?.mediaId !== mediaId) return null;
    const released = held;
    held = null;
    return released;
  };

  return {
    hold(mediaId, send) {
      const before = held;
      held = { mediaId, send };
      setHidden(new Set(hidden).add(mediaId));
      if (before && before.mediaId !== mediaId) before.send();
    },
    cancel(mediaId) {
      if (release(mediaId)) show(mediaId);
    },
    send(mediaId) {
      release(mediaId)?.send();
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

/** The Media whose entries a pending Remove hides from the lists, kept up to date. */
export function useHiddenMedia(): ReadonlySet<string> {
  const pending = pendingRemoval(useQueryClient());
  return useSyncExternalStore(pending.subscribe, pending.hidden, pending.hidden);
}
