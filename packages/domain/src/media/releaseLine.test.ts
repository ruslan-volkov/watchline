import {
  type EpisodeInfo,
  isFinishedSeries,
  type MediaDetails,
  releaseLine,
} from '@watchline/domain';

/** The moment the tests run at: local noon, so UTC and DST never flip the day. */
const NOW = new Date(2026, 2, 15, 12);

/** Local ISO date `offset` days from NOW. */
function iso(offset: number): string {
  const d = new Date(NOW);
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const ep = (s: number, e: number, airDate: string | null): EpisodeInfo => ({
  seasonNumber: s,
  episodeNumber: e,
  title: `Épisode ${e}`,
  airDate,
});

const base: MediaDetails = {
  tmdbId: 1,
  mediaType: 'tv',
  title: 'Show',
  posterPath: null,
  releaseDate: null,
};

describe('releaseLine — movies', () => {
  const movie = (over: Partial<MediaDetails>): MediaDetails => ({
    ...base,
    mediaType: 'movie',
    ...over,
  });

  it('dates a past and a future release', () => {
    expect(releaseLine(movie({ releaseDate: '2025-07-09', status: 'Released' }), NOW)).toEqual({
      kind: 'releasedOn',
      date: '2025-07-09',
      upcoming: false,
    });
    expect(releaseLine(movie({ releaseDate: iso(30), status: 'Post Production' }), NOW)).toEqual({
      kind: 'releasesOn',
      date: iso(30),
      upcoming: true,
    });
  });

  it('says a movie comes out today', () => {
    expect(releaseLine(movie({ releaseDate: iso(0) }), NOW)).toEqual({
      kind: 'releasesToday',
      upcoming: true,
    });
  });

  it('marks an announced movie with no date', () => {
    expect(releaseLine(movie({ status: 'Planned' }), NOW)).toEqual({
      kind: 'unannounced',
      upcoming: true,
    });
    expect(releaseLine(movie({}), NOW)).toBeNull();
  });
});

describe('isFinishedSeries', () => {
  it('separates finished series from running ones', () => {
    expect(isFinishedSeries('Ended')).toBe(true);
    expect(isFinishedSeries('Canceled')).toBe(true);
    expect(isFinishedSeries('Returning Series')).toBe(false);
    expect(isFinishedSeries('In Production')).toBe(false);
    expect(isFinishedSeries(null)).toBe(false);
  });
});

describe('releaseLine — series', () => {
  it('reports a finished series with its last episode', () => {
    expect(
      releaseLine(
        {
          ...base,
          status: 'Ended',
          lastEpisodeToAir: ep(5, 16, '2013-09-29'),
          lastAirDate: '2013-09-29',
        },
        NOW,
      ),
    ).toEqual({ kind: 'endedLastEpisodeOn', date: '2013-09-29', upcoming: false });
    expect(releaseLine({ ...base, status: 'Ended' }, NOW)).toEqual({
      kind: 'ended',
      upcoming: false,
    });
  });

  it('distinguishes a cancellation', () => {
    expect(releaseLine({ ...base, status: 'Canceled', lastAirDate: '2024-05-02' }, NOW)).toEqual({
      kind: 'canceledLastEpisodeOn',
      date: '2024-05-02',
      upcoming: false,
    });
    expect(releaseLine({ ...base, status: 'Canceled' }, NOW)).toEqual({
      kind: 'canceled',
      upcoming: false,
    });
  });

  it('calls a new season a return, and a same-season episode the next one', () => {
    const returning = releaseLine(
      {
        ...base,
        status: 'Returning Series',
        lastEpisodeToAir: ep(1, 8, iso(-60)),
        nextEpisodeToAir: ep(2, 1, iso(20)),
      },
      NOW,
    );
    expect(returning).toEqual({ kind: 'returns', date: iso(20), season: 2, upcoming: true });

    const next = releaseLine(
      {
        ...base,
        status: 'Returning Series',
        lastEpisodeToAir: ep(2, 3, iso(-7)),
        nextEpisodeToAir: ep(2, 4, iso(1)),
      },
      NOW,
    );
    expect(next).toEqual({
      kind: 'nextEpisode',
      date: iso(1),
      season: 2,
      episode: 4,
      upcoming: true,
    });
  });

  it('calls a never-aired series a premiere, not a comeback', () => {
    const line = releaseLine(
      {
        ...base,
        status: 'Returning Series',
        nextEpisodeToAir: ep(1, 1, iso(14)),
      },
      NOW,
    );
    expect(line).toEqual({ kind: 'premiere', date: iso(14), upcoming: true });
  });

  it('admits when a running series has nothing scheduled', () => {
    expect(
      releaseLine(
        {
          ...base,
          status: 'Returning Series',
          lastEpisodeToAir: ep(1, 8, '2025-09-23'),
        },
        NOW,
      ),
    ).toEqual({ kind: 'undatedReturnLastEpisodeOn', date: '2025-09-23', upcoming: false });
    expect(releaseLine({ ...base, status: 'Returning Series' }, NOW)).toEqual({
      kind: 'undatedReturn',
      upcoming: false,
    });
  });

  it('handles a series that has never aired', () => {
    expect(releaseLine({ ...base, status: 'In Production' }, NOW)).toEqual({
      kind: 'premiereUnannounced',
      upcoming: true,
    });
    expect(releaseLine({ ...base, status: 'Planned', releaseDate: iso(45) }, NOW)).toEqual({
      kind: 'premiere',
      date: iso(45),
      upcoming: true,
    });
  });

  it('falls back to the last episode for a series TMDB gives no status', () => {
    expect(releaseLine({ ...base, lastAirDate: '2020-01-10' }, NOW)).toEqual({
      kind: 'lastEpisodeOn',
      date: '2020-01-10',
      upcoming: false,
    });
    expect(releaseLine(base, NOW)).toBeNull();
  });
});
