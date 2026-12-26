import { lintFixture, type Report, reportsIn } from './lintFixture';

describe('the ignored Supabase error guard', () => {
  let reports: Report[];

  beforeAll(() => {
    reports = lintFixture('ignoredErrors');
  });

  it('reports a call whose data is taken without its error, or whose whole result is dropped', () => {
    expect(reportsIn(reports, 'packages/client/src/ignored.ts')).toEqual([
      '{ data: entries }',
      '{ data: media, count }',
      '{ data: { session } }',
      '{ data: error }',
      '{ status, data: rows = [] }',
      "(await client.from('media').select('title').single()).data",
      '{ data }',
      "await client.from('push_tokens').delete().eq('user_id', userId);",
      "await client.functions.invoke('sync-media');",
      "await client.storage.from('avatars').remove([userId]);",
      'await client.auth.signOut();',
    ]);
  });

  it('reports the profile read that sent signed-in Users to onboarding (371ed3d)', () => {
    expect(reportsIn(reports, 'packages/client/src/profileReadBefore371ed3d.ts')).toEqual([
      '{ data }',
    ]);
  });

  it('reports a query written over several lines in an Edge Function', () => {
    expect(reportsIn(reports, 'supabase/functions/recommend-media/index.ts')).toEqual([
      '{ data: rec }',
    ]);
  });

  it('leaves handled errors, .throwOnError(), ignored lines, other libraries and tests alone', () => {
    expect(reportsIn(reports, 'packages/client/src/handled.ts')).toEqual([]);
    expect(reportsIn(reports, 'packages/client/src/ignored.test.ts')).toEqual([]);
  });
});
