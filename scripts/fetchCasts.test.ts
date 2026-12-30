import { lintFixture, type Report, reportsIn } from './lintFixture';

describe('the fetch cast guard', () => {
  let reports: Report[];

  beforeAll(() => {
    reports = lintFixture('fetchCasts');
  });

  it('reports the cast that let a reply without headers or text() through (3535ae6)', () => {
    const path = 'apps/mobile/src/features/media/loadFailuresAt3535ae6.test.tsx';
    expect(reportsIn(reports, path)).toEqual(['answer as unknown as typeof fetch']);
  });

  it('reports each way to write the cast once, and leaves other casts', () => {
    expect(reportsIn(reports, 'apps/web/src/lib/catalogue.test.ts')).toEqual([
      'fetchMock as never',
      '(async () => ({ ok: true })) as unknown as typeof globalThis.fetch',
      'fetchMock as typeof fetch',
      '<typeof fetch>fetchMock',
    ]);
  });

  it('leaves a fetch the compiler checks', () => {
    expect(reportsIn(reports, 'supabase/functions/_shared/typed.test.ts')).toEqual([]);
  });
});
