import { CatalogueError, type CatalogueRef } from '../sync-media/catalogue';
import { fixtureCatalogue } from '../sync-media/fixtureCatalogue';
import { uncapped } from './capTesting';
import { type CatalogueSource, handleCatalogueRequest } from './handler';

const today = () => '2026-12-01';
const fixtures = fixtureCatalogue({ today });

function get(path: string, source: CatalogueSource = fixtures): Promise<Response> {
  return handleCatalogueRequest(new Request(`http://localhost/catalogue${path}`), {
    catalogue: source,
    today,
    ...uncapped,
  });
}

function failing(error: CatalogueError): CatalogueSource {
  return {
    details: async (_: CatalogueRef) => Promise.reject(error),
    search: async () => Promise.reject(error),
    trending: async () => Promise.reject(error),
    similar: async () => Promise.reject(error),
  };
}

describe('Media Search', () => {
  it('finds a Media by its French title and names it in French', async () => {
    const res = await get('/search?language=fr&q=com%C3%A8te');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([
      {
        tmdbId: 100002,
        mediaType: 'movie',
        title: 'Comète',
        posterPath: null,
        backdropPath: null,
        releaseDate: '2026-12-02',
        overview: 'Deux astronomes traquent un objet qui ne devrait pas exister.',
      },
    ]);
  });

  it('finds a Media by its English title and names it in English', async () => {
    const res = await get('/search?language=en&q=comet');
    expect(await res.json()).toEqual([
      expect.objectContaining({
        tmdbId: 100002,
        title: 'Comet',
        overview: 'Two astronomers track an object that shouldn’t exist.',
      }),
    ]);
  });

  it('falls back to the French overview for an English reader when there is no English one', async () => {
    const res = await get('/search?language=en&q=papier');
    expect(await res.json()).toEqual([
      expect.objectContaining({
        title: 'Papier-Mâché',
        overview: 'Le portrait d’une artiste au bord de la rupture.',
      }),
    ]);
  });

  it('answers nothing for a blank query', async () => {
    const res = await get('/search?language=fr&q=%20%20');
    expect(await res.json()).toEqual([]);
  });

  it('is cached for five minutes', async () => {
    const res = await get('/search?language=fr&q=signal');
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=300');
  });
});

describe('Trending', () => {
  it('lists the Media in the Language asked for, cached for an hour', async () => {
    const res = await get('/trending?language=en');
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=3600');
    const titles = ((await res.json()) as { title: string }[]).map((m) => m.title);
    expect(titles).toEqual(expect.arrayContaining(['Comet', 'High Tide', 'Friends First']));
  });

  it('lists them in French for a French reader', async () => {
    const res = await get('/trending?language=fr');
    const titles = ((await res.json()) as { title: string }[]).map((m) => m.title);
    expect(titles).toEqual(expect.arrayContaining(['Comète', 'Marée haute']));
  });
});

describe('Media details', () => {
  it('describes a Movie in French, cached for a day', async () => {
    const res = await get('/media/movie/100005?language=fr');
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=86400');
    expect(await res.json()).toEqual({
      tmdbId: 100005,
      mediaType: 'movie',
      title: 'Nord magnétique',
      posterPath: null,
      backdropPath: null,
      releaseDate: '2026-10-22',
      overview: 'Expédition polaire et huis clos glacé.',
      status: 'Released',
    });
  });

  it('says a Movie with no Release Date is still to come', async () => {
    const res = await get('/media/movie/100007?language=en');
    expect(await res.json()).toMatchObject({
      title: 'Untitled Project',
      releaseDate: null,
      status: 'Planned',
    });
  });

  it('falls back to the French overview for an English reader', async () => {
    const res = await get('/media/movie/100006?language=en');
    expect(await res.json()).toMatchObject({
      title: 'Papier-Mâché',
      overview: 'Le portrait d’une artiste au bord de la rupture.',
    });
  });

  it('describes a Series in English with its Seasons and its last and next Episodes', async () => {
    const res = await get('/media/tv/200001?language=en');
    const series = await res.json();
    expect(series).toMatchObject({
      tmdbId: 200001,
      mediaType: 'tv',
      title: 'High Tide',
      releaseDate: '2026-05-15',
      status: 'Returning Series',
      seasonCount: 2,
      lastAirDate: '2026-11-25',
      lastEpisodeToAir: {
        seasonNumber: 2,
        episodeNumber: 1,
        title: 'Back to Port',
        airDate: '2026-11-25',
      },
      nextEpisodeToAir: { seasonNumber: 2, episodeNumber: 2, title: 'Fog', airDate: '2026-12-02' },
    });
    expect(series.seasons).toEqual([
      { seasonNumber: 1, name: 'Season 1' },
      { seasonNumber: 2, name: 'Season 2' },
    ]);
  });

  it('names a Series’ Seasons in French, leaving the Specials out', async () => {
    const res = await get('/media/tv/200006?language=fr');
    const series = await res.json();
    expect(series).toMatchObject({ title: 'Les Copains d’abord', status: 'Ended' });
    expect(series.seasons.map((s: { seasonNumber: number }) => s.seasonNumber)).toEqual([1, 2]);
    expect(series.seasons[0].name).toBe('Saison 1');
  });

  it('answers 404 for a Media the Catalogue does not know', async () => {
    const res = await get('/media/movie/999999999?language=fr');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'not_found' });
    expect(res.headers.get('Cache-Control')).toBeNull();
  });

  it('answers 502 when the Catalogue cannot answer, cached nowhere', async () => {
    const res = await get(
      '/media/tv/1?language=fr',
      failing(new CatalogueError('unavailable', 'TMDB 503')),
    );
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'unavailable' });
    expect(res.headers.get('Cache-Control')).toBeNull();
  });
});

