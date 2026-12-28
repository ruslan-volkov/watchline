import { fakeFetch, jsonReply } from '../_shared/fakeFetch';
import { CatalogueError } from './catalogue';
import { tmdbCatalogue } from './tmdbCatalogue';

const series = { mediaType: 'tv', tmdbId: 1 } as const;

const noWait = async () => {};

const answering = (status: number, body: unknown = {}) =>
  fakeFetch(() => jsonReply(body, { status }));

const byLanguage = (fr: unknown, en: unknown) =>
  fakeFetch(({ url }) => jsonReply(url.searchParams.get('language') === 'en-US' ? en : fr)).fetch;

describe('the TMDB Catalogue', () => {
  it('asks TMDB in French and in English with the access token', async () => {
    const { fetch, requests } = answering(200, { title: 'Dune' });
    await tmdbCatalogue({ token: 'secret', fetch }).fetch({ mediaType: 'movie', tmdbId: 438631 });
    expect(requests.map(({ url }) => url.href).sort()).toEqual([
      'https://api.themoviedb.org/3/movie/438631?language=en-US',
      'https://api.themoviedb.org/3/movie/438631?language=fr-FR',
    ]);
    for (const { headers } of requests) {
      expect(headers.get('Authorization')).toBe('Bearer secret');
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
    const { fetch } = fakeFetch(() => {
      throw new TypeError('network down');
    });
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
      return fakeFetch(({ url: { pathname, searchParams } }) => {
        const path = pathname.replace(/^\/3/, '');
        const inEnglish = searchParams.get('language') === 'en-US' && path in english;
        const body = inEnglish ? english[path] : answers[path];
        if (body === undefined) return jsonReply({}, { status: 500 });
        if (body === 404) return jsonReply({}, { status: 404 });
        return jsonReply(body);
      }).fetch;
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
      ['TMDB says it does not exist', 404],
      ['TMDB sends no Episodes for it', { name: 'Saison 1' }],
    ])('fails the whole fetch as "unavailable" when one Season does: %s', async (_case, answer) => {
      const fetch = routes({ '/tv/1': show, '/tv/1/season/0': specials, '/tv/1/season/1': answer });
      await expect(
        tmdbCatalogue({ token: 't', fetch, sleep: noWait }).fetch(series),
      ).rejects.toMatchObject({ kind: 'unavailable' });
    });

    it.each([
      ['TMDB says it does not exist in English only', one, 404],
      ['TMDB says it does not exist in French and fails in English', 404, undefined],
    ])('fails the whole fetch as "unavailable" when %s', async (_case, fr, en) => {
      const fetch = routes(
        { '/tv/1': show, '/tv/1/season/0': specials, '/tv/1/season/1': fr },
        { '/tv/1/season/1': en },
      );
      await expect(
        tmdbCatalogue({ token: 't', fetch, sleep: noWait }).fetch(series),
      ).rejects.toMatchObject({ kind: 'unavailable' });
    });
  });
});
