import { createTmdbMediaProvider } from './tmdb';

const tmdbMediaProvider = createTmdbMediaProvider('tmdb-token', 'fr');

function mockResults(results: object[]) {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ results }),
  }) as unknown as typeof fetch;
}

describe('tmdb release dates', () => {
  it('maps an unannounced show ("" first_air_date) to null, not ""', async () => {
    mockResults([{ id: 306568, media_type: 'tv', name: 'Far Cry', first_air_date: '' }]);
    const [show] = await tmdbMediaProvider.search('Far Cry');
    expect(show.releaseDate).toBeNull();
  });

  it('maps an empty movie release_date to null', async () => {
    mockResults([{ id: 1, media_type: 'movie', title: 'Untitled', release_date: '' }]);
    const [movie] = await tmdbMediaProvider.search('Untitled');
    expect(movie.releaseDate).toBeNull();
  });

  it('keeps real dates', async () => {
    mockResults([
      { id: 2, media_type: 'tv', name: 'Show', first_air_date: '2026-10-01' },
      { id: 3, media_type: 'movie', title: 'Film', release_date: '2026-11-15' },
    ]);
    const [show, movie] = await tmdbMediaProvider.search('x');
    expect(show.releaseDate).toBe('2026-10-01');
    expect(movie.releaseDate).toBe('2026-11-15');
  });
});

describe('a Series’ details from TMDB', () => {
  const show = {
    id: 200001,
    name: 'Marée haute',
    first_air_date: '2026-05-15',
    genres: [{ name: 'Drame' }],
    status: 'Returning Series',
    seasons: [
      { season_number: 0, name: 'Épisodes spéciaux', episode_count: 1 },
      { season_number: 1, name: 'Saison 1', episode_count: 8 },
      { season_number: 2, name: 'Saison 2', episode_count: 0 },
    ],
  };

  function answer(body: object) {
    const fetchMock = jest.fn().mockResolvedValue({ ok: true, json: async () => body });
    global.fetch = fetchMock as unknown as typeof fetch;
    return fetchMock;
  }

  it('comes from one request, with no Seasons and no per-Season request', async () => {
    const fetchMock = answer({ ...show, number_of_seasons: 2 });

    const details = await tmdbMediaProvider.getDetails(200001, 'tv');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(new URL(fetchMock.mock.calls[0][0]).pathname).toBe('/3/tv/200001');
    expect(details).not.toHaveProperty('seasons');
    expect(details?.seasonCount).toBe(2);
    expect(details?.genres).toEqual(['Drame']);
  });

  it('counts the numbered Seasons listed when TMDB sends no number_of_seasons', async () => {
    answer(show);

    const details = await tmdbMediaProvider.getDetails(200001, 'tv');

    expect(details?.seasonCount).toBe(2);
  });
});
