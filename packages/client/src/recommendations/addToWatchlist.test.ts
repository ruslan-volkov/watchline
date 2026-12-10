import { EntryError } from '@watchline/domain';

import { AddedButNotMarked, addToWatchlist } from './addToWatchlist';

/** A Track and a markAdded that record their calls, and fail with the error given. */
function steps(fail: { track?: unknown; mark?: unknown } = {}) {
  const calls: string[] = [];
  return {
    calls,
    track: async () => {
      calls.push('track');
      if (fail.track) throw fail.track;
    },
    markAdded: async () => {
      calls.push('markAdded');
      if (fail.mark) throw fail.mark;
    },
  };
}

describe('addToWatchlist', () => {
  it('Tracks the Media, then tells the sender it was added', async () => {
    const s = steps();

    await addToWatchlist(s);

    expect(s.calls).toEqual(['track', 'markAdded']);
  });

  it('fails with the Track’s own error when the server refuses it, and tells the sender nothing', async () => {
    const refused = new EntryError('entry_not_found', []);
    const s = steps({ track: refused });

    await expect(addToWatchlist(s)).rejects.toBe(refused);
    expect(s.calls).toEqual(['track']);
  });

  it('fails with the network error of a Track that never reached the server', async () => {
    const offline = new Error('Network request failed');

    await expect(addToWatchlist(steps({ track: offline }))).rejects.toBe(offline);
  });

  it('keeps the Watch Entry and fails as added but not marked when the sender cannot be told', async () => {
    const offline = new Error('Network request failed');
    const s = steps({ mark: offline });

    const failure = await addToWatchlist(s).catch((e: unknown) => e);

    expect(failure).toBeInstanceOf(AddedButNotMarked);
    expect((failure as AddedButNotMarked).cause).toBe(offline);
    expect(s.calls).toEqual(['track', 'markAdded']);
  });
});
