import { libraryCounters, type MediaType, type WatchStatus } from '@watchline/domain';

const entry = (mediaType: MediaType, status: WatchStatus, rating: number | null = null) => ({
  status,
  rating,
  media: { media_type: mediaType },
});

const marks = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `mark-${i}` }));

describe('libraryCounters', () => {
  it('an empty Library counts nothing and has no average Rating', () => {
    expect(libraryCounters([], [])).toEqual({
      episodes: 0,
      series: 0,
      movies: 0,
      averageRating: null,
    });
  });

  it('counts the Series and Movies that are Completed, and no other Status', () => {
    const entries = [
      entry('tv', 'completed'),
      entry('tv', 'completed'),
      entry('tv', 'watching'),
      entry('tv', 'dropped'),
      entry('movie', 'completed'),
      entry('movie', 'plan_to_watch'),
      entry('movie', 'watching'),
    ];
    expect(libraryCounters(entries, [])).toMatchObject({ series: 2, movies: 1 });
  });

  it('counts every Mark as an episode, whatever the Status of its Series', () => {
    expect(
      libraryCounters([entry('tv', 'watching'), entry('tv', 'dropped')], marks(7)).episodes,
    ).toBe(7);
  });

  it('averages the Ratings of the rated Completed entries only', () => {
    const entries = [
      entry('movie', 'completed', 4),
      entry('tv', 'completed', 3),
      entry('tv', 'completed'),
      entry('tv', 'dropped', 1),
      entry('movie', 'watching', 1),
    ];
    expect(libraryCounters(entries, []).averageRating).toBe(3.5);
  });

  it('with nothing rated, has no average Rating', () => {
    const entries = [
      entry('movie', 'completed'),
      entry('tv', 'completed'),
      entry('tv', 'dropped', 2),
    ];
    expect(libraryCounters(entries, []).averageRating).toBeNull();
  });
});
