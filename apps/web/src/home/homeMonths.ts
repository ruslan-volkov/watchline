import type { ByMonthItem } from '@watchline/domain';

export interface MonthDay {
  date: string;
  items: ByMonthItem[];
}

export interface HomeMonth {
  month: string;
  days: MonthDay[];
}

const YEAR_LINE_MONTHS = 12;

const monthOf = (isoDate: string) => isoDate.slice(0, 7);

export function addMonths(month: string, count: number): string {
  const index = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1 + count;
  const year = Math.floor(index / 12);
  return `${year}-${String((index % 12) + 1).padStart(2, '0')}`;
}

export const firstMonthOfYearLine = (today: string) => addMonths(monthOf(today), -1);

function byMonth(items: readonly ByMonthItem[]): Map<string, MonthDay[]> {
  const days = new Map<string, ByMonthItem[]>();
  for (const item of items) days.set(item.date, [...(days.get(item.date) ?? []), item]);
  const months = new Map<string, MonthDay[]>();
  for (const [date, same] of [...days].sort(([a], [b]) => a.localeCompare(b))) {
    const day = { date, items: [...same].sort((a, b) => a.title.localeCompare(b.title)) };
    months.set(monthOf(date), [...(months.get(monthOf(date)) ?? []), day]);
  }
  return months;
}

export function yearLine(items: readonly ByMonthItem[], from: string): HomeMonth[] {
  const months = byMonth(items);
  return Array.from({ length: YEAR_LINE_MONTHS }, (_, n) => {
    const month = addMonths(from, n);
    return { month, days: months.get(month) ?? [] };
  });
}

export function shelves(
  items: readonly ByMonthItem[],
  today: string,
): { earlier: HomeMonth[]; ahead: HomeMonth[] } {
  const all = [...byMonth(items)]
    .map(([month, days]) => ({ month, days }))
    .sort((a, b) => a.month.localeCompare(b.month));
  const now = monthOf(today);
  return {
    earlier: all.filter((one) => one.month < now),
    ahead: all.filter((one) => one.month >= now),
  };
}
