import { mediaHref, releaseYear, trackedByMedia } from './resultLine';

describe('releaseYear', () => {
  it('gives the year of a Release Date or Premiere', () => {
    expect(releaseYear('2021-09-15')).toBe('2021');
  });

  it('gives nothing for a Media with no date yet', () => {
    expect(releaseYear(null)).toBeNull();
    expect(releaseYear('')).toBeNull();
  });
});

describe('mediaHref', () => {
  it('opens a result on its details page', () => {
    expect(mediaHref({ mediaType: 'tv', tmdbId: 136315 })).toEqual({
      to: '/media/$type/$tmdbId',
      params: { type: 'tv', tmdbId: '136315' },
    });
  });
});

describe('trackedByMedia', () => {
  const entry = (mediaType: 'movie' | 'tv', tmdbId: number, status: string, mediaId: string) => ({
    media_id: mediaId,
    status,
    media: { media_type: mediaType, tmdb_id: tmdbId },
  });

  it('finds the User’s Status on a result they track, by its type and Catalogue id', () => {
    const tracked = trackedByMedia([
      entry('tv', 1, 'watching', 'm-series'),
      entry('movie', 1, 'completed', 'm-movie'),
    ] as never);

    expect(tracked.get({ mediaType: 'tv', tmdbId: 1 })).toEqual({
      mediaId: 'm-series',
      status: 'watching',
    });
    expect(tracked.get({ mediaType: 'movie', tmdbId: 1 })).toEqual({
      mediaId: 'm-movie',
      status: 'completed',
    });
  });

  it('finds nothing on a result the User does not track, or before their lists load', () => {
    expect(trackedByMedia([]).get({ mediaType: 'tv', tmdbId: 2 })).toBeUndefined();
    expect(trackedByMedia(undefined).get({ mediaType: 'tv', tmdbId: 2 })).toBeUndefined();
  });
});
