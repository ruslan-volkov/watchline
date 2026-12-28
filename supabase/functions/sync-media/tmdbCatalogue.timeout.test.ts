import { fakeFetch, jsonReply, stalled, stalledBody } from '../_shared/fakeFetch';
import { CatalogueError } from './catalogue';
import { tmdbCatalogue } from './tmdbCatalogue';

const movie = { mediaType: 'movie', tmdbId: 438631 } as const;

describe('the TMDB Catalogue when TMDB stalls', () => {
  it('passes every call a signal', async () => {
    const { fetch, requests } = fakeFetch(() => jsonReply({ title: 'Dune' }));

    await tmdbCatalogue({ token: 't', fetch }).fetch(movie);

    expect(requests).toHaveLength(2);
    for (const { signal } of requests) expect(signal).toBeInstanceOf(AbortSignal);
  });

  it.each([
    ['its headers', stalled],
    ['its body', stalledBody],
  ])('gives up with a TimeoutError when TMDB stalls on %s', async (_, answer) => {
    const { fetch } = fakeFetch(answer);
    const catalogue = tmdbCatalogue({ token: 't', fetch, timeoutMs: 20 });

    const failure = catalogue.fetch(movie);

    await expect(failure).rejects.toBeInstanceOf(CatalogueError);
    await expect(failure).rejects.toMatchObject({
      kind: 'unavailable',
      cause: { name: 'TimeoutError' },
    });
  });

  it.each([
    ['a Search', (c: ReturnType<typeof tmdbCatalogue>) => c.search('dune')],
    ['Trending', (c: ReturnType<typeof tmdbCatalogue>) => c.trending()],
    ['the details', (c: ReturnType<typeof tmdbCatalogue>) => c.details(movie, 'fr')],
  ])('keeps the TimeoutError as the cause when %s times out', async (_, read) => {
    const catalogue = tmdbCatalogue({ token: 't', fetch: fakeFetch(stalled).fetch, timeoutMs: 20 });

    await expect(read(catalogue)).rejects.toMatchObject({
      kind: 'unavailable',
      cause: { name: 'TimeoutError' },
    });
  });

  it('keeps the TimeoutError as the cause when a Season times out', async () => {
    const { fetch } = fakeFetch((request) =>
      request.url.pathname.includes('/season/')
        ? stalled(request)
        : jsonReply({ name: 'Show', seasons: [{ season_number: 1 }] }),
    );
    const catalogue = tmdbCatalogue({ token: 't', fetch, timeoutMs: 20 });

    await expect(catalogue.fetch({ mediaType: 'tv', tmdbId: 1 })).rejects.toMatchObject({
      kind: 'unavailable',
      cause: { name: 'TimeoutError' },
    });
  });
});
