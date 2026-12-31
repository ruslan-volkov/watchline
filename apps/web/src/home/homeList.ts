import type { TimelineRow, TimelineSection } from '@watchline/domain';
import { addDays } from './dates';

export interface HomeDay {
  date: string;
  rows: TimelineRow[];
}

export interface HomeList {
  today: HomeDay | null;
  outNow: HomeDay[];
  soon: HomeDay[];
  later: HomeDay[];
  next: TimelineRow | null;
}

const RAIL_DAYS = 14;

function byDate(rows: readonly TimelineRow[]): HomeDay[] {
  const found = new Map<string, TimelineRow[]>();
  for (const row of rows) found.set(row.date, [...(found.get(row.date) ?? []), row]);
  return [...found]
    .map(([date, same]) => ({
      date,
      rows: [...same].sort((a, b) => a.title.localeCompare(b.title)),
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function homeList(timeline: readonly TimelineSection[], today: string): HomeList {
  const rows = timeline.flatMap((section) => section.rows);
  const railEnd = addDays(today, RAIL_DAYS);
  const coming = rows.filter((row) => row.date > today);
  const [first] = byDate(rows.filter((row) => row.date === today));
  const soon = byDate(coming.filter((row) => row.date <= railEnd));
  return {
    today: first ?? null,
    outNow: byDate(rows.filter((row) => row.date < today)).reverse(),
    soon,
    later: byDate(coming.filter((row) => row.date > railEnd)),
    next: byDate(coming)[0]?.rows[0] ?? null,
  };
}
