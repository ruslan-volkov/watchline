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
});
