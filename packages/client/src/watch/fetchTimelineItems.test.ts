import { type Client, createClient } from '@watchline/client';
import { answerWith, memoryStorage, readRows } from '../fakeSupabase';
import { fetchTimelineItems } from './api';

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
    title_en: 'Comet',
    episode_title_en: null,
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

    const items = await fetchTimelineItems(client, 'fr', 2);

    expect(items.map((i) => i.entryId)).toEqual(['e1', 'e2', 'e3', 'e4', 'e5']);
    expect(items[0]).toMatchObject({ mediaId: 'm-e1', kind: 'release', episode: null });
    expect(requests).toHaveLength(3);
    expect(requests[0].path).toMatch(/^\/rest\/v1\/rpc\/timeline_items/);
  });

  it.each([
    ['fr', 'Comet', 'The Handover', 'Comète', 'La relève'],
    ['en', 'Comet', 'The Handover', 'Comet', 'The Handover'],
    ['en', null, null, 'Comète', 'La relève'],
  ] as const)(
    'reads the titles a reader in %s reads (English %s, %s): %s, %s',
    async (language, english, episodeEnglish, shown, episodeShown) => {
      const row = {
        ...itemRow('e1', '2026-03-01'),
        kind: 'episode',
        season_number: 1,
        episode_number: 2,
        episode_title: 'La relève',
        title_en: english,
        episode_title_en: episodeEnglish,
      };
      answerWith(({ path }) => ({ body: readRows([row], path) }));

      const [item] = await fetchTimelineItems(client, language);

      expect(item.title).toBe(shown);
      expect(item.episode).toEqual({ seasonNumber: 1, episodeNumber: 2, title: episodeShown });
    },
  );

  it('returns no items when nothing is coming up', async () => {
    answerWith(({ path }) => ({ body: readRows([], path) }));

    await expect(fetchTimelineItems(client, 'fr')).resolves.toEqual([]);
  });

  it('throws when a page fails', async () => {
    answerWith(() => ({ status: 500, body: { message: 'boom', code: 'XX000' } }));

    await expect(fetchTimelineItems(client, 'fr')).rejects.toMatchObject({ message: 'boom' });
  });
});
