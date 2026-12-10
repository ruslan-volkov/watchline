// The details route against the TMDB adapter, answering from the recorded Catalogue
// (sync-media/recordings/, see catalogue.contract.test.ts): what a cold request costs in
// TMDB calls, and what it answers.
import { tmdbCatalogue } from '../sync-media/tmdbCatalogue';
import movie693134 from '../sync-media/recordings/movie-693134.json';
import tv1396 from '../sync-media/recordings/tv-1396.json';
import { handleCatalogueRequest } from './handler';

const today = () => '2026-12-01';

/** The recorded TMDB, in French only, counting the calls made to it. */
function recordedTmdb() {
  const recorded: Record<string, unknown> = { '/tv/1396': tv1396, '/movie/693134': movie693134 };
  const calls: URL[] = [];
  const fetch = (async (input: string) => {
    const url = new URL(input);
    calls.push(url);
    const body = recorded[url.pathname.replace(/^\/3/, '')];
    if (!body || url.searchParams.get('language') !== 'fr-FR') {
      return { ok: false, status: 404, json: async () => ({}) } as Response;
    }
    return { ok: true, status: 200, json: async () => body } as Response;
  }) as typeof globalThis.fetch;
  return { catalogue: tmdbCatalogue({ token: 't', fetch }), calls };
}

function get(path: string, catalogue: ReturnType<typeof recordedTmdb>['catalogue']) {
  return handleCatalogueRequest(new Request(`http://localhost/catalogue${path}`), {
    catalogue,
    today,
  });
}

describe('a cold Media details request to TMDB', () => {
  it('asks TMDB once for a Series, in the Language asked for, whatever its Seasons', async () => {
    const tmdb = recordedTmdb();
    const res = await get('/media/tv/1396?language=fr', tmdb.catalogue);
    expect(res.status).toBe(200);
    expect(tmdb.calls.map((url) => [url.pathname, url.searchParams.get('language')])).toEqual([
      ['/3/tv/1396', 'fr-FR'],
    ]);
  });

  it('asks TMDB once for a Movie, in the Language asked for', async () => {
    const tmdb = recordedTmdb();
    await get('/media/movie/693134?language=fr', tmdb.catalogue);
    expect(tmdb.calls.map((url) => [url.pathname, url.searchParams.get('language')])).toEqual([
      ['/3/movie/693134', 'fr-FR'],
    ]);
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
      [1, 2, 3, 4, 5].map((n) => ({ seasonNumber: n, name: `Saison ${n}`, episodes: [] })),
    );
  });
});

describe('the missing-translation fallback on a details request to TMDB', () => {
  /** TMDB answering `body` to the one details call. */
  function tmdbAnswering(body: unknown) {
    const fetch = (async () =>
      ({ ok: true, status: 200, json: async () => body }) as Response) as typeof globalThis.fetch;
    return tmdbCatalogue({ token: 't', fetch });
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
      seasons: [{ seasonNumber: 1, name: 'Season 1', episodes: [] }],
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
