import type { MediaRow, WatchEntryRow } from './entry';

export type CountedEntry = Pick<WatchEntryRow, 'status' | 'rating'> & {
  media: Pick<MediaRow, 'media_type'>;
};

export interface LibraryCounters {
  episodes: number;
  series: number;
  movies: number;
  averageRating: number | null;
}

export function libraryCounters(
  entries: readonly CountedEntry[],
  marks: readonly unknown[],
): LibraryCounters {
  const completed = entries.filter((e) => e.status === 'completed');
  const ratings = completed.flatMap((e) => (e.rating == null ? [] : [e.rating]));
  return {
    episodes: marks.length,
    series: completed.filter((e) => e.media.media_type === 'tv').length,
    movies: completed.filter((e) => e.media.media_type === 'movie').length,
    averageRating: ratings.length ? ratings.reduce((sum, r) => sum + r, 0) / ratings.length : null,
  };
}
