import { adminFailing, adminReading } from '../_shared/fakeAdmin';
import { READ_PAGE_SIZE } from '../_shared/pages';
import { supabaseDigestStore } from './store';

describe('supabaseDigestStore', () => {
  const store = supabaseDigestStore(adminFailing('timeout'));

  it.each([
    ['due users', () => store.dueUsers(null, 200)],
    ['digest items', () => store.items(['alice'])],
  ])('throws when reading %s fails', async (what, read) => {
    await expect(read()).rejects.toThrow(`${what}`);
  });

  it('reads one page of due users from digest_due_users', async () => {
    const { admin, reads } = adminReading([{ user_id: 'alice' }]);

    await expect(supabaseDigestStore(admin).dueUsers('aaron', 200)).resolves.toEqual(['alice']);
    expect(reads()).toEqual([
      {
        path: '/rest/v1/rpc/digest_due_users',
        args: { after: 'aaron', page_size: 200 },
        query: {},
      },
    ]);
  });

  it("reads a page of users' titles of today from digest_items in one call, by user, in each Language", async () => {
    const { admin, reads } = adminReading([
      {
        user_id: 'alice',
        kind: 'episode',
        title: 'Les Veilleurs',
        title_en: 'The Watchers',
        episode_title: 'Minuit',
        episode_title_en: 'Midnight',
        media_id: 'veilleurs',
      },
      {
        user_id: 'alice',
        kind: 'release',
        title: 'Comète',
        title_en: 'Comet',
        media_id: 'comete',
      },
      { user_id: 'bob', kind: 'premiere', title: 'Bureau 14', title_en: null, media_id: 'bureau' },
    ]);

    await expect(supabaseDigestStore(admin).items(['alice', 'bob', 'carol'])).resolves.toEqual({
      alice: [
        { kind: 'episode', title: 'Les Veilleurs', title_en: 'The Watchers' },
        { kind: 'release', title: 'Comète', title_en: 'Comet' },
      ],
      bob: [{ kind: 'premiere', title: 'Bureau 14', title_en: null }],
    });
    expect(reads()).toEqual([
      {
        path: '/rest/v1/rpc/digest_items',
        args: { p_users: ['alice', 'bob', 'carol'] },
        query: {
          order: 'user_id.asc,title.asc,entry_id.asc',
          offset: '0',
          limit: `${READ_PAGE_SIZE}`,
        },
      },
    ]);
  });

  it('reads a page with more titles than the Data API answers at once, a range at a time', async () => {
    const rows = Array.from({ length: 1200 }, (_, i) => ({
      user_id: `user-${String(Math.floor(i / 6)).padStart(3, '0')}`,
      kind: 'release',
      title: `Film ${i}`,
    }));
    const { admin, reads } = adminReading(rows);

    const items = await supabaseDigestStore(admin).items(['user-000']);

    expect(Object.values(items).flat()).toHaveLength(1200);
    expect(reads().map(({ query }) => [Number(query.offset), Number(query.limit)])).toEqual([
      [0, READ_PAGE_SIZE],
      [READ_PAGE_SIZE, READ_PAGE_SIZE],
      [2 * READ_PAGE_SIZE, READ_PAGE_SIZE],
    ]);
  });
});
