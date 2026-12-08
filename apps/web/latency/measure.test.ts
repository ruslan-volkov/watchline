import type { LatencyConfig, LatencyPlan } from './config';
import { measureLatency } from './measure';

const config: LatencyConfig = {
  supabaseUrl: 'https://staging.supabase.co',
  anonKey: 'anon-key',
  tmdbToken: 'tmdb-token',
};

const plan: LatencyPlan = {
  warmRounds: 2,
  coldRounds: 1,
  idleMs: 120_000,
  gapMs: 250,
  searches: ['sev', 'severance'],
  details: { mediaType: 'tv', tmdbId: 95396 },
};

/** A network where each request takes `latency(url)` ms on a fake clock. */
function fakeNetwork(latency: (url: string) => number | Error = () => 100) {
  let clock = 0;
  const requests: { url: string; headers: Record<string, string>; cache?: string }[] = [];
  const sleeps: number[] = [];
  const fetch = async (url: string, init: RequestInit) => {
    requests.push({
      url,
      headers: init.headers as Record<string, string>,
      cache: init.cache,
    });
    const took = latency(url);
    if (took instanceof Error) throw took;
    clock += took;
    const body = url.endsWith('/tv/95396?language=fr-FR')
      ? { seasons: [{ season_number: 0 }, { season_number: 1 }, { season_number: 2 }] }
      : { results: [] };
    return new Response(JSON.stringify(body), { status: url.includes('missing') ? 404 : 200 });
  };
  const deps = {
    fetch,
    now: () => clock,
    sleep: async (ms: number) => {
      sleeps.push(ms);
      clock += ms;
    },
  };
  return { deps, requests, sleeps };
}

