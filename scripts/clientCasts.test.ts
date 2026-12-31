import { lintFixture, type Report, reportsIn } from './lintFixture';

describe('the client cast guard', () => {
  let reports: Report[];

  beforeAll(() => {
    reports = lintFixture('clientCasts');
  });

  it('reports the cast that passed a hand-made object off as a client (eaac878)', () => {
    const path = 'packages/client/src/feedback/useFeedbackFormAtEaac878.test.ts';
    expect(reportsIn(reports, path)).toEqual(['client as unknown as Client']);
  });

  it('reports each way to write the cast once, and leaves other casts', () => {
    expect(reportsIn(reports, 'apps/web/src/lib/spellings.test.ts')).toEqual([
      'fake as Client',
      'fake as unknown as SupabaseClient<Database>',
      "fake as unknown as supabaseJs.SupabaseClient<Database, 'public'>",
      '<Client>fake',
      '<SupabaseClient<Database>>(<unknown>fake)',
      "fake as unknown as import('@watchline/client').Client",
      'fake as unknown as ReturnType<typeof createClient>',
      'fake as never',
      'fake as never',
      '{ rpc } as never',
    ]);
  });

  it('reports a cast to never passed to the client prop, and no other prop', () => {
    expect(reportsIn(reports, 'apps/web/src/lib/provider.test.tsx')).toEqual(['fake as never']);
  });

  it('leaves a real client', () => {
    expect(reportsIn(reports, 'supabase/functions/_shared/real.test.ts')).toEqual([]);
  });
});
