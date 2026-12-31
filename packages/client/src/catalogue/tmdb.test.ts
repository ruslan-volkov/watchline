import { fakeFetch, jsonReply } from '@watchline/functions/_shared/fakeFetch';
import { replyWith } from '../fakeSupabase';
import { CatalogueReplyError } from './catalogueReplyError';
import { createTmdbMediaProvider } from './tmdb';

const tmdbMediaProvider = createTmdbMediaProvider('tmdb-token', 'fr');

const mockResults = (results: object[]) => replyWith({ results });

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

  it('comes from one request, with no Seasons and no per-Season request', async () => {
    const fetchMock = replyWith({ ...show, number_of_seasons: 2 });

    const details = await tmdbMediaProvider.getDetails(200001, 'tv');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(new URL(fetchMock.mock.calls[0][0]).pathname).toBe('/3/tv/200001');
    expect(details).not.toHaveProperty('seasons');
    expect(details?.seasonCount).toBe(2);
    expect(details?.genres).toEqual(['Drame']);
  });

  it('counts the numbered Seasons listed when TMDB sends no number_of_seasons', async () => {
    replyWith(show);

    const details = await tmdbMediaProvider.getDetails(200001, 'tv');

    expect(details?.seasonCount).toBe(2);
  });
});

describe('reading TMDB’s replies', () => {
  it('keeps a result whose overview, poster and dates are missing or null', async () => {
    mockResults([
      {
        id: 1,
        media_type: 'movie',
        title: 'Sans affiche',
        overview: null,
        poster_path: null,
        backdrop_path: null,
        release_date: null,
      },
      { id: 2, media_type: 'tv', name: 'Sans date' },
    ]);

    expect(await tmdbMediaProvider.search('sans')).toEqual([
      {
        tmdbId: 1,
        mediaType: 'movie',
        title: 'Sans affiche',
        posterPath: null,
        backdropPath: null,
        releaseDate: null,
        overview: undefined,
      },
      {
        tmdbId: 2,
        mediaType: 'tv',
        title: 'Sans date',
        posterPath: null,
        backdropPath: null,
        releaseDate: null,
        overview: undefined,
      },
    ]);
  });

  it('leaves people out of the results', async () => {
    mockResults([
      { id: 3, media_type: 'person', name: 'Someone', known_for: [{ id: 1, title: 'Film' }] },
      { id: 4, media_type: 'movie', title: 'Film' },
    ]);

    expect((await tmdbMediaProvider.trending()).map((media) => media.tmdbId)).toEqual([4]);
  });

  it('names the bad field of a result and its expected type, never its value', async () => {
    mockResults([
      { id: 4, media_type: 'movie', title: 'Film' },
      { id: '5-secret', media_type: 'tv' },
    ]);

    const failure = tmdbMediaProvider.search('film');

    await expect(failure).rejects.toBeInstanceOf(CatalogueReplyError);
    await expect(failure).rejects.toMatchObject({ kind: 'unexpected-reply' });
    await expect(failure).rejects.toThrow('results[1].id: expected number');
    await expect(failure).rejects.not.toThrow(/secret/);
  });

  it('fails on a reply that is not JSON, as a reply it cannot read', async () => {
    global.fetch = fakeFetch(() => new Response('<html>Sign in</html>')).fetch;

    await expect(tmdbMediaProvider.trending()).rejects.toMatchObject({
      name: 'CatalogueReplyError',
      kind: 'unexpected-reply',
    });
  });

  it('answers null for a Media TMDB does not know, and still fails a Media Search on a 404', async () => {
    global.fetch = fakeFetch(() => jsonReply({}, { status: 404 })).fetch;

    expect(await tmdbMediaProvider.getDetails(999999999, 'movie')).toBeNull();
    expect(await tmdbMediaProvider.getDetails(999999999, 'tv')).toBeNull();
    await expect(tmdbMediaProvider.search('dune')).rejects.toMatchObject({ status: 404 });
  });

  it('fails with the status when TMDB cannot answer', async () => {
    global.fetch = fakeFetch(() => jsonReply({}, { status: 503 })).fetch;

    await expect(tmdbMediaProvider.getDetails(1, 'movie')).rejects.toMatchObject({
      name: 'CatalogueReplyError',
      kind: 'http',
      status: 503,
      message: 'TMDB 503 on /movie/1',
    });
  });

  it('reads a movie whose genres, runtime and status are null as having none', async () => {
    replyWith({ id: 7, title: 'Film', genres: null, runtime: null, status: null });

    expect(await tmdbMediaProvider.getDetails(7, 'movie')).toMatchObject({
      genres: [],
      runtimeMinutes: null,
      status: null,
    });
  });

  it('names an Episode TMDB sends without a name, and reads a missing next one as none', async () => {
    replyWith({
      status: null,
      last_air_date: null,
      last_episode_to_air: { season_number: 1, episode_number: 3, name: null, air_date: null },
      next_episode_to_air: null,
    });

    expect(await tmdbMediaProvider.getShowStatus(200001)).toEqual({
      status: null,
      lastAirDate: null,
      lastEpisodeToAir: { seasonNumber: 1, episodeNumber: 3, title: 'Épisode 3', airDate: null },
      nextEpisodeToAir: null,
    });
  });

  it('reads a missing TVDB id as none, and fails on one that is not a number', async () => {
    replyWith({ imdb_id: 'tt0001' });
    expect(await tmdbMediaProvider.getTvdbId(1)).toBeNull();

    replyWith({ tvdb_id: '371980' });
    await expect(tmdbMediaProvider.getTvdbId(1)).rejects.toThrow('tvdb_id: expected number');
  });
});

describe('Similar Media from TMDB', () => {
  it('reads the first page of the Media’s recommendations, as Media of its own type', async () => {
    const fetchMock = mockResults([
      { id: 1399, name: 'Game of Thrones', first_air_date: '2011-04-17' },
      { id: 60059, media_type: 'tv', name: 'Better Call Saul' },
    ]);

    const similar = await tmdbMediaProvider.similar(1396, 'tv');

    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.pathname).toBe('/3/tv/1396/recommendations');
    expect(url.searchParams.get('page')).toBe('1');
    expect(url.searchParams.get('language')).toBe('fr-FR');
    expect(similar).toMatchObject([
      { tmdbId: 1399, mediaType: 'tv', title: 'Game of Thrones', releaseDate: '2011-04-17' },
      { tmdbId: 60059, mediaType: 'tv', title: 'Better Call Saul' },
    ]);
  });

  it('has none for a Media TMDB does not know', async () => {
    global.fetch = fakeFetch(() => jsonReply({ status_code: 34 }, { status: 404 })).fetch;

    expect(await tmdbMediaProvider.similar(999999999, 'movie')).toEqual([]);
  });
});
