import { CatalogueError } from './catalogue';
import { tmdbCatalogue } from './tmdbCatalogue';

const series = { mediaType: 'tv', tmdbId: 1 } as const;

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body }) as Response;

const failing = (status: number, headers: Record<string, string> = {}) =>
  ({ ok: false, status, headers: new Headers(headers), json: async () => ({}) }) as Response;

const seriesWith = (seasonCount: number) => ({
  name: 'Show',
  seasons: Array.from({ length: seasonCount }, (_, i) => ({ season_number: i })),
});

const seasonBody = (url: string) => {
  const seasonNumber = Number(new URL(url).pathname.split('/').at(-1));
  return { name: `Season ${seasonNumber}`, episodes: [{ episode_number: 1, name: 'One' }] };
};

const isSeason = (url: string) => new URL(url).pathname.includes('/season/');

function catalogueOver(fetch: typeof globalThis.fetch) {
  const sleeps: number[] = [];
  const catalogue = tmdbCatalogue({
    token: 't',
    fetch,
    sleep: async (ms) => {
      sleeps.push(ms);
    },
    random: () => 0.5,
  });
  return { catalogue, sleeps };
}

describe('the TMDB Catalogue fetching a long Series', () => {
  it('asks for no more than 4 Seasons at once, in both Languages', async () => {
    let inFlight = 0;
    let most = 0;
    const fetch = (async (url: string) => {
      if (!isSeason(url)) return ok(seriesWith(12));
      inFlight += 1;
      most = Math.max(most, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 1));
      inFlight -= 1;
      return ok(seasonBody(url));
    }) as typeof globalThis.fetch;

    const snapshot = await catalogueOver(fetch).catalogue.fetch(series);

    expect(most).toBe(8);
    expect(snapshot.seasons.map((s) => s.seasonNumber)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11,
    ]);
  });
});

const movie = { mediaType: 'movie', tmdbId: 2 } as const;

function answeringInTurn(...answers: (() => Promise<Response>)[]) {
  const calls: string[] = [];
  const fetch = (async (url: string) => {
    if (new URL(url).searchParams.get('language') === 'en-US') return ok({ title: 'Film' });
    calls.push(url);
    const answer = answers[Math.min(calls.length, answers.length) - 1];
    return answer();
  }) as typeof globalThis.fetch;
  return { fetch, calls };
}

const answer = (response: Response) => async () => response;
const unreachable = async (): Promise<Response> => {
  throw new TypeError('connection reset');
};

describe('the TMDB Catalogue when TMDB fails for a moment', () => {
  it.each([
    ['a 429', answer(failing(429))],
    ['a 500', answer(failing(500))],
    ['a 503', answer(failing(503))],
    ['a network error', unreachable],
  ])('asks again after %s, half a second later', async (_, first) => {
    const { fetch, calls } = answeringInTurn(first, answer(ok({ title: 'Film' })));
    const { catalogue, sleeps } = catalogueOver(fetch);

    await expect(catalogue.fetch(movie)).resolves.toMatchObject({ title: { en: 'Film' } });
    expect(calls).toHaveLength(2);
    expect(sleeps).toEqual([500]);
  });

  it('gives up as unavailable after three attempts, waiting longer before the third', async () => {
    const { fetch, calls } = answeringInTurn(answer(failing(503)));
    const { catalogue, sleeps } = catalogueOver(fetch);

    await expect(catalogue.fetch(movie)).rejects.toMatchObject({ kind: 'unavailable' });
    expect(calls).toHaveLength(3);
    expect(sleeps).toEqual([500, 1500]);
  });

  it('spreads its waits with jitter', async () => {
    const { fetch } = answeringInTurn(answer(failing(503)));
    const waits = async (random: number) => {
      const sleeps: number[] = [];
      const catalogue = tmdbCatalogue({
        token: 't',
        fetch,
        sleep: async (ms) => {
          sleeps.push(ms);
        },
        random: () => random,
      });
      await catalogue.fetch(movie).catch(() => undefined);
      return sleeps;
    };

    expect(await waits(0)).toEqual([250, 750]);
    expect(await waits(0.99)).toEqual([745, 2235]);
  });

  it.each([
    ['a 404', 404, 'not_found'],
    ['a 400', 400, 'unavailable'],
    ['a 401', 401, 'unavailable'],
  ])('does not ask again after %s', async (_, status, kind) => {
    const { fetch, calls } = answeringInTurn(answer(failing(status)));
    const { catalogue, sleeps } = catalogueOver(fetch);

    await expect(catalogue.fetch(movie)).rejects.toMatchObject({ kind });
    expect(calls).toHaveLength(1);
    expect(sleeps).toEqual([]);
  });

  it('does not ask again after a timeout, which has already spent its time', async () => {
    let calls = 0;
    const fetch = ((_url: string, init?: RequestInit) => {
      calls += 1;
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
      });
    }) as typeof globalThis.fetch;
    const sleeps: number[] = [];
    const catalogue = tmdbCatalogue({
      token: 't',
      fetch,
      timeoutMs: 20,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    });

    await expect(catalogue.fetch(movie)).rejects.toMatchObject({
      kind: 'unavailable',
      cause: { name: 'TimeoutError' },
    });
    expect(calls).toBe(2);
    expect(sleeps).toEqual([]);
  });

  it('waits as long as Retry-After asks, up to 5 seconds', async () => {
    const { fetch, calls } = answeringInTurn(
      answer(failing(429, { 'Retry-After': '5' })),
      answer(ok({ title: 'Film' })),
    );
    const { catalogue, sleeps } = catalogueOver(fetch);

    await expect(catalogue.fetch(movie)).resolves.toMatchObject({ title: { en: 'Film' } });
    expect(calls).toHaveLength(2);
    expect(sleeps).toEqual([5000]);
  });

  it('gives up at once when Retry-After asks for more than 5 seconds', async () => {
    const { fetch, calls } = answeringInTurn(
      answer(failing(429, { 'Retry-After': '6' })),
      answer(ok({ title: 'Film' })),
    );
    const { catalogue, sleeps } = catalogueOver(fetch);

    const failure = catalogue.fetch(movie);

    await expect(failure).rejects.toBeInstanceOf(CatalogueError);
    await expect(failure).rejects.toMatchObject({ kind: 'unavailable' });
    expect(calls).toHaveLength(1);
    expect(sleeps).toEqual([]);
  });

  it('falls back on its own backoff when Retry-After is not a number of seconds', async () => {
    const { fetch } = answeringInTurn(
      answer(failing(503, { 'Retry-After': 'Wed, 21 Oct 2026 07:28:00 GMT' })),
      answer(ok({ title: 'Film' })),
    );
    const { catalogue, sleeps } = catalogueOver(fetch);

    await catalogue.fetch(movie);

    expect(sleeps).toEqual([500]);
  });
});
