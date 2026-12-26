import { lintFixture, type Report, reportsIn } from './lintFixture';

describe('the request deadline guard', () => {
  let reports: Report[];

  beforeAll(() => {
    reports = lintFixture('deadlines');
  });

  it('reports the push to Expo that could hang its Edge Function (e427ea8)', () => {
    expect(reportsIn(reports, 'supabase/functions/_shared/pushBeforeE427ea8.ts')).toEqual([
      'fetch',
    ]);
  });

  it('reports a request without a signal, and leaves one that passes its caller’s init on', () => {
    expect(reportsIn(reports, 'packages/client/src/requests.ts')).toEqual([
      'fetch',
      'globalThis.fetch',
      'doFetch',
    ]);
  });

  it('leaves tests alone', () => {
    expect(reportsIn(reports, 'packages/client/src/requests.test.ts')).toEqual([]);
  });
});
