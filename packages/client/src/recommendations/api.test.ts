import { type Client, createClient } from '@watchline/client';
import { answerWith, memoryStorage, readRows } from '../fakeSupabase';
import { fetchRecommendations } from './api';

function recommendationRow(id: string) {
  return {
    id,
    sender_id: 'u1',
    recipient_id: 'u2',
    media_id: 'm1',
    media: { id: 'm1', title: 'Severance' },
    sender: { id: 'u1', username: 'alice', avatar_url: null },
    recipient: { id: 'u2', username: 'bob', avatar_url: null },
    inbox: null,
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

const ids = (rows: { id: string }[]) => rows.map((r) => r.id);

describe('fetchRecommendations', () => {
  it('reads every Recommendation sent or received over several pages, once each', async () => {
    const rows = ['r3', 'r5', 'r1', 'r4', 'r2'].map(recommendationRow);
    const requests = answerWith(({ path }) => ({ body: readRows(rows, path) }));

    const recommendations = await fetchRecommendations(client, 'fr', 2);

    expect(ids(recommendations)).toEqual(['r1', 'r2', 'r3', 'r4', 'r5']);
    expect(recommendations[0]).toMatchObject({ media: { title: 'Severance' }, inbox: null });
    expect(requests).toHaveLength(3);
    expect(requests[0].path).toContain('order=id.asc');
  });

  it.each([
    ['fr', 'The Office', 'Le Bureau'],
    ['en', 'The Office', 'The Office'],
    ['en', null, 'Le Bureau'],
  ] as const)(
    'reads the title a reader in %s reads (English %s): %s',
    async (language, english, shown) => {
      const row = {
        ...recommendationRow('r1'),
        media: { id: 'm1', title: 'Le Bureau', title_en: english },
      };
      answerWith(({ path }) => ({ body: readRows([row], path) }));

      const [recommendation] = await fetchRecommendations(client, language);

      expect(recommendation.media.title).toBe(shown);
    },
  );

  it('returns none when there are none', async () => {
    answerWith(({ path }) => ({ body: readRows([], path) }));

    await expect(fetchRecommendations(client, 'fr')).resolves.toEqual([]);
  });

  it('throws when a page fails', async () => {
    answerWith(() => ({ status: 500, body: { message: 'boom', code: 'XX000' } }));

    await expect(fetchRecommendations(client, 'fr')).rejects.toMatchObject({ message: 'boom' });
  });
});
