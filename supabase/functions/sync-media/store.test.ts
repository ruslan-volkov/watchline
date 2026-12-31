import { adminReading } from '../_shared/fakeAdmin';
import { supabaseMediaStore } from './store';

describe('the Media due for a scheduled run', () => {
  it('are all read past the 1000 rows the Data API answers with, in the order it gave', async () => {
    const due = Array.from({ length: 1001 }, (_, i) => `media-${i}`);
    const { admin, reads } = adminReading(due);

    await expect(supabaseMediaStore(admin).due('nightly')).resolves.toEqual(due);
    expect(reads().map(({ path }) => path)).toEqual(Array(3).fill('/rest/v1/rpc/due_media'));
  });

  it('are listed once when a Media tracked between two pages pushes one onto the next', async () => {
    const due = Array.from({ length: 501 }, (_, i) => `media-${i}`);
    const { admin } = adminReading((offset) => (offset === 0 ? due : ['just-tracked', ...due]));

    await expect(supabaseMediaStore(admin).due('nightly')).resolves.toEqual(due);
  });
});
