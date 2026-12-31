import type { MediaType } from '@watchline/domain';

export const mediaKeys = {
  all: ['media'] as const,
  details: () => [...mediaKeys.all, 'details'] as const,
  detail: (mediaType: MediaType, tmdbId: number) =>
    [...mediaKeys.details(), mediaType, tmdbId] as const,
  similar: (mediaType: MediaType, tmdbId: number) =>
    [...mediaKeys.all, 'similar', mediaType, tmdbId] as const,
  showStatus: (tmdbId: number) => [...mediaKeys.all, 'show_status', tmdbId] as const,
  tvdbId: (tmdbId: number) => [...mediaKeys.all, 'tvdb_id', tmdbId] as const,
};
