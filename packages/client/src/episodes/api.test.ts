import { type Client, createClient } from '../createClient';
import { answerWith, memoryStorage, readRows } from '../fakeSupabase';
import { fetchProgress, fetchProgressForEntries } from './api';

/** A Mark on Episode `episode` of Season 1, in the Watch Entry `entryId`. */
function markRow(id: string, entryId: string, episode: number) {
  return {
    id,
    entry_id: entryId,
    season_number: 1,
    episode_number: episode,
    watched_at: '2026-01-01',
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

const ids = (marks: { id: string }[]) => marks.map((m) => m.id);

describe('fetchProgress', () => {
  it('reads every Mark of a Watch Entry over several pages, once each', async () => {
    const rows = [
      markRow('p3', 'e1', 3),
      markRow('p1', 'e1', 1),
      markRow('p5', 'e1', 5),
      markRow('p2', 'e1', 2),
      markRow('p4', 'e1', 4),
    ];
    const requests = answerWith(({ path }) => ({ body: readRows(rows, path) }));

    const marks = await fetchProgress(client, 'e1', 2);

    expect(ids(marks)).toEqual(['p1', 'p2', 'p3', 'p4', 'p5']);
    expect(requests).toHaveLength(3);
    expect(requests[0].path).toContain('entry_id=eq.e1');
  });

  it('throws when a page fails', async () => {
    answerWith(() => ({ status: 500, body: { message: 'boom', code: 'XX000' } }));

    await expect(fetchProgress(client, 'e1')).rejects.toMatchObject({ message: 'boom' });
  });
});

describe('fetchProgressForEntries', () => {
  it('reads every Mark of several Watch Entries over several pages, once each', async () => {
    const rows = [
      markRow('p3', 'e2', 1),
      markRow('p1', 'e1', 1),
      markRow('p4', 'e2', 2),
      markRow('p2', 'e1', 2),
      markRow('p5', 'e1', 3),
    ];
    const requests = answerWith(({ path }) => ({ body: readRows(rows, path) }));

    const marks = await fetchProgressForEntries(client, ['e1', 'e2'], 2);

    expect(ids(marks)).toEqual(['p1', 'p2', 'p3', 'p4', 'p5']);
    expect(requests).toHaveLength(3);
    expect(decodeURIComponent(requests[0].path)).toContain('entry_id=in.(e1,e2)');
  });

  it('reads nothing for no Watch Entries', async () => {
    const requests = answerWith(() => ({ body: [] }));

    await expect(fetchProgressForEntries(client, [])).resolves.toEqual([]);
    expect(requests).toEqual([]);
  });

  it('throws when a page fails', async () => {
    answerWith(() => ({ status: 500, body: { message: 'boom', code: 'XX000' } }));

    await expect(fetchProgressForEntries(client, ['e1'])).rejects.toMatchObject({
      message: 'boom',
    });
  });
});
