import type { MediaDetails } from '@watchline/domain';

import { detailsFacts } from './detailsFacts';

const details = (overrides: Partial<MediaDetails>): MediaDetails => ({
  tmdbId: 1,
  mediaType: 'movie',
  title: 'Comet',
  posterPath: null,
  releaseDate: '2026-04-14',
  overview: '',
  ...overrides,
});

describe('detailsFacts: the line under a Media’s title', () => {
  it('gives a Movie its year and its runtime in hours and minutes', () => {
    expect(detailsFacts(details({ runtimeMinutes: 135 }), 0)).toEqual({
      kind: 'movie',
      year: '2026',
      runtime: { hours: 2, minutes: 15 },
      seasons: null,
    });
  });

  it('gives a short Movie its minutes alone', () => {
    expect(detailsFacts(details({ runtimeMinutes: 48 }), 0).runtime).toEqual({
      hours: 0,
      minutes: 48,
    });
  });

  it('leaves out what the Catalogue doesn’t know', () => {
    expect(detailsFacts(details({ releaseDate: null, runtimeMinutes: null }), 0)).toEqual({
      kind: 'movie',
      year: null,
      runtime: null,
      seasons: null,
    });
  });

  it('gives a Series its Seasons, without the Specials, and no runtime', () => {
    const series = details({ mediaType: 'tv', runtimeMinutes: 50, releaseDate: '2013-09-29' });

    expect(detailsFacts(series, 3)).toEqual({
      kind: 'series',
      year: '2013',
      runtime: null,
      seasons: 3,
    });
    expect(detailsFacts(series, 0).seasons).toBeNull();
  });
});
