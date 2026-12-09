import { monthYearLabel } from '../time/timeGrouping';
import type { CalendarItem } from './timeline';

/** One section of the Timeline calendar: a month (YYYY-MM) or, for a past year, the year. */
export interface CalendarGroup {
  key: string;
  label: string;
  items: CalendarItem[];
}

/**
 * Groups the calendar items by month for the year of `today` (YYYY-MM-DD) and later, and by
 * year before it: the further back, the coarser. Groups are ordered by key, oldest first.
 */
export function groupCalendar(items: readonly CalendarItem[], today: string): CalendarGroup[] {
  const thisYear = today.slice(0, 4);
  const groups = new Map<string, CalendarGroup>();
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
 * The group the calendar opens on: the month of `today` (YYYY-MM-DD) if it has items, else the
 * first upcoming one, else the latest. Undefined on an empty calendar.
 */
export function calendarScrollTarget(
  groups: readonly CalendarGroup[],
  today: string,
): string | undefined {
  const thisMonth = today.slice(0, 7);
  return groups.find((g) => g.key >= thisMonth)?.key ?? groups[groups.length - 1]?.key;
}
