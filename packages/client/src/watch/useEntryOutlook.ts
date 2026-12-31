import { useMemo } from 'react';

import { useSeriesCopies } from './useSeriesCopies';
import { useToday } from './useToday';
import { type EntryWithMedia, type MarkRef, seriesProgress } from '@watchline/domain';

export interface EntryOutlook {
  next: { episode?: MarkRef } | null;
  canComplete: boolean;
}

const nothingOut: EntryOutlook = { next: null, canComplete: true };

export function useEntryOutlook(
  entries: readonly EntryWithMedia[],
): ReadonlyMap<string, EntryOutlook> {
  const series = useSeriesCopies(entries);
  const today = useToday();

  return useMemo(() => {
    const byEntry = new Map<string, EntryOutlook>();
    for (const entry of entries) {
      const released = entry.media.release_date;
      if (entry.media.media_type === 'movie') {
        const out = released !== null && released <= today;
        byEntry.set(entry.id, out ? { next: {}, canComplete: true } : nothingOut);
      }
    }
    for (const { entry, copy, marks } of series) {
      const progress = seriesProgress(copy, marks, today);
      const next = progress.nextEpisode;
      byEntry.set(entry.id, {
        next:
          next && progress.isAired(next)
            ? { episode: { seasonNumber: next.seasonNumber, episodeNumber: next.episodeNumber } }
            : null,
        canComplete: progress.allAired,
      });
    }
    return byEntry;
  }, [entries, series, today]);
}
