import type { Timing } from './measure';
import { latencyReport, summarize } from './report';

const warm = (endpoint: Timing['endpoint'], route: Timing['route'], ms: number): Timing => ({
  endpoint,
  route,
  phase: 'warm',
  ms,
});

/** 1 to 20 ms: p50 is the 10th, p95 the 19th (nearest rank). */
const oneToTwenty = Array.from({ length: 20 }, (_, i) => warm('search', 'function', i + 1));

describe('summarizing the timings', () => {
  it('gives p50 and p95 by nearest rank, whatever order they came in', () => {
    const [row] = summarize([...oneToTwenty].reverse());

    expect(row).toEqual({
      endpoint: 'search',
      route: 'function',
      phase: 'warm',
      count: 20,
      failed: 0,
      p50: 10,
      p95: 19,
    });
  });

  it('takes the only sample as both percentiles', () => {
    expect(summarize([warm('trending', 'tmdb', 42)])[0]).toMatchObject({ p50: 42, p95: 42 });
  });

  it('keeps cold starts, each Route and each request apart, in a fixed order', () => {
    const rows = summarize([
      warm('details', 'tmdb', 300),
      { endpoint: 'search', route: 'function', phase: 'cold', ms: 900 },
      warm('search', 'tmdb', 80),
      warm('search', 'function', 150),
    ]);

    expect(rows.map((r) => [r.endpoint, r.route, r.phase, r.p50])).toEqual([
      ['search', 'function', 'warm', 150],
      ['search', 'tmdb', 'warm', 80],
      ['details', 'tmdb', 'warm', 300],
      ['search', 'function', 'cold', 900],
    ]);
  });

  it('counts failures beside the times, with no percentile when nothing answered', () => {
    const [row] = summarize([
      { endpoint: 'trending', route: 'function', phase: 'warm', error: 'HTTP 502' },
    ]);

    expect(row).toEqual({
      endpoint: 'trending',
      route: 'function',
      phase: 'warm',
      count: 0,
      failed: 1,
      p50: null,
      p95: null,
    });
  });
});

const context = {
  where: 'Phone, Safari, 4G',
  userAgent: 'Mozilla/5.0 (iPhone)',
  at: '2026-12-08T10:00:00.000Z',
  idleMs: 120_000,
};

describe('the report posted on #55', () => {
  it('is within the budget when warm Search through the function has p95 ≤ 400 ms', () => {
    const timings = Array.from({ length: 20 }, (_, i) => warm('search', 'function', 300 + i * 5));

    const report = latencyReport(timings, context);

    expect(report).toContain('within the budget');
    expect(report).toContain('p95 390 ms');
  });

  it('is over the budget past 400 ms, cold starts not counted', () => {
    const report = latencyReport(
      [
        warm('search', 'function', 401),
        { endpoint: 'search', route: 'function', phase: 'cold', ms: 100 },
      ],
      context,
    );

    expect(report).toContain('over the budget');
    expect(report).toContain('p95 401 ms');
  });

  it('gives no verdict when warm Search through the function never answered', () => {
    const report = latencyReport(
      [{ endpoint: 'search', route: 'function', phase: 'warm', error: 'HTTP 401' }],
      context,
    );

    expect(report).toContain('no verdict');
  });

  it('says where, when and in which browser it was measured, and lists every row', () => {
    const report = latencyReport(
      [
        warm('search', 'function', 210.4),
        warm('search', 'tmdb', 95.6),
        { endpoint: 'search', route: 'function', phase: 'cold', ms: 1234 },
      ],
      context,
    );

    expect(report).toContain('Phone, Safari, 4G');
    expect(report).toContain('2026-12-08T10:00:00.000Z');
    expect(report).toContain('Mozilla/5.0 (iPhone)');
    expect(report).toContain('| Media Search | Catalogue function | warm | 1 | 0 | 210 | 210 |');
    expect(report).toContain('| Media Search | TMDB directly | warm | 1 | 0 | 96 | 96 |');
    expect(report).toContain(
      '| Media Search | Catalogue function | cold (after 120 s idle) | 1 | 0 | 1234 | 1234 |',
    );
  });

  it('shows a dash for a row where nothing answered', () => {
    const report = latencyReport(
      [{ endpoint: 'details', route: 'tmdb', phase: 'warm', error: 'offline' }],
      context,
    );

    expect(report).toContain('| Media details | TMDB directly | warm | 0 | 1 | – | – |');
  });
});
