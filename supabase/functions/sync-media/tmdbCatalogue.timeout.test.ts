import { CatalogueError } from './catalogue';
import { tmdbCatalogue } from './tmdbCatalogue';

const movie = { mediaType: 'movie', tmdbId: 438631 } as const;

const stallingHeaders = ((_url: string, init?: RequestInit) =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
  })) as typeof fetch;

const stallingBody = (async (_url: string, init?: RequestInit) =>
  new Response(
    new ReadableStream({
      start(controller) {
        init?.signal?.addEventListener('abort', () => controller.error(init.signal?.reason));
      },
    }),
    { status: 200 },
  )) as typeof fetch;

describe('the TMDB Catalogue when TMDB stalls', () => {
  it('passes every call a signal', async () => {
    const signals: (AbortSignal | null | undefined)[] = [];
    const fetch = (async (_url: string, init?: RequestInit) => {
      signals.push(init?.signal);
      return { ok: true, status: 200, json: async () => ({ title: 'Dune' }) } as Response;
    }) as typeof globalThis.fetch;

    await tmdbCatalogue({ token: 't', fetch }).fetch(movie);

    expect(signals).toHaveLength(2);
    for (const signal of signals) expect(signal).toBeInstanceOf(AbortSignal);
  });

  it.each([
    ['its headers', stallingHeaders],
    ['its body', stallingBody],
  ])('gives up with a TimeoutError when TMDB stalls on %s', async (_, fetch) => {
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
    const catalogue = tmdbCatalogue({ token: 't', fetch: stallingHeaders, timeoutMs: 20 });

    await expect(read(catalogue)).rejects.toMatchObject({
      kind: 'unavailable',
      cause: { name: 'TimeoutError' },
    });
  });

  it('keeps the TimeoutError as the cause when a Season times out', async () => {
    const fetch = ((url: string, init?: RequestInit) =>
      new URL(url).pathname.includes('/season/')
        ? stallingHeaders(url, init)
        : Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({ name: 'Show', seasons: [{ season_number: 1 }] }),
          } as Response)) as typeof globalThis.fetch;
    const catalogue = tmdbCatalogue({ token: 't', fetch, timeoutMs: 20 });

    await expect(catalogue.fetch({ mediaType: 'tv', tmdbId: 1 })).rejects.toMatchObject({
      kind: 'unavailable',
      cause: { name: 'TimeoutError' },
    });
  });
});
