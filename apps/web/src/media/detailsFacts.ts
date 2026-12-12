import type { MediaDetails } from '@watchline/domain';

import { releaseYear } from '../search/resultLine';

export interface DetailsFacts {
  kind: 'movie' | 'series';
  year: string | null;
  runtime: { hours: number; minutes: number } | null;
  seasons: number | null;
}

export function detailsFacts(details: MediaDetails, seasonCount: number): DetailsFacts {
  const minutes = details.mediaType === 'movie' ? (details.runtimeMinutes ?? 0) : 0;
  return {
    kind: details.mediaType === 'tv' ? 'series' : 'movie',
    year: releaseYear(details.releaseDate),
    runtime: minutes > 0 ? { hours: Math.floor(minutes / 60), minutes: minutes % 60 } : null,
    seasons: details.mediaType === 'tv' && seasonCount > 0 ? seasonCount : null,
  };
}
