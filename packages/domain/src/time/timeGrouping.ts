export type TimelineGroup =
  | { kind: 'recent' | 'today' | 'tomorrow' | 'nextWeek' | 'later' }
  | { kind: 'inDays'; days: number }
  | { kind: 'inWeeks'; weeks: number };

// Yesterday and tomorrow are codes of their own, not plurals of 1, because French `_one` covers 0.
export type CountdownWhen =
  | { kind: 'yesterday' | 'today' | 'tomorrow' }
  | { kind: 'daysAgo' | 'inDays'; days: number }
  | { kind: 'inWeeks'; weeks: number };

export type CountdownSubject =
  | { kind: 'movie' | 'series' | 'none' }
  | { kind: 'episode'; season: number; episode: number };

export interface Countdown {
  when: CountdownWhen;
  subject: CountdownSubject;
}

export type AirDate =
  | { kind: 'aired' | 'tomorrow' }
  | { kind: 'inDays'; days: number }
  | { kind: 'on'; date: string };

export function daysUntil(isoDate: string, now: Date): number {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${isoDate}T00:00:00`);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

export function airDate(isoDate: string, now: Date): AirDate {
  const d = daysUntil(isoDate, now);
  if (d <= 0) return { kind: 'aired' };
  if (d === 1) return { kind: 'tomorrow' };
  if (d < 7) return { kind: 'inDays', days: d };
  return { kind: 'on', date: isoDate };
}

export const RECENT_WINDOW_DAYS = 14;

// Past dates are all `recent`: what is older than 14 days goes to Catch-up.
export function timelineGroup(isoDate: string, now: Date): TimelineGroup {
  const d = daysUntil(isoDate, now);
  if (d < 0) return { kind: 'recent' };
  if (d === 0) return { kind: 'today' };
  if (d === 1) return { kind: 'tomorrow' };
  if (d < 7) return { kind: 'inDays', days: d };
  if (d < 14) return { kind: 'nextWeek' };
  if (d < 31) return { kind: 'inWeeks', weeks: Math.round(d / 7) };
  return { kind: 'later' };
}

const GROUP_ORDER: readonly TimelineGroup['kind'][] = [
  'recent',
  'today',
  'tomorrow',
  'inDays',
  'nextWeek',
  'inWeeks',
  'later',
];

const groupCount = (group: TimelineGroup) =>
  'days' in group ? group.days : 'weeks' in group ? group.weeks : 0;

export function compareTimelineGroups(a: TimelineGroup, b: TimelineGroup): number {
  return GROUP_ORDER.indexOf(a.kind) - GROUP_ORDER.indexOf(b.kind) || groupCount(a) - groupCount(b);
}

export function timelineGroupKey(group: TimelineGroup): string {
  return 'days' in group || 'weeks' in group ? `${group.kind}-${groupCount(group)}` : group.kind;
}

export function countdownWhen(isoDate: string, now: Date): CountdownWhen {
  const d = daysUntil(isoDate, now);
  if (d === -1) return { kind: 'yesterday' };
  if (d < 0) return { kind: 'daysAgo', days: -d };
  if (d === 0) return { kind: 'today' };
  if (d === 1) return { kind: 'tomorrow' };
  if (d < 7) return { kind: 'inDays', days: d };
  return { kind: 'inWeeks', weeks: Math.round(d / 7) };
}

export const countOf = (code: TimelineGroup | CountdownWhen | AirDate) =>
  'days' in code ? { count: code.days } : 'weeks' in code ? { count: code.weeks } : {};

export const countdownMessage = ({ when, subject }: Countdown) =>
  [`countdown.${subject.kind}`, { ...subject, ...countOf(when), context: when.kind }] as const;
