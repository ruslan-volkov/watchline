import { watchlistSubtitle } from '@watchline/domain';

const TODAY = '2026-12-31';

describe('watchlistSubtitle', () => {
  it('says an Unannounced title has no date', () => {
    expect(watchlistSubtitle({ release_date: null, media_type: 'movie' }, TODAY)).toBe(
      'Date non annoncée',
    );
  });

  it('counts down to a future Release Date from today', () => {
    expect(watchlistSubtitle({ release_date: '2027-01-01', media_type: 'movie' }, TODAY)).toBe(
      'Sort demain',
    );
    expect(watchlistSubtitle({ release_date: '2027-01-04', media_type: 'tv' }, TODAY)).toBe(
      'dans 4 jours',
    );
  });

  it('says « Disponible » once the Release Date has come', () => {
    expect(watchlistSubtitle({ release_date: TODAY, media_type: 'movie' }, TODAY)).toBe(
      'Disponible',
    );
    expect(watchlistSubtitle({ release_date: '2026-03-01', media_type: 'tv' }, TODAY)).toBe(
      'Disponible',
    );
  });
});
