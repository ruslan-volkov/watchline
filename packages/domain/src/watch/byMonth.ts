import { monthYearLabel } from '../time/timeGrouping';
import type { ByMonthItem } from './timeline';

export interface ByMonthGroup {
  key: string;
  label: string;
  items: ByMonthItem[];
}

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

export function byMonthScrollTarget(
  groups: readonly ByMonthGroup[],
  today: string,
): string | undefined {
  const thisMonth = today.slice(0, 7);
  return groups.find((g) => g.key >= thisMonth)?.key ?? groups[groups.length - 1]?.key;
}
