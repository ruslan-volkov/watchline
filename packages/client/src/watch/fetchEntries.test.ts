import { type Client, createClient } from '@watchline/client';
import { answerWith, memoryStorage, readRows } from '../fakeSupabase';
import { fetchEntries } from './api';

const media = { id: 'm1', title: 'Severance', media_type: 'tv' };

function entryRow(id: string, updatedAt: string) {
  return {
    id,
    user_id: 'u1',
    media_id: 'm1',
    updated_at: updatedAt,
    media,
    watch_entry_notes: null,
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

const ids = (entries: { id: string }[]) => entries.map((e) => e.id);

describe('fetchEntries', () => {
  it('reads every Watch Entry over several pages, newest updated_at first', async () => {
    const rows = [
      entryRow('e1', '2026-03-01T00:00:00Z'),
      entryRow('e2', '2026-05-01T00:00:00Z'),
      entryRow('e3', '2026-01-01T00:00:00Z'),
      entryRow('e4', '2026-04-01T00:00:00Z'),
      entryRow('e5', '2026-02-01T00:00:00Z'),
    ];
    const requests = answerWith(({ path }) => ({ body: readRows(rows, path) }));

    const entries = await fetchEntries(client, 'u1', 'fr', 2);

    expect(ids(entries)).toEqual(['e2', 'e4', 'e1', 'e5', 'e3']);
    expect(entries[0]).toMatchObject({ media, notes: null });
    expect(requests).toHaveLength(3);
    expect(requests[0].path).toContain('user_id=eq.u1');
  });

  it('reads each Watch Entry once when one is written between two pages', async () => {
    const rows = [
      entryRow('e1', '2026-04-01T00:00:00Z'),
      entryRow('e2', '2026-03-01T00:00:00Z'),
      entryRow('e3', '2026-02-01T00:00:00Z'),
      entryRow('e4', '2026-01-01T00:00:00Z'),
    ];
    let pagesRead = 0;
    answerWith(({ path }) => {
      const body = readRows(rows, path);
      pagesRead += 1;
      if (pagesRead === 1) rows[3] = entryRow('e4', '2026-06-01T00:00:00Z');
      return { body };
    });

    const entries = await fetchEntries(client, 'u1', 'fr', 2);

    expect(ids(entries)).toEqual(['e4', 'e1', 'e2', 'e3']);
  });

  it.each([
    ['fr', 'The Office', 'Le Bureau'],
    ['en', 'The Office', 'The Office'],
    ['en', null, 'Le Bureau'],
  ] as const)(
    'reads the title a reader in %s reads (English %s): %s',
    async (language, english, shown) => {
      const row = {
        ...entryRow('e1', '2026-03-01T00:00:00Z'),
        media: { ...media, title: 'Le Bureau', title_en: english },
      };
      answerWith(({ path }) => ({ body: readRows([row], path) }));

      const [entry] = await fetchEntries(client, 'u1', language);

      expect(entry.media.title).toBe(shown);
    },
  );

  it('returns no entries for a user with none', async () => {
    answerWith(({ path }) => ({ body: readRows([], path) }));

    await expect(fetchEntries(client, 'u1', 'fr')).resolves.toEqual([]);
  });

  it('throws when a page fails', async () => {
    answerWith(() => ({ status: 500, body: { message: 'boom', code: 'XX000' } }));

    await expect(fetchEntries(client, 'u1', 'fr')).rejects.toMatchObject({ message: 'boom' });
  });
});
