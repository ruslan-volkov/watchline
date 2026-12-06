import type { WatchStatus } from '../media/types';

/** The fields of a Friend's Activity row that decide what they're watching now. */
export interface ActivityRow {
  user_id: string;
  status: WatchStatus;
  /** The latest Mark, Unmark or Status change, as an ISO timestamp. */
  last_activity_at: string;
}

/**
 * Each Friend's most recently watched Watching title, keyed by their id: the
 * « Regarde … » line. Rows that aren't Watching don't count.
 */
export function latestActivity<T extends ActivityRow>(rows: readonly T[]): Map<string, T> {
  const latest = new Map<string, T>();
  for (const row of rows) {
    if (row.status !== 'watching') continue;
    const current = latest.get(row.user_id);
    if (!current || row.last_activity_at > current.last_activity_at) latest.set(row.user_id, row);
  }
  return latest;
}
