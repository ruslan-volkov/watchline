import { type Client, createClient } from '../createClient';
import { answerWith, memoryStorage, readRows } from '../fakeSupabase';
import { fetchTimelineItems } from './api';

/** A timeline_items() row for the Watch Entry `entryId`: a Plan to Watch Movie. */
function itemRow(entryId: string, date: string | null) {
  return {
    entry_id: entryId,
    media_id: `m-${entryId}`,
    tmdb_id: 1,
    media_type: 'movie',
    title: 'Comète',
    poster_path: null,
    backdrop_path: null,
    kind: 'release',
    date,
    season_number: null,
    episode_number: null,
    episode_title: null,
  };
}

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

describe('fetchTimelineItems', () => {
  it('reads every Timeline item over several pages, once each', async () => {
    const rows = [
      itemRow('e3', '2026-03-01'),
      itemRow('e5', null),
      itemRow('e1', '2026-05-01'),
      itemRow('e4', '2026-01-01'),
      itemRow('e2', null),
    ];
    const requests = answerWith(({ path }) => ({ body: readRows(rows, path) }));

    const items = await fetchTimelineItems(client, 2);

    expect(items.map((i) => i.entryId)).toEqual(['e1', 'e2', 'e3', 'e4', 'e5']);
    expect(items[0]).toMatchObject({ mediaId: 'm-e1', kind: 'release', episode: null });
    expect(requests).toHaveLength(3);
    expect(requests[0].path).toMatch(/^\/rest\/v1\/rpc\/timeline_items/);
  });

  it('returns no items when nothing is coming up', async () => {
    answerWith(({ path }) => ({ body: readRows([], path) }));

    await expect(fetchTimelineItems(client)).resolves.toEqual([]);
  });

  it('throws when a page fails', async () => {
    answerWith(() => ({ status: 500, body: { message: 'boom', code: 'XX000' } }));

    await expect(fetchTimelineItems(client)).rejects.toMatchObject({ message: 'boom' });
  });
});
