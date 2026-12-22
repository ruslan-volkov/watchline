import { CatalogueError } from './catalogue';
import { tmdbCatalogue } from './tmdbCatalogue';

const movie = { mediaType: 'movie', tmdbId: 7 } as const;
const series = { mediaType: 'tv', tmdbId: 1 } as const;

function routes(answers: Record<string, unknown>) {
  const urls: URL[] = [];
  const fetch = (async (input: string) => {
    const url = new URL(input);
    urls.push(url);
    const body = answers[url.pathname.replace(/^\/3/, '')];
    if (body === undefined) return { ok: false, status: 404, json: async () => ({}) } as Response;
    return { ok: true, status: 200, json: async () => body } as Response;
  }) as typeof globalThis.fetch;
  return { catalogue: tmdbCatalogue({ token: 't', fetch, sleep: async () => {} }), urls };
}

describe('reading TMDB’s replies', () => {
  it('raises "unavailable" naming the bad field and its expected type, never its value', async () => {
    const { catalogue } = routes({
      '/tv/1': { name: 'Dark', seasons: [{ season_number: 'S01-secret' }] },
    });

    const failure = catalogue.fetch(series);

    await expect(failure).rejects.toBeInstanceOf(CatalogueError);
    await expect(failure).rejects.toMatchObject({ kind: 'unavailable' });
    await expect(failure).rejects.toThrow('seasons[0].season_number: expected number');
    await expect(failure).rejects.not.toThrow(/secret/);
  });

  it('does not ask again for a reply it cannot read', async () => {
    const { catalogue, urls } = routes({ '/movie/7': { title: 7, original_title: 'Film' } });

    await expect(catalogue.fetch(movie)).rejects.toMatchObject({ kind: 'unavailable' });
    expect(urls).toHaveLength(2);
  });

  it('reads a Movie whose texts, images and date are missing or null', async () => {
    const { catalogue } = routes({
      '/movie/7': {
        title: null,
        original_title: 'Film',
        overview: null,
        poster_path: null,
        backdrop_path: null,
        release_date: null,
        status: null,
      },
    });

    expect(await catalogue.fetch(movie)).toEqual({
      ref: movie,
      title: { fr: null, en: null },
      originalTitle: 'Film',
      overview: { fr: null, en: null },
      posterPath: null,
      backdropPath: null,
      releaseDate: null,
      run: null,
      seasons: [],
    });
  });

  it('reads a Season whose name and Episode texts are null', async () => {
    const { catalogue } = routes({
      '/tv/1': { name: 'Dark', seasons: [{ season_number: 1, name: null, air_date: null }] },
      '/tv/1/season/1': {
        name: null,
        episodes: [{ episode_number: 1, name: null, air_date: null }],
      },
    });

    const snapshot = await catalogue.fetch(series);

    expect(snapshot.seasons).toEqual([
      {
        seasonNumber: 1,
        name: { fr: null, en: null },
        isSpecial: false,
        episodes: [{ episodeNumber: 1, title: { fr: null, en: null }, airDate: null }],
      },
    ]);
  });

  it('reads details whose translations, Seasons and Episodes are missing or null', async () => {
    const { catalogue } = routes({
      '/tv/1': {
        name: 'Dark',
        status: null,
        translations: null,
        seasons: null,
        last_episode_to_air: { season_number: 1, episode_number: 2, name: null, air_date: null },
        next_episode_to_air: null,
      },
    });

    expect(await catalogue.details(series, 'fr')).toMatchObject({
      title: { fr: 'Dark', en: null },
      run: null,
      seasons: [],
      lastEpisode: {
        seasonNumber: 1,
        episodeNumber: 2,
        title: { fr: null, en: null },
        airDate: null,
      },
      nextEpisode: null,
    });
  });

  it('drops a result of any kind other than a Movie or a Series, and fails on a bad one', async () => {
    const collection = { id: 9, media_type: 'collection', name: 'Dune' };
    const film = { id: 7, media_type: 'movie', title: 'Film', original_title: 'Film' };
    const listed = (results: unknown[]) =>
      routes({ '/trending/all/week': { results } }).catalogue.trending();

    expect((await listed([collection, film])).map((r) => r.ref.tmdbId)).toEqual([7]);
    await expect(listed([film, { ...film, id: '8-secret' }])).rejects.toThrow(
      'results[1].id: expected number',
    );
    await expect(listed([film, { ...film, id: '8-secret' }])).rejects.not.toThrow(/secret/);
  });
});
