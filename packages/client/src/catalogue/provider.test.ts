import { createMediaProvider } from '@watchline/client';

const realFetch = global.fetch;
afterEach(() => {
  global.fetch = realFetch;
});

function tmdbAnswering(body: object) {
  const fetchMock = jest.fn().mockResolvedValue({ ok: true, json: async () => body });
  global.fetch = fetchMock as unknown as typeof fetch;
  return fetchMock;
}

const languageAsked = (fetchMock: jest.Mock) =>
  new URL(String(fetchMock.mock.calls[0][0])).searchParams.get('language');

describe('createMediaProvider', () => {
  it('asks TMDB with the token it is given', async () => {
    const fetchMock = tmdbAnswering({
      results: [{ id: 95396, media_type: 'tv', name: 'Severance' }],
    });
    const catalogue = createMediaProvider({ tmdbAccessToken: 'tmdb-token', language: 'fr' });

    const [show] = await catalogue.search('Severance');

    expect(show.title).toBe('Severance');
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/^https:\/\/api\.themoviedb\.org\/3\/search\/multi\?/);
    expect(init.headers.Authorization).toBe('Bearer tmdb-token');
  });

  it.each([
    ['fr', 'fr-FR'],
    ['en', 'en-US'],
  ] as const)(
    'asks TMDB in the Language it is created for (%s)',
    async (language, tmdbLanguage) => {
      const fetchMock = tmdbAnswering({ results: [] });
      const catalogue = createMediaProvider({ tmdbAccessToken: 'tmdb-token', language });

      await catalogue.trending();

      expect(languageAsked(fetchMock)).toBe(tmdbLanguage);
    },
  );

  it.each([
    ['fr', 'Sans titre'],
    ['en', 'Untitled'],
  ] as const)(
    'names a Media TMDB sends untitled in the Language asked for (%s)',
    async (language, name) => {
      tmdbAnswering({ results: [{ id: 1, media_type: 'movie' }] });
      const catalogue = createMediaProvider({ tmdbAccessToken: 'tmdb-token', language });

      const [movie] = await catalogue.search('x');

      expect(movie.title).toBe(name);
    },
  );

  it.each([
    ['fr', 'Épisode 3'],
    ['en', 'Episode 3'],
  ] as const)(
    'names an Episode TMDB sends unnamed in the Language asked for (%s)',
    async (language, name) => {
      tmdbAnswering({
        next_episode_to_air: { season_number: 1, episode_number: 3, name: '', air_date: null },
      });
      const catalogue = createMediaProvider({ tmdbAccessToken: 'tmdb-token', language });

      const status = await catalogue.getShowStatus(1);

      expect(status?.nextEpisodeToAir?.title).toBe(name);
    },
  );

  it('answers from the offline fixtures when there is no token', async () => {
    const fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;
    const catalogue = createMediaProvider({ tmdbAccessToken: undefined, language: 'fr' });

    const results = await catalogue.search('comète');

    expect(results.map((m) => m.title)).toEqual(['Comète']);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('answers from the offline fixtures in English when asked for English', async () => {
    const catalogue = createMediaProvider({ tmdbAccessToken: undefined, language: 'en' });

    const results = await catalogue.search('comet');

    expect(results).toMatchObject([
      { title: 'Comet', overview: 'Two astronomers track an object that shouldn’t exist.' },
    ]);
  });
});
