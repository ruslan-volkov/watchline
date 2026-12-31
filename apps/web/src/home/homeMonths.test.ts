import { type ByMonthItem, groupTimeline, type TimelineItem } from '@watchline/domain';
import { firstMonthOfYearLine, shelves, yearLine } from './homeMonths';
import { movie } from './timelineFakes';

const TODAY = '2026-12-15';

const dated = (...items: TimelineItem[]): ByMonthItem[] => groupTimeline(items, TODAY).byMonth;
const shape = (months: { month: string; days: { date: string; items: { title: string }[] }[] }[]) =>
  months.map(({ month, days }) => [
    month,
    days.map(({ date, items }) => [date, items.map((one) => one.title)]),
  ]);

describe('the year line', () => {
  it('opens on the month before this one', () => {
    expect(firstMonthOfYearLine(TODAY)).toBe('2026-11');
    expect(firstMonthOfYearLine('2027-01-03')).toBe('2026-12');
  });

  it('has twelve months, the empty ones included, across the new year', () => {
    const line = yearLine(dated(movie('Dune', '2027-02-10')), '2026-11');
    expect(line.map((one) => one.month)).toEqual([
      '2026-11',
      '2026-12',
      '2027-01',
      '2027-02',
      '2027-03',
      '2027-04',
      '2027-05',
      '2027-06',
      '2027-07',
      '2027-08',
      '2027-09',
      '2027-10',
    ]);
    expect(line[3].days.map((day) => day.date)).toEqual(['2027-02-10']);
    expect(line[0].days).toEqual([]);
  });

  it('hangs a month’s dates in order, several titles on one date sharing it by title', () => {
    const line = yearLine(
      dated(
        movie('Comet', '2026-12-20'),
        movie('Ashes', '2026-12-20'),
        movie('Bay', '2026-12-02'),
        movie('Undated', null),
      ),
      '2026-11',
    );
    expect(shape(line.slice(1, 2))).toEqual([
      [
        '2026-12',
        [
          ['2026-12-02', ['Bay']],
          ['2026-12-20', ['Ashes', 'Comet']],
        ],
      ],
    ]);
  });

  it('keeps titles older than Catch-up’s 14 days, for when it moves back', () => {
    const line = yearLine(dated(movie('Old', '2026-06-01')), '2026-05');
    expect(shape(line.slice(1, 2))).toEqual([['2026-06', [['2026-06-01', ['Old']]]]]);
  });
});

describe('the shelves', () => {
  it('skips empty months and puts the months before this one apart', () => {
    const { earlier, ahead } = shelves(
      dated(
        movie('Old', '2025-03-01'),
        movie('Last month', '2026-11-30'),
        movie('Now', '2026-12-01'),
        movie('Spring', '2027-04-01'),
      ),
      TODAY,
    );
    expect(earlier.map((one) => one.month)).toEqual(['2025-03', '2026-11']);
    expect(ahead.map((one) => one.month)).toEqual(['2026-12', '2027-04']);
  });

  it('has nothing on either side with no dated title', () => {
    expect(shelves(dated(movie('Undated', null)), TODAY)).toEqual({ earlier: [], ahead: [] });
  });
});
