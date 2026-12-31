import { useQueries } from '@tanstack/react-query';
import { useMemo } from 'react';

import { fetchProgress } from '../episodes/api';
import { fetchMediaCopy } from './api';
import { watchKeys } from './watchKeys';
import { useClient, useLanguage } from '../clientContext';
import type { EntryWithMedia, MarkRef, SeriesCopy } from '@watchline/domain';

const dataOf = <T>(results: { data: T | undefined }[]) => results.map((r) => r.data);

export interface SeriesWithMarks {
  entry: EntryWithMedia;
  copy: SeriesCopy;
  marks: MarkRef[];
}

export function useSeriesCopies(entries: readonly EntryWithMedia[]): SeriesWithMarks[] {
  const client = useClient();
  const language = useLanguage();
  const series = useMemo(() => entries.filter((e) => e.media.media_type === 'tv'), [entries]);

  const copies = useQueries({
    queries: series.map((e) => ({
      queryKey: watchKeys.media('tv', e.media.tmdb_id),
      queryFn: () => fetchMediaCopy(client, { mediaType: 'tv', tmdbId: e.media.tmdb_id }, language),
    })),
    combine: dataOf,
  });
  const marks = useQueries({
    queries: series.map((e) => ({
      queryKey: watchKeys.progress(e.id),
      queryFn: () => fetchProgress(client, e.id),
    })),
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
