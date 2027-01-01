import { useQueries } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useSeriesQueries } from './useSeriesQueries';
import type { EntryWithMedia, MarkRef, SeriesCopy } from '@watchline/domain';

const dataOf = <T>(results: { data: T | undefined }[]) => results.map((r) => r.data);

export interface SeriesWithMarks {
  entry: EntryWithMedia;
  copy: SeriesCopy;
  marks: MarkRef[];
}

export function useSeriesCopies(entries: readonly EntryWithMedia[]): SeriesWithMarks[] {
  const query = useSeriesQueries();
  const series = useMemo(() => entries.filter((e) => e.media.media_type === 'tv'), [entries]);

  const copies = useQueries({
    queries: series.map(query.copy),
    combine: dataOf,
  });
  const marks = useQueries({
    queries: series.map(query.marks),
    combine: dataOf,
  });

  return useMemo(
    () =>
      series.flatMap((entry, i) => {
        const copy = copies[i];
        const rows = marks[i];
        if (!copy || !rows) return [];
        const refs = rows.map((m) => ({
          seasonNumber: m.season_number,
          episodeNumber: m.episode_number,
        }));
        return [{ entry, copy, marks: refs }];
      }),
    [series, copies, marks],
  );
}
