import { watchlistSubtitle } from '@watchline/domain';

const TODAY = '2026-12-31';

describe('watchlistSubtitle', () => {
  it('says an Unannounced title has no date', () => {
    expect(watchlistSubtitle({ release_date: null, media_type: 'movie' }, TODAY)).toEqual({
      kind: 'unannounced',
    });
  });

  it('counts down to a future Release Date from today, a Movie’s release or a Series’ Premiere', () => {
    expect(watchlistSubtitle({ release_date: '2027-01-01', media_type: 'movie' }, TODAY)).toEqual({
      kind: 'countdown',
      when: { kind: 'tomorrow' },
      subject: { kind: 'movie' },
    });
    expect(watchlistSubtitle({ release_date: '2027-01-04', media_type: 'tv' }, TODAY)).toEqual({
      kind: 'countdown',
      when: { kind: 'inDays', days: 4 },
      subject: { kind: 'series' },
    });
    expect(watchlistSubtitle({ release_date: '2027-01-21', media_type: 'tv' }, TODAY)).toEqual({
      kind: 'countdown',
      when: { kind: 'inWeeks', weeks: 3 },
      subject: { kind: 'series' },
    });
  });

  it('is available once the Release Date has come', () => {
    expect(watchlistSubtitle({ release_date: TODAY, media_type: 'movie' }, TODAY)).toEqual({
      kind: 'available',
    });
    expect(watchlistSubtitle({ release_date: '2026-03-01', media_type: 'tv' }, TODAY)).toEqual({
      kind: 'available',
    });
  });
});
