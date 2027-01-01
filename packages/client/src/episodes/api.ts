import type { Client } from '../createClient';
import { inBatches } from '../inBatches';
import { READ_PAGE_SIZE, readInPages } from '../readInPages';
import type { Tables } from '@watchline/domain';

export type EpisodeProgressRow = Tables<'episode_progress'>;

export async function fetchProgress(
  client: Client,
  entryId: string,
  pageSize = READ_PAGE_SIZE,
): Promise<EpisodeProgressRow[]> {
  return readInPages(async (from, to) => {
    const { data, error } = await client
      .from('episode_progress')
      .select('*')
      .eq('entry_id', entryId)
      .order('id')
      .range(from, to);
    if (error) throw error;
    return data;
  }, pageSize);
}

export async function fetchProgressForEntries(
  client: Client,
  entryIds: readonly string[],
  pageSize = READ_PAGE_SIZE,
): Promise<EpisodeProgressRow[]> {
  const batches = await Promise.all(
    inBatches(entryIds).map((batch) =>
      readInPages(async (from, to) => {
        const { data, error } = await client
          .from('episode_progress')
          .select('*')
          .in('entry_id', batch)
          .order('id')
          .range(from, to);
        if (error) throw error;
        return data;
      }, pageSize),
    ),
  );
  return batches.flat();
}
