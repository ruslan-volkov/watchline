import { lintFixture, type Report, reportsIn } from './lintFixture';

describe('the clock guard', () => {
  let reports: Report[];

  beforeAll(() => {
    reports = lintFixture('clockReads');
  });

  it('reports the erasure run that timed itself on the real clock (6be5122)', () => {
    expect(reportsIn(reports, 'supabase/functions/_shared/erasureIn6be5122.ts')).toEqual([
      'Date.now()',
      'Date.now()',
    ]);
  });

  it('reports a read in code that uses the time, and leaves injected and ignored ones', () => {
    expect(reportsIn(reports, 'packages/client/src/clock.ts')).toEqual([
      'new Date()',
      'new Date()',
      'Date.now()',
      'new Date()',
    ]);
  });

  it('leaves tests alone', () => {
    expect(reportsIn(reports, 'packages/client/src/clock.test.ts')).toEqual([]);
  });
});
