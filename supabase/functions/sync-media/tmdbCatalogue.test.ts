import { CatalogueError } from './catalogue';
import { tmdbCatalogue } from './tmdbCatalogue';

const series = { mediaType: 'tv', tmdbId: 1 } as const;

const noWait = async () => {};

function answering(status: number, body: unknown = {}) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fetch = (async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    return { ok: status >= 200 && status < 300, status, json: async () => body } as Response;
  }) as typeof globalThis.fetch;
  return { fetch, calls };
}

function byLanguage(fr: unknown, en: unknown) {
  return (async (url: string) => {
    const body = new URL(url).searchParams.get('language') === 'en-US' ? en : fr;
    return { ok: true, status: 200, json: async () => body } as Response;
  }) as typeof globalThis.fetch;
}

describe('the TMDB Catalogue', () => {
  it('asks TMDB in French and in English with the access token', async () => {
    const { fetch, calls } = answering(200, { title: 'Dune' });
    await tmdbCatalogue({ token: 'secret', fetch }).fetch({ mediaType: 'movie', tmdbId: 438631 });
    expect(calls.map((c) => c.url).sort()).toEqual([
      'https://api.themoviedb.org/3/movie/438631?language=en-US',
      'https://api.themoviedb.org/3/movie/438631?language=fr-FR',
    ]);
    for (const call of calls) {
      expect(call.init?.headers).toMatchObject({ Authorization: 'Bearer secret' });
    }
  });

  it('keeps a text TMDB has in one Language only as missing in the other', async () => {
    const fetch = byLanguage(
      { title: 'Le Film', original_title: 'Film', overview: '' },
      { title: 'The Film', original_title: 'Film', overview: 'A story.' },
    );
    const snapshot = await tmdbCatalogue({ token: 't', fetch }).fetch({
      mediaType: 'movie',
      tmdbId: 2,
    });
    expect(snapshot).toMatchObject({
      title: { fr: 'Le Film', en: 'The Film' },
      originalTitle: 'Film',
      overview: { fr: null, en: 'A story.' },
    });
  });

  it('takes a Series’ original name as its original title', async () => {
    const fetch = byLanguage(
      { name: 'La Casa', original_name: 'La casa de papel', status: 'Ended' },
      { name: 'Money Heist', original_name: 'La casa de papel', status: 'Ended' },
    );
    const snapshot = await tmdbCatalogue({ token: 't', fetch }).fetch(series);
    expect(snapshot.originalTitle).toBe('La casa de papel');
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
    const failure = tmdbCatalogue({ token: 't', fetch, sleep: noWait }).fetch(series);
    await expect(failure).rejects.toBeInstanceOf(CatalogueError);
    await expect(failure).rejects.toMatchObject({ kind: 'unavailable' });
  });

  it('raises "unavailable" when TMDB cannot be reached', async () => {
    const fetch = (async () => {
      throw new TypeError('network down');
    }) as typeof globalThis.fetch;
    await expect(
      tmdbCatalogue({ token: 't', fetch, sleep: noWait }).fetch(series),
    ).rejects.toMatchObject({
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
    function routes(answers: Record<string, unknown>, english: Record<string, unknown> = {}) {
      return (async (url: string) => {
        const { pathname, searchParams } = new URL(url);
        const path = pathname.replace(/^\/3/, '');
        const inEnglish = searchParams.get('language') === 'en-US' && path in english;
        const body = inEnglish ? english[path] : answers[path];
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

    it('fetches every Season in both Languages, Specials flagged, an empty date undated', async () => {
      const fetch = routes(
        { '/tv/1': show, '/tv/1/season/0': specials, '/tv/1/season/1': one },
        {
          '/tv/1/season/0': {
            name: 'Specials',
            episodes: [{ episode_number: 1, name: 'Christmas', air_date: '2020-12-24' }],
          },
          '/tv/1/season/1': { name: '', episodes: [{ episode_number: 1, name: '' }] },
        },
      );
      const snapshot = await tmdbCatalogue({ token: 't', fetch }).fetch(series);
      expect(snapshot.seasons).toEqual([
        {
          seasonNumber: 0,
          name: { fr: 'Épisodes spéciaux', en: 'Specials' },
          isSpecial: true,
          episodes: [
            { episodeNumber: 1, title: { fr: 'Noël', en: 'Christmas' }, airDate: '2020-12-24' },
          ],
        },
        {
          seasonNumber: 1,
          name: { fr: 'Saison 1', en: null },
          isSpecial: false,
          episodes: [{ episodeNumber: 1, title: { fr: null, en: null }, airDate: null }],
        },
      ]);
    });

    it('takes the Seasons and Air Dates from the French answer', async () => {
      const fetch = routes(
        { '/tv/1': show, '/tv/1/season/0': specials, '/tv/1/season/1': one },
        {
          '/tv/1': { ...show, seasons: [{ season_number: 1 }] },
          '/tv/1/season/1': {
            name: 'Season 1',
            episodes: [
              { episode_number: 1, name: 'One', air_date: '1999-01-01' },
              { episode_number: 2, name: 'Two', air_date: '1999-01-08' },
            ],
          },
        },
      );
      const snapshot = await tmdbCatalogue({ token: 't', fetch }).fetch(series);
      expect(snapshot.seasons.map((s) => s.seasonNumber)).toEqual([0, 1]);
      expect(snapshot.seasons[1].episodes).toEqual([
        { episodeNumber: 1, title: { fr: null, en: 'One' }, airDate: null },
      ]);
    });

    it.each([
      ['TMDB fails on it', undefined],
      ['TMDB sends no Episodes for it', { name: 'Saison 1' }],
    ])('fails the whole fetch as "unavailable" when one Season does: %s', async (_case, answer) => {
      const fetch = routes({ '/tv/1': show, '/tv/1/season/0': specials, '/tv/1/season/1': answer });
      await expect(
        tmdbCatalogue({ token: 't', fetch, sleep: noWait }).fetch(series),
      ).rejects.toMatchObject({ kind: 'unavailable' });
    });

    it.each([
      ['in both Languages', { '/tv/1/season/1': 404 }, { '/tv/1/season/1': 404 }],
      ['in English only', { '/tv/1/season/1': one }, { '/tv/1/season/1': 404 }],
    ])(
      'leaves out a Season the Series lists but TMDB says does not exist %s',
      async (_case, fr, en) => {
        const fetch = routes({ '/tv/1': show, '/tv/1/season/0': specials, ...fr }, en);
        const snapshot = await tmdbCatalogue({ token: 't', fetch }).fetch(series);
        expect(snapshot.seasons.map((s) => s.seasonNumber)).toEqual([0]);
      },
    );

    it('fails the whole fetch as "unavailable" when one Language of a Season is missing and the other fails', async () => {
      const fetch = routes(
        { '/tv/1': show, '/tv/1/season/0': specials, '/tv/1/season/1': 404 },
        {
          '/tv/1/season/1': undefined,
        },
      );
      await expect(
        tmdbCatalogue({ token: 't', fetch, sleep: noWait }).fetch(series),
      ).rejects.toMatchObject({ kind: 'unavailable' });
    });
  });
});
