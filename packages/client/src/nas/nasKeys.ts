export const nasKeys = {
  all: ['nas'] as const,
  movie: (tmdbId: number) => [...nasKeys.all, 'movie', tmdbId] as const,
  series: (tvdbId: number | null) => [...nasKeys.all, 'series', tvdbId] as const,
};
