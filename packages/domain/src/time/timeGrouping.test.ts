import { airDate, countdownMessage } from '@watchline/domain';
import { countdownWhen, daysUntil, timelineGroup } from './timeGrouping';

/** The moment the tests run at: local noon, so UTC and DST never flip the day. */
const NOW = new Date(2026, 2, 15, 12);

function iso(offset: number): string {
  const d = new Date(NOW);
  d.setDate(d.getDate() + offset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

describe('timeGrouping', () => {
  it('daysUntil counts whole days', () => {
    expect(daysUntil(iso(0), NOW)).toBe(0);
    expect(daysUntil(iso(1), NOW)).toBe(1);
    expect(daysUntil(iso(-2), NOW)).toBe(-2);
  });

  it('timelineGroup names how soon a date is', () => {
    expect(
      [0, 1, 2, 3, 6, 7, 13, 14, 20, 30, 31, 90].map((d) => timelineGroup(iso(d), NOW)),
    ).toEqual([
      { kind: 'today' },
      { kind: 'tomorrow' },
      { kind: 'inDays', days: 2 },
      { kind: 'inDays', days: 3 },
      { kind: 'inDays', days: 6 },
      { kind: 'nextWeek' },
      { kind: 'nextWeek' },
      { kind: 'inWeeks', weeks: 2 },
      { kind: 'inWeeks', weeks: 3 },
      { kind: 'inWeeks', weeks: 4 },
      { kind: 'later' },
      { kind: 'later' },
    ]);
  });

  it('timelineGroup groups recent releases instead of dropping them', () => {
    expect(timelineGroup(iso(-1), NOW)).toEqual({ kind: 'recent' });
    expect(timelineGroup(iso(-7), NOW)).toEqual({ kind: 'recent' });
    expect(timelineGroup(iso(-14), NOW)).toEqual({ kind: 'recent' });
  });

  it('airDate reads as a countdown then a date', () => {
    expect(airDate(iso(-3), NOW)).toEqual({ kind: 'aired' });
    expect(airDate(iso(0), NOW)).toEqual({ kind: 'aired' });
    expect(airDate(iso(1), NOW)).toEqual({ kind: 'tomorrow' });
    expect(airDate(iso(4), NOW)).toEqual({ kind: 'inDays', days: 4 });
    expect(airDate(iso(6), NOW)).toEqual({ kind: 'inDays', days: 6 });
    expect(airDate(iso(7), NOW)).toEqual({ kind: 'on', date: iso(7) });
  });

  it('countdownWhen says how long a release has been waiting, or how long until it', () => {
    expect([-1, -2, -3, 0, 1, 2, 6, 7, 10, 11, 60].map((d) => countdownWhen(iso(d), NOW))).toEqual([
      { kind: 'yesterday' },
      { kind: 'daysAgo', days: 2 },
      { kind: 'daysAgo', days: 3 },
      { kind: 'today' },
      { kind: 'tomorrow' },
      { kind: 'inDays', days: 2 },
      { kind: 'inDays', days: 6 },
      { kind: 'inWeeks', weeks: 1 },
      { kind: 'inWeeks', weeks: 1 },
      { kind: 'inWeeks', weeks: 2 },
      { kind: 'inWeeks', weeks: 9 },
    ]);
  });
});

describe('countdownMessage', () => {
  it('names the shared countdown text, with its count and its moment as the context', () => {
    expect(
      countdownMessage({
        when: { kind: 'inDays', days: 3 },
        subject: { kind: 'episode', season: 2, episode: 5 },
      }),
    ).toEqual([
      'countdown.episode',
      { kind: 'episode', season: 2, episode: 5, count: 3, context: 'inDays' },
    ]);
    expect(countdownMessage({ when: { kind: 'today' }, subject: { kind: 'movie' } })).toEqual([
      'countdown.movie',
      { kind: 'movie', context: 'today' },
    ]);
  });
});
