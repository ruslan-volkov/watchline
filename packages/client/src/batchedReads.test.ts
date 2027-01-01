import { batchedReads } from './batchedReads';

describe('batchedReads', () => {
  it('reads the keys asked for in the same tick once, each key once', async () => {
    const readAll = jest.fn(async (keys: string[]) => new Map(keys.map((k) => [k, k.length])));
    const lengthOf = batchedReads(readAll, 0);

    const lengths = await Promise.all([lengthOf('a'), lengthOf('bb'), lengthOf('a')]);

    expect(lengths).toEqual([1, 2, 1]);
    expect(readAll.mock.calls).toEqual([[['a', 'bb']]]);
  });

  it('answers the fallback for a key the read did not find', async () => {
    const read = batchedReads(async () => new Map([['found', 1]]), -1);

    await expect(Promise.all([read('found'), read('gone')])).resolves.toEqual([1, -1]);
  });

  it('fails every key of a read that fails', async () => {
    const read = batchedReads<string, number>(async () => {
      throw new Error('down');
    }, 0);

    const results = await Promise.allSettled([read('a'), read('b')]);

    expect(results.map((r) => r.status)).toEqual(['rejected', 'rejected']);
  });

  it('starts a new read for keys asked for after the first one left', async () => {
    const readAll = jest.fn(async (keys: string[]) => new Map(keys.map((k) => [k, 1])));
    const read = batchedReads(readAll, 0);

    await read('a');
    await read('b');

    expect(readAll.mock.calls).toEqual([[['a']], [['b']]]);
  });
});