describe('Similar Media', () => {
  const titlesOf = async (res: Response) =>
    ((await res.json()) as { title: string }[]).map((m) => m.title);

  it('lists the Movies close to a Movie, in the Language asked for, cached for a day', async () => {
    const res = await get('/media/movie/100002/similar?language=en');
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=86400');
    const similar = await res.json();
    expect(similar[0]).toEqual({
      tmdbId: 100001,
      mediaType: 'movie',
      title: 'Echoes of Silence',
      posterPath: null,
      backdropPath: null,
      releaseDate: '2026-12-01',
      overview: 'An intimate drama about memory and forgetting.',
    });
    expect(similar.map((m: { tmdbId: number }) => m.tmdbId)).not.toContain(100002);
  });

  it('lists the Series close to a Series, in French for a French reader', async () => {
    const titles = await titlesOf(await get('/media/tv/200001/similar?language=fr'));
    expect(titles).toEqual(expect.arrayContaining(['Bureau 14', 'Les Copains d’abord']));
    expect(titles).not.toContain('Marée haute');
  });

  it('answers 404 for a Media the Catalogue does not know', async () => {
    const res = await get('/media/movie/999999999/similar?language=fr');
    expect(res.status).toBe(404);
    expect(res.headers.get('Cache-Control')).toBeNull();
  });

  it('answers 502 when the Catalogue cannot answer, cached nowhere', async () => {
    const res = await get(
      '/media/movie/1/similar?language=fr',
      failing(new CatalogueError('unavailable', 'TMDB 503')),
    );
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'unavailable' });
    expect(res.headers.get('Cache-Control')).toBeNull();
  });
});

describe('any request', () => {
  it('needs no session: a request without Authorization is answered', async () => {
    const res = await get('/trending?language=fr');
    expect(res.status).toBe(200);
  });

  it('lets a browser on another origin read the answer', async () => {
    const res = await get('/trending?language=fr');
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
  });

  it('answers a browser’s preflight without asking the Catalogue', async () => {
    const res = await handleCatalogueRequest(
      new Request('http://localhost/catalogue/trending?language=fr', { method: 'OPTIONS' }),
      { catalogue: failing(new CatalogueError('unavailable', 'no')), today, ...uncapped },
    );
    expect(res.status).toBe(204);
    expect(res.headers.get('Access-Control-Allow-Headers')).toMatch(/apikey/);
    expect(res.headers.get('Access-Control-Allow-Headers')).toContain('x-analytics-consent');
  });

  it.each([
    ['no Language', '/trending'],
    ['an unknown Language', '/trending?language=de'],
    ['no query', '/search?language=fr'],
    ['an unknown Media type', '/media/book/1?language=fr'],
    ['a TMDB id that is not a number', '/media/movie/abc?language=fr'],
    ['an empty TMDB id', '/media/movie/?language=fr'],
    ['Similar Media with no Language', '/media/movie/100002/similar'],
    ['Similar Media of an unknown Media type', '/media/book/1/similar?language=fr'],
    ['Similar Media of a TMDB id that is not a number', '/media/movie/abc/similar?language=fr'],
  ])('refuses %s with 400', async (_, path) => {
    const res = await get(path);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'bad_request' });
  });

  it('answers 404 for a path it does not serve', async () => {
    const res = await get('/popular?language=fr');
    expect(res.status).toBe(404);
  });

  it('answers 404 for a path under a Media it does not serve', async () => {
    const res = await get('/media/movie/100002/cast?language=fr');
    expect(res.status).toBe(404);
  });

  it('refuses anything but GET with 405', async () => {
    const res = await handleCatalogueRequest(
      new Request('http://localhost/catalogue/trending?language=fr', { method: 'POST' }),
      { catalogue: fixtures, today, ...uncapped },
    );
    expect(res.status).toBe(405);
  });
});
