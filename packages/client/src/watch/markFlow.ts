import {
  type CopyEpisode,
  cascadeUndo,
  EntryError,
  type MarkRef,
  type SeriesProgress,
  type WatchStatus,
} from '@watchline/domain';

import type { EntryChange } from './api';

export type MarkTap =
  | { kind: 'unmark' }
  | { kind: 'mark' }
  | { kind: 'ask'; earlier: number }
  | { kind: 'unaired' };

export interface MarkResult {
  change: EntryChange;
  episodes: MarkRef[];
  undo(): Promise<void>;
}

export interface MarkFlowSource {
  progress: SeriesProgress | null;
  isMarked(episode: MarkRef): boolean;
  markEpisodes(episodes: MarkRef[], mode: 'manual' | 'cascade'): Promise<EntryChange>;
  unmarkEpisodes(episodes: MarkRef[]): Promise<EntryChange>;
  setStatus(status: WatchStatus): Promise<EntryChange>;
  removeEntry(mediaId: string): Promise<unknown>;
}

export type MarkFlow = ReturnType<typeof createMarkFlow>;

export function createMarkFlow(source: MarkFlowSource) {
  const { progress } = source;
  const isAired = (episode: CopyEpisode) => progress?.isAired(episode) ?? false;
  const season = (seasonNumber: number) =>
    progress?.season(seasonNumber) ?? { aired: [], airedUnwatched: [] };

  const earlierOf = (episode: CopyEpisode, options: { withEarlier?: boolean }) =>
    options.withEarlier ? (progress?.earlierUnwatched(episode) ?? []) : [];
  const earlierThanSeason = (seasonNumber: number) =>
    progress?.earlierUnwatched({ seasonNumber, episodeNumber: 0 }) ?? [];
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
    completesSeason: (episode: CopyEpisode, options: { withEarlier?: boolean } = {}) =>
      completes([...earlierOf(episode, options), episode]),
    seasonCompletes: (seasonNumber: number) => completes(season(seasonNumber).airedUnwatched),
    unmark: (episode: MarkRef) => source.unmarkEpisodes([episode]),
    markSeason: (seasonNumber: number) =>
      source.markEpisodes(season(seasonNumber).airedUnwatched, 'manual'),
    earlierThanSeason: (seasonNumber: number) => earlierThanSeason(seasonNumber).length,
    async markSeasonWithEarlier(seasonNumber: number): Promise<MarkResult> {
      const episodes = [...earlierThanSeason(seasonNumber), ...season(seasonNumber).airedUnwatched];
      const change = await source.markEpisodes(episodes, 'cascade');
      return { change, episodes, undo: () => undo(episodes, change) };
    },
    unmarkSeason: (seasonNumber: number) => source.unmarkEpisodes(season(seasonNumber).aired),
  };
}

export function useMarkFlow(media: MarkFlowSource): MarkFlow {
  return createMarkFlow(media);
}
