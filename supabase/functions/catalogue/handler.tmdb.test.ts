import { fakeFetch, jsonReply } from '../_shared/fakeFetch';
import { tmdbCatalogue } from '../sync-media/tmdbCatalogue';
import movie693134 from '../sync-media/recordings/movie-693134.json';
import movie693134recommendations from '../sync-media/recordings/movie-693134-recommendations.json';
import tv1396 from '../sync-media/recordings/tv-1396.json';
import { uncapped } from './capTesting';
import { handleCatalogueRequest } from './handler';

const today = () => '2026-12-01';

function recordedTmdb() {
  const recorded: Record<string, unknown> = {
    '/tv/1396': tv1396,
    '/movie/693134': movie693134,
    '/movie/693134/recommendations': movie693134recommendations,
  };
  const { fetch, requests } = fakeFetch(({ url }) => {
    const body = recorded[url.pathname.replace(/^\/3/, '')];
    if (!body || url.searchParams.get('language') !== 'fr-FR')
      return jsonReply({}, { status: 404 });
    return jsonReply(body);
  });
  return { catalogue: tmdbCatalogue({ token: 't', fetch }), requests };
}

function get(path: string, catalogue: ReturnType<typeof recordedTmdb>['catalogue']) {
  return handleCatalogueRequest(new Request(`http://localhost/catalogue${path}`), {
    catalogue,
    today,
    ...uncapped,
  });
}

describe('a cold Media details request to TMDB', () => {
  it('asks TMDB once for a Series, in the Language asked for, whatever its Seasons', async () => {
    const tmdb = recordedTmdb();
    const res = await get('/media/tv/1396?language=fr', tmdb.catalogue);
    expect(res.status).toBe(200);
    expect(
      tmdb.requests.map(({ url }) => [url.pathname, url.searchParams.get('language')]),
    ).toEqual([['/3/tv/1396', 'fr-FR']]);
  });

  it('asks TMDB once for a Movie, in the Language asked for', async () => {
    const tmdb = recordedTmdb();
    await get('/media/movie/693134?language=fr', tmdb.catalogue);
    expect(
      tmdb.requests.map(({ url }) => [url.pathname, url.searchParams.get('language')]),
    ).toEqual([['/3/movie/693134', 'fr-FR']]);
  });

  it('describes a Series with its Seasons, Specials left out, and its release line', async () => {
    const res = await get('/media/tv/1396?language=fr', recordedTmdb().catalogue);
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=86400');
    const series = await res.json();
    expect(series).toMatchObject({
      tmdbId: 1396,
      mediaType: 'tv',
      title: 'Breaking Bad',
      releaseDate: '2008-01-20',
      status: 'Ended',
      seasonCount: 5,
      lastAirDate: '2013-09-29',
      lastEpisodeToAir: {
        seasonNumber: 5,
        episodeNumber: 16,
        title: 'Revenir et mourir',
        airDate: '2013-09-29',
      },
      nextEpisodeToAir: null,
    });
    expect(series.seasons).toEqual(
      [1, 2, 3, 4, 5].map((n) => ({ seasonNumber: n, name: `Saison ${n}` })),
    );
  });
});

describe('the missing-translation fallback on a details request to TMDB', () => {
  function tmdbAnswering(body: unknown) {
    return tmdbCatalogue({ token: 't', fetch: fakeFetch(() => jsonReply(body)).fetch });
  }

  it('falls back to the other Language, then to the original title', async () => {
    const catalogue = tmdbAnswering({
      name: '',
      original_name: 'La casa de papel',
      overview: '',
      seasons: [{ season_number: 1, name: '', episode_count: 9 }],
      translations: {
        translations: [{ iso_639_1: 'fr', iso_3166_1: 'FR', data: { overview: 'Un casse.' } }],
      },
    });
    const res = await get('/media/tv/71446?language=en', catalogue);
    expect(await res.json()).toMatchObject({
      title: 'La casa de papel',
      overview: 'Un casse.',
      seasons: [{ seasonNumber: 1, name: 'Season 1' }],
    });
  });

  it('names an untitled last or next Episode generically in the Language asked for', async () => {
    const catalogue = tmdbAnswering({
      name: 'Show',
      last_episode_to_air: {
        season_number: 1,
        episode_number: 3,
        name: '',
        air_date: '2026-11-20',
      },
      next_episode_to_air: { season_number: 1, episode_number: 4, air_date: '2026-12-04' },
    });
    const res = await get('/media/tv/1?language=fr', catalogue);
    expect(await res.json()).toMatchObject({
      lastEpisodeToAir: { episodeNumber: 3, title: 'Épisode 3' },
      nextEpisodeToAir: { episodeNumber: 4, title: 'Épisode 4' },
    });
  });
});

describe('a cold Similar Media request to TMDB', () => {
  it('asks TMDB once for its recommendations, first page only, in the Language asked for', async () => {
    const tmdb = recordedTmdb();
    const res = await get('/media/movie/693134/similar?language=fr', tmdb.catalogue);
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=86400');
    expect(
      tmdb.requests.map(({ url }) => [
        url.pathname,
        url.searchParams.get('language'),
        url.searchParams.get('page'),
      ]),
    ).toEqual([['/3/movie/693134/recommendations', 'fr-FR', '1']]);
  });

  it('lists them in TMDB’s order, with their posters, falling back to the original title', async () => {
    const res = await get('/media/movie/693134/similar?language=fr', recordedTmdb().catalogue);
    expect(await res.json()).toEqual([
      {
        tmdbId: 438631,
        mediaType: 'movie',
        title: 'Dune',
        posterPath: 'https://image.tmdb.org/t/p/w500/qpyaW4xUPeIiYA5ckg5zAZFHvsb.jpg',
        backdropPath: 'https://image.tmdb.org/t/p/w780/jYEW5xZkZk2WTrdbMGAPFuBqbDc.jpg',
        releaseDate: '2021-09-15',
        overview: expect.stringMatching(/^L'histoire de Paul Atréides/),
      },
      expect.objectContaining({ tmdbId: 872585, title: 'Oppenheimer' }),
      {
        tmdbId: 786892,
        mediaType: 'movie',
        title: 'Furiosa: A Mad Max Saga',
        posterPath: null,
        backdropPath: null,
        releaseDate: null,
      },
    ]);
  });

  it('reads a Series’ recommendations as Series, even when TMDB leaves out their type', async () => {
    const { fetch, requests } = fakeFetch(() =>
      jsonReply({ results: [{ id: 1399, name: 'Game of Thrones', first_air_date: '2011-04-17' }] }),
    );
    const res = await get(
      '/media/tv/1396/similar?language=en',
      tmdbCatalogue({ token: 't', fetch }),
    );
    expect(requests.map(({ url }) => [url.pathname, url.searchParams.get('language')])).toEqual([
      ['/3/tv/1396/recommendations', 'en-US'],
    ]);
    expect(await res.json()).toEqual([
      expect.objectContaining({
        tmdbId: 1399,
        mediaType: 'tv',
        title: 'Game of Thrones',
        releaseDate: '2011-04-17',
      }),
    ]);
  });

  it('answers 404 for a Media TMDB does not know', async () => {
    const res = await get('/media/movie/999999999/similar?language=fr', recordedTmdb().catalogue);
    expect(res.status).toBe(404);
  });
});
