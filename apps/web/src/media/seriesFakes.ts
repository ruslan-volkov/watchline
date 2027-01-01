import type { CopyEpisode, CopySeason } from '@watchline/domain';

const SHOW = 'Tide';

export const episode = (
  seasonNumber: number,
  episodeNumber: number,
  airDate: string | null = '2026-01-01',
): CopyEpisode => ({
  seasonNumber,
  episodeNumber,
  title: `${SHOW} ${seasonNumber}.${episodeNumber}`,
  airDate,
});

export const season = (seasonNumber: number, episodes: CopyEpisode[]): CopySeason => ({
  seasonNumber,
  name: seasonNumber === 0 ? 'Specials' : `Season ${seasonNumber}`,
  isSpecial: seasonNumber === 0,
  episodes,
});
