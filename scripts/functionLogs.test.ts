import { createLog } from '../supabase/functions/_shared/log.ts';
import { lintFixture, type Report, reportsIn } from './lintFixture';

describe('the Edge Function log guard', () => {
  let reports: Report[];

  beforeAll(() => {
    reports = lintFixture('functionLogs');
  });

  it('reports the catalogue function that logged the request address (before 952a7a6)', () => {
    expect(
      reportsIn(reports, 'supabase/functions/catalogue/indexBefore952a7a6.ts').filter(
        (text) => text === 'console',
      ),
    ).toHaveLength(4);
  });

  it('reports every other way to print', () => {
    expect(reportsIn(reports, 'supabase/functions/_shared/printing.ts')).toEqual([
      "'node:console'",
      "'node:process'",
      'console',
      'globalThis.console',
      'console',
      'console',
      'Deno.stderr',
      'process.stdout',
    ]);
  });

  it('leaves the logger itself and tests alone', () => {
    expect(reportsIn(reports, 'supabase/functions/_shared/log.ts')).toEqual([]);
    expect(reportsIn(reports, 'supabase/functions/_shared/printing.test.ts')).toEqual([]);
  });
});

describe('the types of the Edge Function log', () => {
  it('take only text written in the code and the listed facts', () => {
    const silent = () => {};
    const log = createLog('things', { info: silent, warn: silent, error: silent });
    const req = new Request('https://example.test/search?q=zanzibar');

    log.warn('search failed');
    // @ts-expect-error
    log.warn(req.url);
    // @ts-expect-error
    log.warn(`search failed ${req.url}`);
    // @ts-expect-error
    log.warn('search failed', req.url);
    // @ts-expect-error
    log.warn('search failed', { facts: { address: req.url } });
  });
});
