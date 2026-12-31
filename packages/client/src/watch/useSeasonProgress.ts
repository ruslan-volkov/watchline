import { useMemo } from 'react';

import { useSeriesCopies } from './useSeriesCopies';
import { type EntryWithMedia, seasonProgress, type SeasonProgress } from '@watchline/domain';

export function useSeasonProgress(
  entries: readonly EntryWithMedia[],
): ReadonlyMap<string, SeasonProgress> {
  const series = useSeriesCopies(entries);
  return useMemo(
    () => new Map(series.map(({ entry, copy, marks }) => [entry.id, seasonProgress(copy, marks)])),
    [series],
  );
}
