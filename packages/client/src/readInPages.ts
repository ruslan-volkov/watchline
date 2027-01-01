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

const ID_BATCH_SIZE = 50;

export async function readInBatches<Id, T>(
  ids: readonly Id[],
  readPage: (batch: Id[], from: number, to: number) => Promise<T[]>,
  pageSize = READ_PAGE_SIZE,
): Promise<T[]> {
  const batches: Id[][] = [];
  for (let i = 0; i < ids.length; i += ID_BATCH_SIZE) batches.push(ids.slice(i, i + ID_BATCH_SIZE));
  const read = await Promise.all(
    batches.map((batch) => readInPages((from, to) => readPage(batch, from, to), pageSize)),
  );
  return read.flat();
}
