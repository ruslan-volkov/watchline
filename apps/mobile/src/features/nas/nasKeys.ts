/**
 * Every query key for what the NAS reports, under `nasKeys.all`. All of it
 * comes from the configured addresses, so changing them drops `all`.
 */
export const nasKeys = {
  all: ['nas'] as const,
  movie: (tmdbId: number) => [...nasKeys.all, 'movie', tmdbId] as const,
  series: (tvdbId: number | null) => [...nasKeys.all, 'series', tvdbId] as const,
};
