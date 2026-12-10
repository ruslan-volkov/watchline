import { type Client, createClient } from '../createClient';
import { answerWith, memoryStorage, readRows } from '../fakeSupabase';
import { fetchFriendActivity, fetchFriendsWatching } from './api';

let client: Client;
const realFetch = global.fetch;

beforeEach(() => {
  client = createClient({
    storage: memoryStorage(),
    url: 'http://127.0.0.1:54321',
    anonKey: 'anon-key',
  });
});

afterEach(() => {
  client.auth.stopAutoRefresh();
  global.fetch = realFetch;
});

describe('fetchFriendsWatching', () => {
  it("reads each Friend's latest Watching entry through friends_watching", async () => {
    const requests = answerWith(() => ({
      body: [
        {
          id: 'e1',
          user_id: 'ana',
          status: 'watching',
          rating: 4.5,
          last_activity_at: '2026-02-01T10:00:00+00:00',
          tmdb_id: 95396,
          media_type: 'tv',
          title: 'Severance',
          poster_path: '/sev.jpg',
        },
      ],
    }));

    await expect(fetchFriendsWatching(client)).resolves.toEqual([
      {
        id: 'e1',
        user_id: 'ana',
        status: 'watching',
        rating: 4.5,
        last_activity_at: '2026-02-01T10:00:00+00:00',
        media: { tmdb_id: 95396, media_type: 'tv', title: 'Severance', poster_path: '/sev.jpg' },
      },
    ]);
    expect(requests).toEqual([
      expect.objectContaining({
        path: expect.stringMatching(/^\/rest\/v1\/rpc\/friends_watching/),
      }),
    ]);
  });

  it('reads every Friend when there are more than one page of them', async () => {
    const rows = ['f3', 'f1', 'f5', 'f2', 'f4'].map((user_id) => ({
      id: `e-${user_id}`,
      user_id,
      status: 'watching',
      rating: null,
      last_activity_at: '2026-02-01T10:00:00+00:00',
      tmdb_id: 1,
      media_type: 'tv',
      title: user_id,
      poster_path: null,
    }));
    const requests = answerWith(({ path }) => ({ body: readRows(rows, path) }));

    const entries = await fetchFriendsWatching(client, 2);

    expect(entries.map((e) => e.user_id).sort()).toEqual(['f1', 'f2', 'f3', 'f4', 'f5']);
    expect(requests).toHaveLength(3);
    expect(requests[0].path).toContain('order=user_id');
  });

  it('throws when the database refuses the read', async () => {
    answerWith(() => ({ status: 500, body: { message: 'boom', code: 'XX000' } }));

    await expect(fetchFriendsWatching(client)).rejects.toMatchObject({ message: 'boom' });
  });
});

/** One of the Friend's Watch Entries as PostgREST returns it, last active at `at`. */
function activityRow(id: string, at: string) {
  return {
    id,
    user_id: 'ana',
    status: 'completed',
    rating: null,
    last_activity_at: at,
    media: { tmdb_id: Number(id.slice(1)), media_type: 'movie', title: id, poster_path: null },
  };
}

const ids = (entries: { id: string }[]) => entries.map((e) => e.id);

describe('fetchFriendActivity', () => {
  it("reads a Friend's whole library over several pages, newest Activity first", async () => {
    const rows = [
      activityRow('e1', '2026-03-01T00:00:00Z'),
      activityRow('e2', '2026-05-01T00:00:00Z'),
      activityRow('e3', '2026-01-01T00:00:00Z'),
      activityRow('e4', '2026-04-01T00:00:00Z'),
      activityRow('e5', '2026-02-01T00:00:00Z'),
    ];
    const requests = answerWith(({ path }) => ({ body: readRows(rows, path) }));

    const entries = await fetchFriendActivity(client, 'ana', 2);

    expect(ids(entries)).toEqual(['e2', 'e4', 'e1', 'e5', 'e3']);
    expect(requests).toHaveLength(3);
    expect(requests[0].path).toContain('user_id=eq.ana');
  });

  it('reads each entry once when the Friend Marks one between two pages', async () => {
    const rows = [
      activityRow('e1', '2026-04-01T00:00:00Z'),
      activityRow('e2', '2026-03-01T00:00:00Z'),
      activityRow('e3', '2026-02-01T00:00:00Z'),
      activityRow('e4', '2026-01-01T00:00:00Z'),
    ];
    let pagesRead = 0;
    answerWith(({ path }) => {
      const body = readRows(rows, path);
      pagesRead += 1;
      // After the first page, the Friend Marks an episode of e4: it becomes the latest.
      if (pagesRead === 1) rows[3] = activityRow('e4', '2026-06-01T00:00:00Z');
      return { body };
    });

    const entries = await fetchFriendActivity(client, 'ana', 2);

    expect(ids(entries)).toEqual(['e4', 'e1', 'e2', 'e3']);
  });

  it('throws when a page fails', async () => {
    answerWith(() => ({ status: 500, body: { message: 'boom', code: 'XX000' } }));

    await expect(fetchFriendActivity(client, 'ana')).rejects.toMatchObject({ message: 'boom' });
  });
});
