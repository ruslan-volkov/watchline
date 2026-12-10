import { readInPages } from './readInPages';

/** A table of `count` rows, read a range at a time; records each range asked for. */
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
