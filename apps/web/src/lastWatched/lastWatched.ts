import type { EntryChange } from '@watchline/client';
import type { MediaType } from '@watchline/domain';

export interface LastWatchedQuestion {
  id: number;
  tmdbId: number;
  title: string;
}

export interface AskedMedia {
  mediaType: MediaType;
  tmdbId: number;
  title: string;
}

export interface LastWatched {
  ask(change: EntryChange, media: AskedMedia): void;
  close(): void;
  getState(): LastWatchedQuestion | null;
  subscribe(listener: () => void): () => void;
}

const becameWatchingUnmarked = (change: EntryChange) =>
  change.entry.status === 'watching' &&
  change.previousStatus !== 'watching' &&
  change.marks.length === 0;

export function createLastWatched(): LastWatched {
  let question: LastWatchedQuestion | null = null;
  let nextId = 1;
  const listeners = new Set<() => void>();

  function set(next: LastWatchedQuestion | null) {
    question = next;
    for (const listener of listeners) listener();
  }

  return {
    ask(change, { mediaType, tmdbId, title }) {
      if (mediaType !== 'tv' || !becameWatchingUnmarked(change)) return;
      set({ id: nextId++, tmdbId, title });
    },
    close() {
      if (question) set(null);
    },
    getState: () => question,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const lastWatched = createLastWatched();
