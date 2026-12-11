import {
  type CopyEpisode,
  cascadeUndo,
  EntryError,
  type MarkRef,
  type SeriesProgress,
  type WatchStatus,
} from '@watchline/domain';

import type { EntryChange } from './api';

/**
 * What a tap on an Episode means: Unmark it, Mark it, or ask first whether to Mark the
 * `earlier` unwatched Aired Episodes with it (a Cascade). An Episode that hasn't Aired and
 * isn't Marked can't be Marked. Each app words and draws the question itself.
 */
export type MarkTap =
  | { kind: 'unmark' }
  | { kind: 'mark' }
  | { kind: 'ask'; earlier: number }
  | { kind: 'unaired' };

/** What a Mark returns: the change, the Episodes it Marked, and how to take it back. */
export interface MarkResult {
  change: EntryChange;
  /** The Episode tapped, after the earlier ones when it was a Cascade. */
  episodes: MarkRef[];
  /**
   * Takes the Mark back and puts back the Status from before it (`cascadeUndo`): Removes
   * an entry the Mark created, and leaves a Series that was Completed as the Unmark left it.
   */
  undo(): Promise<void>;
}

/** The Series' current Marks and the writes on them: what `useMedia` gives. */
export interface MarkFlowSource {
  /** The Series' Progress against its copy; null before the copy exists. */
  progress: SeriesProgress | null;
  isMarked(episode: MarkRef): boolean;
  markEpisodes(episodes: MarkRef[], mode: 'manual' | 'cascade'): Promise<EntryChange>;
  unmarkEpisodes(episodes: MarkRef[]): Promise<EntryChange>;
  setStatus(status: WatchStatus): Promise<EntryChange>;
  removeEntry(mediaId: string): Promise<unknown>;
}

export type MarkFlow = ReturnType<typeof createMarkFlow>;

/** The Mark / Unmark / Cascade flow on one Series, without React: see `useMarkFlow`. */
export function createMarkFlow(source: MarkFlowSource) {
  const { progress } = source;
  const isAired = (episode: CopyEpisode) => progress?.isAired(episode) ?? false;
  const season = (seasonNumber: number) =>
    progress?.season(seasonNumber) ?? { aired: [], airedUnwatched: [] };

  const earlierOf = (episode: CopyEpisode, options: { withEarlier?: boolean }) =>
    options.withEarlier ? (progress?.earlierUnwatched(episode) ?? []) : [];
  const completes = (episodes: readonly MarkRef[]) =>
    (progress?.completesSeason(episodes) ?? null) !== null;

  const undo = async (episodes: MarkRef[], marked: EntryChange) => {
    const plan = cascadeUndo(marked.previousStatus);
    if (plan.remove) {
      await source.removeEntry(marked.entry.media_id);
      return;
    }
    const after = await source.unmarkEpisodes(episodes);
    if (plan.restore !== null && plan.restore !== after.entry.status) {
      await source.setStatus(plan.restore);
    }
  };

  return {
    tap(episode: CopyEpisode): MarkTap {
      if (source.isMarked(episode)) return { kind: 'unmark' };
      if (!isAired(episode)) return { kind: 'unaired' };
      const earlier = progress?.earlierUnwatched(episode).length ?? 0;
      return earlier === 0 ? { kind: 'mark' } : { kind: 'ask', earlier };
    },
    /**
     * Marks an Episode, and with `withEarlier` every earlier Aired one not yet Marked (a
     * Cascade). On an untracked Series this tracks it as Watching. Rejects with an
     * EntryError when the database refuses, or not_aired for an Episode that hasn't Aired.
     */
    async mark(episode: CopyEpisode, options: { withEarlier?: boolean } = {}): Promise<MarkResult> {
      if (!isAired(episode)) {
        const { seasonNumber, episodeNumber } = episode;
        throw new EntryError('not_aired', [{ seasonNumber, episodeNumber }]);
      }
      const earlier = earlierOf(episode, options);
      const episodes = [...earlier, episode];
      const change = await source.markEpisodes(episodes, earlier.length > 0 ? 'cascade' : 'manual');
      return { change, episodes, undo: () => undo(episodes, change) };
    },
    /**
     * Whether `mark(episode, options)` makes a numbered Season fully Marked
     * (SeriesProgress.completesSeason). Asked before the Mark is sent, so the screen can
     * play the Season confetti on tap.
     */
    completesSeason: (episode: CopyEpisode, options: { withEarlier?: boolean } = {}) =>
      completes([...earlierOf(episode, options), episode]),
    /** Whether `markSeason(seasonNumber)` makes that Season fully Marked. */
    seasonCompletes: (seasonNumber: number) => completes(season(seasonNumber).airedUnwatched),
    /** Takes back the Mark on one Episode. */
    unmark: (episode: MarkRef) => source.unmarkEpisodes([episode]),
    /** Marks every Aired Episode of a Season not yet Marked. Not a Cascade: nothing asked. */
    markSeason: (seasonNumber: number) =>
      source.markEpisodes(season(seasonNumber).airedUnwatched, 'manual'),
    /** Takes back the Marks on every Aired Episode of a Season. */
    unmarkSeason: (seasonNumber: number) => source.unmarkEpisodes(season(seasonNumber).aired),
  };
}

/** The Mark / Unmark / Cascade flow on the Series `useMedia` returned. */
export function useMarkFlow(media: MarkFlowSource): MarkFlow {
  return createMarkFlow(media);
}
