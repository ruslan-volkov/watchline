import { lintFixture, type Report, reportsIn } from './lintFixture';

describe('the unpaged read guard', () => {
  let reports: Report[];

  beforeAll(() => {
    reports = lintFixture('unpagedReads');
  });

  it('reports the read that cut a list of Watch Entries at 1000 (60e2727)', () => {
    expect(reportsIn(reports, 'packages/client/src/entriesBefore60e2727.ts')).toHaveLength(1);
  });

  it('reports a read in an Edge Function', () => {
    expect(reportsIn(reports, 'supabase/functions/recommend-media/index.ts')).toEqual([
      "await admin.from('friendships').select('user_id, friend_id')",
    ]);
  });

  it('leaves paged, limited, single, counted, changed and ignored rows alone', () => {
    expect(reportsIn(reports, 'packages/client/src/bounded.ts')).toEqual([]);
  });
});
