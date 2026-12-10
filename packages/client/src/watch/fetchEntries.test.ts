import { type Client, createClient } from '../createClient';
import { answerWith, memoryStorage, readRows } from '../fakeSupabase';
import { fetchEntries } from './api';

const media = { id: 'm1', title: 'Severance', media_type: 'tv' };

/** A Watch Entry of user u1 as PostgREST returns it, last written at `updatedAt`. */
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

    const entries = await fetchEntries(client, 'u1', 2);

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
      // After the first page, the user rates e4, so it becomes the newest entry.
      if (pagesRead === 1) rows[3] = entryRow('e4', '2026-06-01T00:00:00Z');
      return { body };
    });

    const entries = await fetchEntries(client, 'u1', 2);

    expect(ids(entries)).toEqual(['e4', 'e1', 'e2', 'e3']);
  });

  it('returns no entries for a user with none', async () => {
    answerWith(({ path }) => ({ body: readRows([], path) }));

    await expect(fetchEntries(client, 'u1')).resolves.toEqual([]);
  });

  it('throws when a page fails', async () => {
    answerWith(() => ({ status: 500, body: { message: 'boom', code: 'XX000' } }));

    await expect(fetchEntries(client, 'u1')).rejects.toMatchObject({ message: 'boom' });
  });
});
