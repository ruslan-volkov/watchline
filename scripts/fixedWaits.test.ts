import { lintFixture, type Report, reportsIn } from './lintFixture';

describe('the fixed wait guard', () => {
  let reports: Report[];

  beforeAll(() => {
    reports = lintFixture('fixedWaits');
  });

  it('reports the waits that made the pool test flake (ccd0051)', () => {
    expect(reportsIn(reports, 'supabase/functions/_shared/poolBeforeCcd0051.test.ts')).toEqual([
      'setTimeout(resolve, item === 2 ? 0 : 5)',
      'setTimeout(resolve, 20)',
    ]);
  });

  it('reports a wait in a fake, and leaves the flush of pending promises', () => {
    expect(reportsIn(reports, 'apps/mobile/src/lib/fakeClient.ts')).toEqual([
      'setTimeout(resolve, 50)',
    ]);
  });

  it('leaves the app’s own timers alone', () => {
    expect(reportsIn(reports, 'apps/mobile/src/lib/toast.ts')).toEqual([]);
  });
});
