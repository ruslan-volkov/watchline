export const READ_PAGE_SIZE = 500;

export async function readInPages<T>(
  readPage: (from: number, to: number) => Promise<T[]>,
  pageSize = READ_PAGE_SIZE,
): Promise<T[]> {
  const all: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const page = await readPage(from, from + pageSize - 1);
    all.push(...page);
    if (page.length < pageSize) return all;
  }
}
