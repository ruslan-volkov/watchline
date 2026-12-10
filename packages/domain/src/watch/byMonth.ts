import { monthYearLabel } from '../time/timeGrouping';
import type { ByMonthItem } from './timeline';

/** One section of the Timeline by month: a month (YYYY-MM) or, for a past year, the year. */
export interface ByMonthGroup {
  key: string;
  label: string;
  items: ByMonthItem[];
}

/**
 * Groups the Timeline's items by month for the year of `today` (YYYY-MM-DD) and later, and by
 * year before it: the further back, the coarser. Groups are ordered by key, oldest first.
 */
export function groupByMonth(items: readonly ByMonthItem[], today: string): ByMonthGroup[] {
  const thisYear = today.slice(0, 4);
  const groups = new Map<string, ByMonthGroup>();
  for (const item of items) {
    const year = item.date.slice(0, 4);
    const monthly = year >= thisYear;
    const key = monthly ? item.date.slice(0, 7) : year;
    let group = groups.get(key);
    if (!group) {
      group = { key, label: monthly ? monthYearLabel(item.date) : year, items: [] };
      groups.set(key, group);
    }
    group.items.push(item);
  }
  return [...groups.values()].sort((a, b) => a.key.localeCompare(b.key));
}

/**
 * The group the Timeline by month opens on: the month of `today` (YYYY-MM-DD) if it has items, else the
 * first upcoming one, else the latest. Undefined on an empty Timeline.
 */
export function byMonthScrollTarget(
  groups: readonly ByMonthGroup[],
  today: string,
): string | undefined {
  const thisMonth = today.slice(0, 7);
  return groups.find((g) => g.key >= thisMonth)?.key ?? groups[groups.length - 1]?.key;
}
