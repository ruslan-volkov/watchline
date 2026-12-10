import type { CopyEpisode, SeriesCopy } from './mediaCopy';

/** A Mark, by the Episode it is on. */
export interface MarkRef {
  seasonNumber: number;
  episodeNumber: number;
}

export interface SeriesProgress {
  /** Marked Episodes among the numbered ones the copy lists. */
  watched: number;
  /** Numbered Episodes the copy lists; Specials never count. */
  total: number;
  /** The first unwatched Episode after the furthest one Marked, Aired or not. */
  nextEpisode: CopyEpisode | null;
  /** Aired numbered Episodes not yet Marked, skipped ones included. */
  airedUnwatched: number;
  /** Whether an Episode's Air Date is today or earlier. No Air Date means not Aired. */
  isAired(episode: { airDate: string | null }): boolean;
  /**
   * Whether the Series owes the user a date: its Next Episode has no Air Date, or they are
   * caught up on a Series that is still Running or Unreleased (« Suite non datée »).
   */
  awaitingDate: boolean;
  /**
   * The Season the detail screen opens on: the one holding the Next Episode, where the user
   * left off. With nothing counted Marked yet, the first Season with an Aired Episode not
   * Marked. null (every Season closed) when nothing is left, or nothing has Aired.
   */
  defaultSeason: number | null;
  /**
   * The Aired numbered Episodes before `episode` the user hasn't Marked, in order: what a
   * Cascade would add. Empty for a Special, which is never part of a Cascade.
   */
  earlierUnwatched(episode: MarkRef): CopyEpisode[];
  /** One Season's Aired Episodes, and those not yet Marked: what marking the whole Season
   *  covers. Season 0 is the Specials. Both empty for a Season the copy doesn't list. */
  season(seasonNumber: number): { aired: CopyEpisode[]; airedUnwatched: CopyEpisode[] };
}

const key = (e: MarkRef) => `${e.seasonNumber}-${e.episodeNumber}`;

const byNumber = (a: MarkRef, b: MarkRef) =>
  a.seasonNumber - b.seasonNumber || a.episodeNumber - b.episodeNumber;

/** What a user's Marks on a Series add up to, against the copy, on `today` (YYYY-MM-DD). */
export function seriesProgress(
  series: SeriesCopy,
  marks: readonly MarkRef[],
  today: string,
): SeriesProgress {
  // Only numbered Episodes the copy lists count; Specials and Marks on Episodes it no
  // longer lists are left out of everything below.
  const numbered = series.seasons
    .filter((s) => !s.isSpecial)
    .flatMap((s) => s.episodes)
    .sort(byNumber);
  const marked = new Set(marks.map(key));
  const isWatched = (e: MarkRef) => marked.has(key(e));

  // ISO dates compare as strings.
  const isAired = (e: { airDate: string | null }) => e.airDate !== null && e.airDate <= today;

  const furthest = numbered.findLastIndex(isWatched);
  const nextEpisode = numbered[furthest + 1] ?? null;
  return {
    watched: numbered.filter(isWatched).length,
    total: numbered.length,
    nextEpisode,
    airedUnwatched: numbered.filter((e) => isAired(e) && !isWatched(e)).length,
    isAired,
    awaitingDate: nextEpisode
      ? nextEpisode.airDate === null
      : series.run === 'running' || series.run === 'unreleased',
    defaultSeason:
      furthest >= 0
        ? (nextEpisode?.seasonNumber ?? null)
        : (numbered.find((e) => isAired(e) && !isWatched(e))?.seasonNumber ?? null),
    // Nothing numbered sorts before a Special (Season 0), so tapping one asks nothing.
    earlierUnwatched: (episode) =>
      numbered.filter((e) => byNumber(e, episode) < 0 && isAired(e) && !isWatched(e)),
    season: (seasonNumber) => {
      const listed = series.seasons.find((s) => s.seasonNumber === seasonNumber);
      const aired = (listed?.episodes ?? []).filter(isAired).sort(byNumber);
      return { aired, airedUnwatched: aired.filter((e) => !isWatched(e)) };
    },
  };
}

/** Series Progress as the details screen states it, as a code and its values: the Next
 *  Episode or up to date, with the counts. Each app words it in the User's Language
 *  (`progress.<kind>` and `progress.counts` in @watchline/i18n). */
export type SeriesProgressLine =
  | { kind: 'next'; season: number; episode: number; watched: number; total: number }
  | { kind: 'upToDate'; watched: number; total: number };

export function seriesProgressLine({
  nextEpisode,
  watched,
  total,
}: Pick<SeriesProgress, 'nextEpisode' | 'watched' | 'total'>): SeriesProgressLine {
  if (!nextEpisode) return { kind: 'upToDate', watched, total };
  const { seasonNumber: season, episodeNumber: episode } = nextEpisode;
  return { kind: 'next', season, episode, watched, total };
}
