import { useMemo } from 'react';

import { batchedReads } from '../batchedReads';
import { useClient, useLanguage } from '../clientContext';
import { type EpisodeProgressRow, fetchProgressForEntries } from '../episodes/api';
import { fetchSeriesCopies } from './api';
import { watchKeys } from './watchKeys';
import type { EntryWithMedia, MediaCopy } from '@watchline/domain';

function byEntry(rows: readonly EpisodeProgressRow[]): Map<string, EpisodeProgressRow[]> {
  const marks = new Map<string, EpisodeProgressRow[]>();
  for (const row of rows) marks.set(row.entry_id, [...(marks.get(row.entry_id) ?? []), row]);
  return marks;
}

export const NO_MARKS: EpisodeProgressRow[] = [];

export function useSeriesQueries() {
  const client = useClient();
  const language = useLanguage();
  return useMemo(() => {
    const copyOf = batchedReads<number, MediaCopy | null>(async (tmdbIds) => {
      const copies = await fetchSeriesCopies(client, tmdbIds, language);
      return new Map(copies.map((copy) => [copy.tmdbId, copy]));
    }, null);
    const marksOf = batchedReads(
      async (entryIds: string[]) => byEntry(await fetchProgressForEntries(client, entryIds)),
      NO_MARKS,
    );
    return {
      copy: (entry: EntryWithMedia) => ({
        queryKey: watchKeys.media('tv', entry.media.tmdb_id),
        queryFn: () => copyOf(entry.media.tmdb_id),
      }),
      marks: (entry: EntryWithMedia) => ({
        queryKey: watchKeys.progress(entry.id),
        queryFn: () => marksOf(entry.id),
      }),
    };
  }, [client, language]);
}
