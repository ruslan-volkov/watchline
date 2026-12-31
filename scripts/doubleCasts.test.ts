import { lintFixture, type Report, reportsIn } from './lintFixture';

describe('the double cast guard', () => {
  let reports: Report[];

  beforeAll(() => {
    reports = lintFixture('doubleCasts');
  });

  it('reports the casts that hid the row types of the copy and the Timeline (0413966)', () => {
    expect(reportsIn(reports, 'packages/client/src/watch/apiAt0413966.ts')).toEqual([
      'data as unknown as PostgrestCopyRow',
      '(data ?? []) as unknown as TimelineItemRow[]',
    ]);
  });

  it('reports each way to write the cast once', () => {
    expect(reportsIn(reports, 'packages/client/src/casts.ts')).toEqual([
      'data as unknown as MediaRow',
      '(data ?? []) as unknown as MediaRow[]',
      '(data as unknown) as MediaRow',
      'data as object as MediaRow',
      'media.seasons as unknown as SeasonRow[]',
      '<MediaRow>(<unknown>data)',
      '<MediaRow>(data as unknown)',
      'data as never',
      'data as never[]',
      '<never>data',
    ]);
  });

  it('leaves typed answers, single casts, ignored lines, tests, fakes and Edge Functions', () => {
    expect(reportsIn(reports, 'packages/client/src/typed.ts')).toEqual([]);
    expect(reportsIn(reports, 'packages/client/src/typed.test.ts')).toEqual([]);
    expect(reportsIn(reports, 'packages/client/src/fakeBackend.ts')).toEqual([]);
    expect(reportsIn(reports, 'supabase/functions/recommend-media/handler.ts')).toEqual([]);
  });
});
