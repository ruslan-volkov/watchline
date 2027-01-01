import { readInBatches, readInPages } from './readInPages';

function rows(count: number) {
  const all = Array.from({ length: count }, (_, i) => i);
  const asked: [number, number][] = [];
  const readPage = async (from: number, to: number) => {
    asked.push([from, to]);
    return all.slice(from, to + 1);
  };
  return { all, asked, readPage };
}

describe('readInPages', () => {
  it('reads every row over several full pages and a short last one', async () => {
    const { asked, readPage } = rows(5);

    await expect(readInPages(readPage, 2)).resolves.toEqual([0, 1, 2, 3, 4]);
    expect(asked).toEqual([
      [0, 1],
      [2, 3],
      [4, 5],
    ]);
  });

  it('reads an exact multiple of the page size, stopping on the empty page after it', async () => {
    const { asked, readPage } = rows(4);

    await expect(readInPages(readPage, 2)).resolves.toEqual([0, 1, 2, 3]);
    expect(asked).toEqual([
      [0, 1],
      [2, 3],
      [4, 5],
    ]);
  });

  it('returns nothing for an empty read, after one request', async () => {
    const { asked, readPage } = rows(0);

    await expect(readInPages(readPage, 2)).resolves.toEqual([]);
    expect(asked).toEqual([[0, 1]]);
  });

  it('asks for ranges well under max_rows (1000) by default', async () => {
    const { asked, readPage } = rows(0);

    await readInPages(readPage);

    expect(asked).toEqual([[0, 499]]);
  });

  it('throws what a page read throws', async () => {
    await expect(
      readInPages(async () => {
        throw new Error('timeout');
      }),
    ).rejects.toThrow('timeout');
  });
});

describe('readInBatches', () => {
  it('asks for at most 50 ids a read, and pages each read', async () => {
    const ids = Array.from({ length: 120 }, (_, i) => i);
    const asked: [number, number, number][] = [];
    const readPage = async (batch: number[], from: number, to: number) => {
      asked.push([batch.length, from, to]);
      return batch.slice(from, to + 1);
    };

    const all = await readInBatches(ids, readPage, 30);

    expect([...all].sort((a, b) => a - b)).toEqual(ids);
    expect(asked).toEqual(
      expect.arrayContaining([
        [50, 0, 29],
        [50, 30, 59],
        [20, 0, 29],
      ]),
    );
    expect(asked).toHaveLength(2 * 2 + 1);
  });

  it('reads nothing for no ids', async () => {
    const readPage = jest.fn(async () => []);

    await expect(readInBatches([], readPage)).resolves.toEqual([]);
    expect(readPage).not.toHaveBeenCalled();
  });
});
