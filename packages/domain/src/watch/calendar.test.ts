import { type CalendarItem, calendarScrollTarget, groupCalendar } from '@watchline/domain';

const TODAY = '2026-06-15';

const at = (date: string): CalendarItem => ({
  key: `k-${date}`,
  date,
  seed: date,
  title: `Titre ${date}`,
  posterPath: null,
  subtitle: '',
  tmdbId: 1,
  mediaType: 'movie',
});

const shape = (items: CalendarItem[], today = TODAY) =>
  groupCalendar(items, today).map((g) => [g.key, g.label, g.items.map((i) => i.date)]);

describe('groupCalendar', () => {
  it('groups the current year and later by month, past years by year', () => {
    expect(
      shape([
        at('2027-01-01'),
        at('2026-12-31'),
        at('2026-01-01'),
        at('2025-12-31'),
        at('2025-01-01'),
        at('2026-06-20'),
        at('2026-06-03'),
      ]),
    ).toEqual([
      ['2025', '2025', ['2025-12-31', '2025-01-01']],
      ['2026-01', 'Janvier 2026', ['2026-01-01']],
      ['2026-06', 'Juin 2026', ['2026-06-20', '2026-06-03']],
      ['2026-12', 'Décembre 2026', ['2026-12-31']],
      ['2027-01', 'Janvier 2027', ['2027-01-01']],
    ]);
  });

  it('takes the year from today, not from the clock', () => {
    expect(shape([at('2025-12-31'), at('2026-01-01')], '2025-12-31')).toEqual([
      ['2025-12', 'Décembre 2025', ['2025-12-31']],
      ['2026-01', 'Janvier 2026', ['2026-01-01']],
    ]);
    expect(shape([at('2025-12-31'), at('2026-01-01')], '2026-01-01')).toEqual([
      ['2025', '2025', ['2025-12-31']],
      ['2026-01', 'Janvier 2026', ['2026-01-01']],
    ]);
  });
});

describe('calendarScrollTarget', () => {
  const target = (dates: string[], today = TODAY) =>
    calendarScrollTarget(groupCalendar(dates.map(at), today), today);

  it('is the current month when it has items', () => {
    expect(target(['2026-05-30', '2026-06-01', '2026-07-01'])).toBe('2026-06');
  });

  it('is the first upcoming month when the current one is empty', () => {
    expect(target(['2025-03-01', '2026-05-30', '2026-08-01', '2026-09-01'])).toBe('2026-08');
  });

  it('is the latest group when nothing is upcoming', () => {
    expect(target(['2025-03-01', '2026-02-10', '2026-05-30'])).toBe('2026-05');
  });

  it('is the latest year when every item is in a past year', () => {
    expect(target(['2024-03-01', '2025-11-01'])).toBe('2025');
  });

  it('is nothing on an empty calendar', () => {
    expect(target([])).toBeUndefined();
  });
});
