import { CatalogueError, type CatalogueRef } from '../sync-media/catalogue';
import { tmdbCatalogue } from '../sync-media/tmdbCatalogue';
import { uncapped } from './capTesting';
import { type CatalogueSource, handleCatalogueRequest } from './handler';

const today = () => '2026-12-01';
const SEARCH_TEXT = 'zanzibar';

function recordedLog() {
  const lines: string[] = [];
  const log = (message: string, error?: unknown) => {
    lines.push(`${message} ${error instanceof Error ? error.stack : String(error ?? '')}`);
  };
  return { lines, log };
}

async function get(path: string, catalogue: CatalogueSource) {
  const { lines, log } = recordedLog();
  const outcome = await handleCatalogueRequest(new Request(`http://localhost/catalogue${path}`), {
    catalogue,
    today,
    ...uncapped,
    log,
  }).then(
    (res) => res.status,
    (e: unknown) => e,
  );
  return { outcome, logged: lines.join('\n') };
}

const searchPath = `/search?language=fr&q=${SEARCH_TEXT}`;

function failing(error: unknown): CatalogueSource {
  return {
    details: async (_: CatalogueRef) => Promise.reject(error),
    search: async () => Promise.reject(error),
    trending: async () => Promise.reject(error),
  };
}

describe('the log of a failed Media Search', () => {
  it('names the search route but not the search text when TMDB cannot be reached', async () => {
    const fetch = (async (input: string) => {
      throw new TypeError(`error sending request for url (${input}): connection refused`);
    }) as typeof globalThis.fetch;
    const tmdb = tmdbCatalogue({ token: 't', fetch, sleep: async () => {} });

    const { outcome, logged } = await get(searchPath, tmdb);

    expect(outcome).toBe(502);
    expect(logged).toContain('catalogue: search failed');
    expect(logged).not.toContain(SEARCH_TEXT);
  });

  it('names the search route but not the search text when the failure is unexpected', async () => {
    const bug = new Error('boom');
    const { outcome, logged } = await get(searchPath, failing(bug));

    expect(outcome).toBe(bug);
    expect(logged).toContain('catalogue: search failed');
    expect(logged).not.toContain(SEARCH_TEXT);
  });
});

describe('the log of a failed catalogue request', () => {
  it.each([
    ['/trending?language=fr', 'trending'],
    ['/media/movie/42?language=fr', 'details'],
  ])('tells %p apart by naming the %p route', async (path, route) => {
    const { logged } = await get(path, failing(new CatalogueError('unavailable', 'TMDB 503')));
    expect(logged).toContain(`catalogue: ${route} failed`);
  });
});
