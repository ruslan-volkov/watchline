import type { TimelineItem } from '@watchline/domain';

let n = 0;

export const movie = (title: string, date: string | null): TimelineItem => {
  n += 1;
  return {
    entryId: `entry-${n}`,
    mediaId: `media-${n}`,
    tmdbId: n,
    mediaType: 'movie',
    title,
    posterPath: null,
    backdropPath: null,
    kind: 'release',
    date,
    episode: null,
  };
};
