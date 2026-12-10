// Reading a set that can grow without ever asking for all of it at once. The Data API cuts
// every answer at max_rows (1000, supabase/config.toml) without saying so, so a read that
// might pass it is read in ranges instead. The Edge Functions keep their own copy in
// supabase/functions/_shared/pages.ts (docs/adr/0009).

/** Rows per range: well under max_rows, so a full page is never a cut one. */
export const READ_PAGE_SIZE = 500;

/**
 * Every row of a read, asking `readPage` for rows `from` to `to` (inclusive, as `.range()`
 * takes them) until a page comes back short. The read must be ordered on a unique key that
 * no write changes, or a row can be skipped or read twice between ranges. Throws what
 * `readPage` throws.
 */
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
