import { CatalogueError } from './catalogue';
import { tmdbCatalogue } from './tmdbCatalogue';

const series = { mediaType: 'tv', tmdbId: 1 } as const;

function answering(status: number, body: unknown = {}) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fetch = (async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    return { ok: status >= 200 && status < 300, status, json: async () => body } as Response;
  }) as typeof globalThis.fetch;
  return { fetch, calls };
}

describe('the TMDB Catalogue', () => {
  it('asks TMDB in French with the access token', async () => {
    const { fetch, calls } = answering(200, { title: 'Dune' });
    await tmdbCatalogue({ token: 'secret', fetch }).fetch({ mediaType: 'movie', tmdbId: 438631 });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('https://api.themoviedb.org/3/movie/438631?language=fr-FR');
    expect(calls[0].init?.headers).toMatchObject({ Authorization: 'Bearer secret' });
  });

  it.each([
    ['Returning Series', 'running'],
    ['Planned', 'unreleased'],
    ['In Production', 'unreleased'],
    ['Pilot', 'unreleased'],
    ['Ended', 'ended'],
    ['Canceled', 'canceled'],
    ['Something new', null],
  ])('maps a Series in TMDB status %p to the Run %p', async (status, run) => {
    const { fetch } = answering(200, { name: 'Show', status });
    await expect(tmdbCatalogue({ token: 't', fetch }).fetch(series)).resolves.toMatchObject({
      run,
    });
  });

  it('gives a Movie no Run, whatever TMDB calls its status', async () => {
    const { fetch } = answering(200, { title: 'Film', status: 'Released' });
    const snapshot = await tmdbCatalogue({ token: 't', fetch }).fetch({
      mediaType: 'movie',
      tmdbId: 2,
    });
    expect(snapshot.run).toBeNull();
  });

  it.each([500, 503, 429])('raises "unavailable" when TMDB answers %p', async (status) => {
    const { fetch } = answering(status);
    const failure = tmdbCatalogue({ token: 't', fetch }).fetch(series);
    await expect(failure).rejects.toBeInstanceOf(CatalogueError);
    await expect(failure).rejects.toMatchObject({ kind: 'unavailable' });
  });

  it('raises "unavailable" when TMDB cannot be reached', async () => {
    const fetch = (async () => {
      throw new TypeError('network down');
    }) as typeof globalThis.fetch;
    await expect(tmdbCatalogue({ token: 't', fetch }).fetch(series)).rejects.toMatchObject({
      kind: 'unavailable',
    });
  });

  it('raises "unavailable" rather than store a Media with no title', async () => {
    const { fetch } = answering(200, { status: 'Ended' });
    await expect(tmdbCatalogue({ token: 't', fetch }).fetch(series)).rejects.toMatchObject({
      kind: 'unavailable',
    });
  });

  describe('a Series and its Seasons', () => {
    /** Answers by path; a path with no answer is a 500. */
    function routes(answers: Record<string, unknown>) {
      return (async (url: string) => {
        const path = new URL(url).pathname.replace(/^\/3/, '');
        const body = answers[path];
        if (body === undefined) return { ok: false, status: 500, json: async () => ({}) };
        if (body === 404) return { ok: false, status: 404, json: async () => ({}) };
        return { ok: true, status: 200, json: async () => body };
      }) as typeof globalThis.fetch;
    }
    const show = {
      name: 'Show',
      status: 'Ended',
      seasons: [{ season_number: 0 }, { season_number: 1 }],
    };
    const specials = {
      name: 'Épisodes spéciaux',
      episodes: [{ episode_number: 1, name: 'Noël', air_date: '2020-12-24' }],
    };
    const one = { name: 'Saison 1', episodes: [{ episode_number: 1, name: '', air_date: '' }] };

    it('fetches every Season, Specials flagged, and reads an empty date as undated', async () => {
      const fetch = routes({ '/tv/1': show, '/tv/1/season/0': specials, '/tv/1/season/1': one });
      const snapshot = await tmdbCatalogue({ token: 't', fetch }).fetch(series);
      expect(snapshot.seasons).toEqual([
        {
          seasonNumber: 0,
          name: 'Épisodes spéciaux',
          isSpecial: true,
          episodes: [{ episodeNumber: 1, title: 'Noël', airDate: '2020-12-24' }],
        },
        {
          seasonNumber: 1,
          name: 'Saison 1',
          isSpecial: false,
          episodes: [{ episodeNumber: 1, title: 'Épisode 1', airDate: null }],
        },
      ]);
    });

    it.each([
      ['TMDB fails on it', undefined],
      ['TMDB says it does not exist', 404],
      ['TMDB sends no Episodes for it', { name: 'Saison 1' }],
    ])('fails the whole fetch as "unavailable" when one Season does: %s', async (_case, answer) => {
      const fetch = routes({ '/tv/1': show, '/tv/1/season/0': specials, '/tv/1/season/1': answer });
      await expect(tmdbCatalogue({ token: 't', fetch }).fetch(series)).rejects.toMatchObject({
        kind: 'unavailable',
      });
    });
  });
});
