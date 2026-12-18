import type { ByMonthItem } from './timeline';

export type MonthHeader = { kind: 'month'; date: string } | { kind: 'year'; year: number };

export interface ByMonthGroup {
  key: string;
  header: MonthHeader;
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
      const header: MonthHeader = monthly
        ? { kind: 'month', date: `${key}-01` }
        : { kind: 'year', year: Number(year) };
      group = { key, header, items: [] };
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
