import { createMediaProvider } from './provider';

const realFetch = global.fetch;
afterEach(() => {
  global.fetch = realFetch;
});

describe('createMediaProvider', () => {
  it('asks TMDB with the token it is given', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ results: [{ id: 95396, media_type: 'tv', name: 'Severance' }] }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;
    const catalogue = createMediaProvider({ tmdbAccessToken: 'tmdb-token' });

    const [show] = await catalogue.search('Severance');

    expect(show.title).toBe('Severance');
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/^https:\/\/api\.themoviedb\.org\/3\/search\/multi\?/);
    expect(init.headers.Authorization).toBe('Bearer tmdb-token');
  });

  it('answers from the offline fixtures when there is no token', async () => {
    const fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;
    const catalogue = createMediaProvider({ tmdbAccessToken: undefined });

    const results = await catalogue.search('comète');

    expect(results.map((m) => m.title)).toEqual(['Comète']);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
