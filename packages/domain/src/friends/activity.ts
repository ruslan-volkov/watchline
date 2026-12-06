import type { WatchStatus } from '../media/types';

/** The fields of a Friend's Activity row that decide where it shows. */
export interface ActivityRow {
  user_id: string;
  status: WatchStatus;
  /** The latest Mark, Unmark or Status change, as an ISO timestamp. */
  last_activity_at: string;
}

/** The Statuses a « Regarde … » title can have. */
export const NOW_WATCHING: readonly WatchStatus[] = ['watching'];

const byMostRecent = (a: ActivityRow, b: ActivityRow) =>
  b.last_activity_at.localeCompare(a.last_activity_at);

/**
 * Each Friend's most recently watched Watching title, keyed by their id: the
 * « Regarde … » line. Rows that aren't Watching don't count.
 */
export function latestActivity<T extends ActivityRow>(rows: readonly T[]): Map<string, T> {
  const latest = new Map<string, T>();
  for (const row of rows) {
    if (!NOW_WATCHING.includes(row.status)) continue;
    const current = latest.get(row.user_id);
    if (!current || row.last_activity_at > current.last_activity_at) latest.set(row.user_id, row);
  }
  return latest;
}

/** What a Friend's screen shows of their Activity. */
export interface FriendShelves<T> {
  watching: T[];
  /** Most recently watched first. */
  completed: T[];
  /** They have no Activity at all, not just nothing Watching or Completed. */
  empty: boolean;
}

/** Sorts one Friend's Activity onto their screen's shelves. */
export function friendShelves<T extends ActivityRow>(rows: readonly T[]): FriendShelves<T> {
  return {
    watching: rows.filter((r) => r.status === 'watching'),
    completed: rows.filter((r) => r.status === 'completed').sort(byMostRecent),
    empty: rows.length === 0,
  };
}
