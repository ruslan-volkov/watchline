import { useQueries } from '@tanstack/react-query';
import { useMemo } from 'react';

import type { EpisodeProgressRow } from '../episodes/api';
import { NO_MARKS, useSeriesQueries } from './useSeriesQueries';
import type { EntryWithMedia } from '@watchline/domain';

function allMarks(results: { data: EpisodeProgressRow[] | undefined }[]): EpisodeProgressRow[] {
  if (results.some((r) => r.data === undefined)) return NO_MARKS;
  return results.flatMap((r) => r.data ?? NO_MARKS);
}

export function useSeriesMarks(entries: readonly EntryWithMedia[]): EpisodeProgressRow[] {
  const query = useSeriesQueries();
  const series = useMemo(() => entries.filter((e) => e.media.media_type === 'tv'), [entries]);
  return useQueries({ queries: series.map(query.marks), combine: allMarks });
}
