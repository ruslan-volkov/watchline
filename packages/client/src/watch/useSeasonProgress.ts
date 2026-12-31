import { useQueries } from '@tanstack/react-query';
import { useMemo } from 'react';

import { fetchProgress } from '../episodes/api';
import { fetchMediaCopy } from './api';
import { watchKeys } from './watchKeys';
import { useClient, useLanguage } from '../clientContext';
import { type EntryWithMedia, seasonProgress, type SeasonProgress } from '@watchline/domain';

const dataOf = <T>(results: { data: T | undefined }[]) => results.map((r) => r.data);

export function useSeasonProgress(
  entries: readonly EntryWithMedia[],
): ReadonlyMap<string, SeasonProgress> {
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

  return useMemo(() => {
    const byEntry = new Map<string, SeasonProgress>();
    series.forEach((entry, i) => {
      const copy = copies[i];
      const rows = marks[i];
      if (!copy || !rows) return;
      const refs = rows.map((m) => ({
        seasonNumber: m.season_number,
        episodeNumber: m.episode_number,
      }));
      byEntry.set(entry.id, seasonProgress(copy, refs));
    });
    return byEntry;
  }, [series, copies, marks]);
}
