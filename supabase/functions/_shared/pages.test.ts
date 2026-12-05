import { readInPages } from './pages';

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
  it('reads every row, one bounded range at a time, until a page comes back short', async () => {
    const { all, asked, readPage } = rows(5);

    await expect(readInPages(readPage, 2)).resolves.toEqual(all);
    expect(asked).toEqual([
      [0, 1],
      [2, 3],
      [4, 5],
    ]);
  });

  it('asks once more after a full last page, and stops on the empty one', async () => {
    const { asked, readPage } = rows(4);

    await expect(readInPages(readPage, 2)).resolves.toEqual([0, 1, 2, 3]);
    expect(asked).toEqual([
      [0, 1],
      [2, 3],
      [4, 5],
    ]);
  });

  it('throws what a page read throws', async () => {
    await expect(
      readInPages(async () => {
        throw new Error('timeout');
      }),
    ).rejects.toThrow('timeout');
  });
});