describe('measuring the Catalogue function against direct TMDB', () => {
  it('times Search, Trending and details through both, cold starts apart', async () => {
    const { deps } = fakeNetwork((url) => (url.includes('supabase') ? 180 : 90));

    const timings = await measureLatency(config, plan, deps);

    expect(timings.filter((t) => t.phase === 'cold')).toEqual([
      { endpoint: 'search', route: 'function', phase: 'cold', ms: 180 },
      { endpoint: 'search', route: 'tmdb', phase: 'cold', ms: 90 },
    ]);
    const warm = timings.filter((t) => t.phase === 'warm');
    expect(warm).toHaveLength(12);
    expect(warm.filter((t) => t.route === 'function').map((t) => [t.endpoint, t.ms])).toEqual([
      ['search', 180],
      ['trending', 180],
      ['details', 180],
      ['search', 180],
      ['trending', 180],
      ['details', 180],
    ]);
  });

  it('waits idle before each cold start, and a debounce between warm requests', async () => {
    const { deps, sleeps } = fakeNetwork();

    await measureLatency({ ...config }, { ...plan, coldRounds: 2 }, deps);

    expect(sleeps.slice(0, 2)).toEqual([120_000, 120_000]);
    expect(sleeps.slice(2)).toEqual(Array(12).fill(250));
  });

  it('calls the function as the web does, with the anon key and no browser cache', async () => {
    const { deps, requests } = fakeNetwork();

    await measureLatency(config, plan, deps);

    const calls = requests.filter((r) => r.url.startsWith(config.supabaseUrl));
    expect(calls.map((r) => r.url)).toEqual([
      'https://staging.supabase.co/functions/v1/catalogue/search?language=fr&q=sev',
      'https://staging.supabase.co/functions/v1/catalogue/search?language=fr&q=sev',
      'https://staging.supabase.co/functions/v1/catalogue/trending?language=fr',
      'https://staging.supabase.co/functions/v1/catalogue/media/tv/95396?language=fr',
      'https://staging.supabase.co/functions/v1/catalogue/search?language=fr&q=severance',
      'https://staging.supabase.co/functions/v1/catalogue/trending?language=fr',
      'https://staging.supabase.co/functions/v1/catalogue/media/tv/95396?language=fr',
    ]);
    expect(calls[0].headers).toEqual({ apikey: 'anon-key', Authorization: 'Bearer anon-key' });
    expect(calls.every((r) => r.cache === 'no-store')).toBe(true);
  });

  it('calls TMDB as the phone does: a Series’ details wait for its Seasons', async () => {
    const { deps, requests } = fakeNetwork();

    const timings = await measureLatency(config, { ...plan, warmRounds: 1, coldRounds: 0 }, deps);

    const calls = requests.filter((r) => r.url.startsWith('https://api.themoviedb.org'));
    expect(calls.map((r) => r.url)).toEqual([
      'https://api.themoviedb.org/3/search/multi?language=fr-FR&query=sev&include_adult=false&page=1',
      'https://api.themoviedb.org/3/trending/all/week?language=fr-FR',
      'https://api.themoviedb.org/3/tv/95396?language=fr-FR',
      'https://api.themoviedb.org/3/tv/95396/season/1?language=fr-FR',
      'https://api.themoviedb.org/3/tv/95396/season/2?language=fr-FR',
    ]);
    expect(calls[0].headers).toEqual({
      Authorization: 'Bearer tmdb-token',
      accept: 'application/json',
    });
    expect(calls.every((r) => r.cache === 'no-store')).toBe(true);
    // The show, then both Seasons side by side on the fake clock: 100 + 100 + 100.
    const details = timings.find((t) => t.endpoint === 'details' && t.route === 'tmdb');
    expect(details?.ms).toBe(300);
  });

  it('reads a Movie’s details in one TMDB request', async () => {
    const { deps, requests } = fakeNetwork();

    await measureLatency(
      config,
      { ...plan, warmRounds: 1, coldRounds: 0, details: { mediaType: 'movie', tmdbId: 438631 } },
      deps,
    );

    expect(requests.map((r) => r.url).filter((u) => u.includes('438631'))).toEqual([
      'https://staging.supabase.co/functions/v1/catalogue/media/movie/438631?language=fr',
      'https://api.themoviedb.org/3/movie/438631?language=fr-FR',
    ]);
  });

  it('alternates which goes first, so neither always meets a warmer network', async () => {
    const { deps, requests } = fakeNetwork();

    await measureLatency(config, { ...plan, coldRounds: 0 }, deps);

    const trending = requests.filter((r) => r.url.includes('trending')).map((r) => r.url);
    expect(trending[0]).toContain('supabase');
    expect(trending[2]).toContain('themoviedb');
  });

  it('records a failed request as a failure, not as a time', async () => {
    const { deps } = fakeNetwork((url) =>
      url.includes('trending') && url.includes('supabase') ? new TypeError('offline') : 100,
    );

    const timings = await measureLatency(config, { ...plan, warmRounds: 1, coldRounds: 0 }, deps);

    expect(timings.find((t) => t.endpoint === 'trending' && t.route === 'function')).toEqual({
      endpoint: 'trending',
      route: 'function',
      phase: 'warm',
      error: 'offline',
    });
    expect(timings.filter((t) => t.error === undefined)).toHaveLength(5);
  });

  it('counts an error status as a failure', async () => {
    const { deps } = fakeNetwork();

    const timings = await measureLatency(
      config,
      { ...plan, warmRounds: 1, coldRounds: 0, searches: ['missing'] },
      deps,
    );

    expect(timings.filter((t) => t.endpoint === 'search').map((t) => t.error)).toEqual([
      'HTTP 404',
      'HTTP 404',
    ]);
  });

  it('reports each timing as it lands', async () => {
    const { deps } = fakeNetwork();
    const seen: string[] = [];

    await measureLatency(
      config,
      { ...plan, warmRounds: 1 },
      {
        ...deps,
        onTiming: (t) => seen.push(`${t.phase} ${t.endpoint} ${t.route}`),
      },
    );

    expect(seen.slice(0, 3)).toEqual([
      'cold search function',
      'cold search tmdb',
      'warm search function',
    ]);
    expect(seen).toHaveLength(8);
  });
});
