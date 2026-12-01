import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef } from 'react';

import { fetchProgressForEntries } from '@/features/episodes/api';
import { mediaKeys } from '@/features/media/mediaKeys';
import { mediaProvider } from '@/media/provider';
import type { EpisodeInfo } from '@/media/types';
import { type EntryWithMedia, updateEntry } from './api';
import { hasReturned } from './reopen';
import { watchKeys } from './watchKeys';

/** A finished series is only watched for a comeback — twice a day is plenty. */
const STATUS_STALE_TIME = 12 * 60 * 60_000;

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Puts Completed Series that have gained a later Season back to Watching, while the app
 * is open. Kept apart from Now Watching because it is on its way out: #60 moves Reopen
 * into the database, and then this file, reopen.ts and the one call go.
 */
export function useClientReopen(completed: EntryWithMedia[]): void {
  const qc = useQueryClient();

  // The show's own status is one request and a kilobyte, where its episode lists are one
  // request per season and tens of kilobytes — paid on every launch, forever, for series
  // that rarely move again.
  const statusQueries = useQueries({
    queries: completed.map((e) => ({
      queryKey: mediaKeys.showStatus(e.media.tmdb_id),
      queryFn: () => mediaProvider.getShowStatus(e.media.tmdb_id),
      staleTime: STATUS_STALE_TIME,
    })),
  });

  // The seasons already watched are what tells a comeback apart from an episode that was
  // always there.
  const entryIds = useMemo(() => completed.map((e) => e.id), [completed]);
  const progressQuery = useQuery({
    queryKey: watchKeys.progressAll(entryIds),
    queryFn: () => fetchProgressForEntries(entryIds),
    enabled: entryIds.length > 0,
  });

  const returning = useMemo(() => {
    const rows = progressQuery.data ?? [];
    const now = todayIso();
    const ids: string[] = [];
    completed.forEach((entry, i) => {
      const probe = statusQueries[i]?.data;
      if (!probe) return;
      // The show endpoint only reports the episodes bracketing the run. For a
      // completed series anything in a later season is unwatched by definition,
      // so those two are enough to spot a comeback — same rule as hasReturned.
      const candidates = [probe.nextEpisodeToAir, probe.lastEpisodeToAir].filter(
        (e): e is EpisodeInfo => e != null,
      );
      const maxWatchedSeason = rows
        .filter((r) => r.entry_id === entry.id)
        .reduce((max, r) => Math.max(max, r.season_number), 0);
      if (
        hasReturned(candidates, { finishedAt: entry.finished_at, today: now, maxWatchedSeason })
      ) {
        ids.push(entry.id);
      }
    });
    return ids;
  }, [completed, statusQueries, progressQuery.data]);

  // Guarded by a ref so the write happens once per entry, not on every render.
  const reopening = useRef<Set<string>>(new Set());
  useEffect(() => {
    for (const id of returning) {
      if (reopening.current.has(id)) continue;
      reopening.current.add(id);
      updateEntry({ entryId: id, patch: { status: 'watching', finished_at: null } })
        .then(() => qc.invalidateQueries({ queryKey: watchKeys.entries() }))
        .catch(() => reopening.current.delete(id));
    }
  }, [returning, qc]);
}
