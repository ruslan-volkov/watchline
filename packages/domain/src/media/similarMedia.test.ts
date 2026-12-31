import { type MediaSummary, similarMedia } from '@watchline/domain';

const title = (tmdbId: number, mediaType: MediaSummary['mediaType'] = 'movie'): MediaSummary => ({
  tmdbId,
  mediaType,
  title: `Title ${tmdbId}`,
  posterPath: null,
  releaseDate: null,
});

const trackedAmong =
  (...keys: string[]) =>
  (ref: { mediaType: string; tmdbId: number }) =>
    keys.includes(`${ref.mediaType}-${ref.tmdbId}`);

const ids = (list: MediaSummary[]) => list.map((m) => m.tmdbId);

describe('the order of Similar Media', () => {
  it('keeps the Catalogue’s order when none is tracked', () => {
    expect(ids(similarMedia([title(3), title(1), title(2)], trackedAmong()))).toEqual([3, 1, 2]);
  });

  it('puts the untracked titles first, then the tracked ones, each in the Catalogue’s order', () => {
    const list = [title(1), title(2), title(3), title(4), title(5)];
    expect(ids(similarMedia(list, trackedAmong('movie-1', 'movie-4')))).toEqual([2, 3, 5, 1, 4]);
  });

  it('keeps the Catalogue’s order when every one is tracked', () => {
    const list = [title(9), title(8)];
    expect(ids(similarMedia(list, trackedAmong('movie-9', 'movie-8')))).toEqual([9, 8]);
  });

  it('tells a Movie from a Series with the same TMDB id', () => {
    const list = [title(7, 'tv'), title(7, 'movie')];
    expect(similarMedia(list, trackedAmong('tv-7'))).toEqual([title(7, 'movie'), title(7, 'tv')]);
  });

  it('shows nothing for an empty list', () => {
    expect(similarMedia([], trackedAmong('movie-1'))).toEqual([]);
  });
});
