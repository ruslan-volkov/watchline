import type { MediaType } from '@watchline/domain';

/** Every query key for what the Catalogue says about one Media, under `mediaKeys.all`. */
export const mediaKeys = {
  all: ['media'] as const,
  /** Prefix of every Media's details. */
  details: () => [...mediaKeys.all, 'details'] as const,
  /** One Media's details: its Seasons and Episodes, for a Series. */
  detail: (mediaType: MediaType, tmdbId: number) =>
    [...mediaKeys.details(), mediaType, tmdbId] as const,
  /** A Series' own status (Running, Ended, …), without its Episodes. */
  showStatus: (tmdbId: number) => [...mediaKeys.all, 'show_status', tmdbId] as const,
  /** The TVDB id the Catalogue maps a Series to, for Sonarr. */
  tvdbId: (tmdbId: number) => [...mediaKeys.all, 'tvdb_id', tmdbId] as const,
};
