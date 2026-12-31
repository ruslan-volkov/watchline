import type { CatalogueRef } from '../sync-media/catalogue';
import { fixtureCatalogue } from '../sync-media/fixtureCatalogue';
import { recordedLog, uncapped } from './capTesting';
import { type CatalogueSource, handleCatalogueRequest, type RequestCounter } from './handler';

const today = () => '2026-12-01';

function countingCatalogue() {
  const calls: string[] = [];
  const fixtures = fixtureCatalogue({ today });
  const catalogue: CatalogueSource = {
    search: (query: string) => {
      calls.push('search');
      return fixtures.search(query);
    },
    trending: () => {
      calls.push('trending');
      return fixtures.trending();
    },
    details: (ref: CatalogueRef, language) => {
      calls.push('details');
      return fixtures.details(ref, language);
    },
    similar: (ref: CatalogueRef, language) => {
      calls.push('similar');
      return fixtures.similar(ref, language);
    },
  };
  return { catalogue, calls };
}

function requestsSoFar(count: number) {
  const seen: { ip: string; windowSeconds: number }[] = [];
  const requests: RequestCounter = {
    count: async (ip, windowSeconds) => {
      seen.push({ ip, windowSeconds });
      return count;
    },
  };
  return { requests, seen };
}

function setup(requests: RequestCounter, now = new Date('2026-12-19T10:07:30Z')) {
  const { catalogue, calls } = countingCatalogue();
  const { lines: logs, log } = recordedLog();
  const get = (path: string, headers: Record<string, string> = {}) =>
    handleCatalogueRequest(new Request(`http://localhost/catalogue${path}`, { headers }), {
      catalogue,
      today,
      requests,
      now: () => now,
      log,
    });
  return { get, calls, logs };
}

const FROM_AN_IP = { 'x-forwarded-for': '203.0.113.7, 10.0.0.1' };

describe('the per-IP cap', () => {
  it('counts the request against the first address in x-forwarded-for, in a ten-minute window', async () => {
    const counter = requestsSoFar(1);
    const { get } = setup(counter.requests);
    await get('/search?language=fr&q=signal', FROM_AN_IP);
    expect(counter.seen).toEqual([{ ip: '203.0.113.7', windowSeconds: 600 }]);
  });

  it('sends the 300th request in a window to TMDB', async () => {
    const { get, calls } = setup(requestsSoFar(300).requests);
    const res = await get('/search?language=fr&q=signal', FROM_AN_IP);
    expect(res.status).toBe(200);
    expect(calls).toEqual(['search']);
  });

  it('answers the 301st with 429, Retry-After until the window ends and the CORS headers, without TMDB', async () => {
    const { get, calls } = setup(requestsSoFar(301).requests);
    const res = await get('/media/movie/100005?language=fr', FROM_AN_IP);
    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBe('150');
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(res.headers.get('Cache-Control')).toBeNull();
    expect(calls).toEqual([]);
  });

  it('counts a Similar Media read like any other, refusing the 301st without TMDB', async () => {
    const under = setup(requestsSoFar(300).requests);
    expect((await under.get('/media/movie/100005/similar?language=fr', FROM_AN_IP)).status).toBe(
      200,
    );
    expect(under.calls).toEqual(['similar']);

    const over = setup(requestsSoFar(301).requests);
    const res = await over.get('/media/movie/100005/similar?language=fr', FROM_AN_IP);
    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBe('150');
    expect(over.calls).toEqual([]);
  });

  it('serves the request when the counter fails, and logs it', async () => {
    const failing: RequestCounter = { count: async () => Promise.reject(new Error('db down')) };
    const { get, calls, logs } = setup(failing);
    const res = await get('/trending?language=fr', FROM_AN_IP);
    expect(res.status).toBe(200);
    expect(calls).toEqual(['trending']);
    expect(logs).toEqual([expect.stringMatching(/count/)]);
  });

  it('serves a request without x-forwarded-for uncounted, and logs it', async () => {
    const counter = requestsSoFar(1000);
    const { get, calls, logs } = setup(counter.requests);
    const res = await get('/trending?language=fr');
    expect(res.status).toBe(200);
    expect(counter.seen).toEqual([]);
    expect(calls).toEqual(['trending']);
    expect(logs).toEqual([expect.stringMatching(/served uncounted/)]);
  });

  it('does not count a CORS preflight or a request it cannot route', async () => {
    const counter = requestsSoFar(1000);
    const { get } = setup(counter.requests);
    await get('/popular?language=fr', FROM_AN_IP);
    await handleCatalogueRequest(
      new Request('http://localhost/catalogue/trending', {
        method: 'OPTIONS',
        headers: FROM_AN_IP,
      }),
      { catalogue: countingCatalogue().catalogue, today, ...uncapped, requests: counter.requests },
    );
    expect(counter.seen).toEqual([]);
  });
});
