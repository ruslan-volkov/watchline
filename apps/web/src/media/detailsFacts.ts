import type { MediaDetails } from '@watchline/domain';

import { releaseYear } from '../search/resultLine';

/** What the line under a Media's title says, before it is worded in the User's Language. */
export interface DetailsFacts {
  kind: 'movie' | 'series';
  /** The year of its Release Date or Premiere. */
  year: string | null;
  /** A Movie's Run time. */
  runtime: { hours: number; minutes: number } | null;
  /** A Series' numbered Seasons. */
  seasons: number | null;
}

/** The facts under a Media's title: Movie or Series, its year, a Movie's runtime and a
 *  Series' count of numbered Seasons (`seasonCount`, from the copy). */
export function detailsFacts(details: MediaDetails, seasonCount: number): DetailsFacts {
  const minutes = details.mediaType === 'movie' ? (details.runtimeMinutes ?? 0) : 0;
  return {
    kind: details.mediaType === 'tv' ? 'series' : 'movie',
    year: releaseYear(details.releaseDate),
    runtime: minutes > 0 ? { hours: Math.floor(minutes / 60), minutes: minutes % 60 } : null,
    seasons: details.mediaType === 'tv' && seasonCount > 0 ? seasonCount : null,
  };
}
