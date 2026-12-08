import { readLatencyConfig, readLatencyPlan } from './config';

describe('the measurement’s configuration, from the environment', () => {
  const env = {
    LATENCY_SUPABASE_URL: 'https://staging.supabase.co/',
    LATENCY_SUPABASE_ANON_KEY: 'anon-key',
    LATENCY_TMDB_ACCESS_TOKEN: 'tmdb-token',
  };

  it('reads staging’s address, its anon key and the TMDB token', () => {
    expect(readLatencyConfig(env)).toEqual({
      supabaseUrl: 'https://staging.supabase.co',
      anonKey: 'anon-key',
      tmdbToken: 'tmdb-token',
    });
  });

  it('names every variable that is missing or blank', () => {
    expect(() =>
      readLatencyConfig({
        LATENCY_SUPABASE_URL: 'https://staging.supabase.co',
        LATENCY_TMDB_ACCESS_TOKEN: ' ',
      }),
    ).toThrow('LATENCY_SUPABASE_ANON_KEY, LATENCY_TMDB_ACCESS_TOKEN');
  });

  it('rejects an address that is not one', () => {
    expect(() => readLatencyConfig({ ...env, LATENCY_SUPABASE_URL: 'staging' })).toThrow(
      /LATENCY_SUPABASE_URL/,
    );
  });
});

describe('the measurement’s plan, from the page’s query string', () => {
  it('measures 20 warm rounds and 3 cold starts after 2 minutes idle by default', () => {
    const plan = readLatencyPlan(new URLSearchParams());

    expect(plan).toMatchObject({
      warmRounds: 20,
      coldRounds: 3,
      idleMs: 120_000,
      gapMs: 250,
      details: { mediaType: 'tv', tmdbId: 95396 },
    });
    expect(plan.searches.length).toBeGreaterThanOrEqual(20);
  });

  it('takes the rounds, the idle time and the Media from the query string', () => {
    const plan = readLatencyPlan(
      new URLSearchParams('rounds=50&cold=0&idle=300&details=movie/438631'),
    );

    expect(plan).toMatchObject({
      warmRounds: 50,
      coldRounds: 0,
      idleMs: 300_000,
      details: { mediaType: 'movie', tmdbId: 438631 },
    });
  });

  it('rejects what doesn’t parse rather than measuring something else', () => {
    expect(() => readLatencyPlan(new URLSearchParams('rounds='))).toThrow(/rounds/);
    expect(() => readLatencyPlan(new URLSearchParams('rounds=0'))).toThrow(/rounds/);
    expect(() => readLatencyPlan(new URLSearchParams('cold=-1'))).toThrow(/cold/);
    expect(() => readLatencyPlan(new URLSearchParams('idle=1.5'))).toThrow(/idle/);
    expect(() => readLatencyPlan(new URLSearchParams('details=person/1'))).toThrow(/details/);
    expect(() => readLatencyPlan(new URLSearchParams('details=tv/0'))).toThrow(/details/);
  });
});
