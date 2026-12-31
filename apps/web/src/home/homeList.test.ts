import { groupTimeline, type TimelineItem } from '@watchline/domain';
import { homeList } from './homeList';

const TODAY = '2026-12-15';

let n = 0;
const movie = (title: string, date: string | null): TimelineItem => {
  n += 1;
  return {
    entryId: `entry-${n}`,
    mediaId: `media-${n}`,
    tmdbId: n,
    mediaType: 'movie',
    title,
    posterPath: null,
    backdropPath: null,
    kind: 'release',
    date,
    episode: null,
  };
};

const listOf = (...items: TimelineItem[]) => homeList(groupTimeline(items, TODAY).timeline, TODAY);
const days = (list: { date: string; rows: { title: string }[] }[]) =>
  list.map((day) => [day.date, day.rows.map((row) => row.title)]);

describe('homeList', () => {
  it('puts what is out today first, by title', () => {
    const list = listOf(movie('Comet', TODAY), movie('Ashes', TODAY), movie('Dune', '2026-12-14'));
    expect(list.today?.rows.map((row) => row.title)).toEqual(['Ashes', 'Comet']);
  });

  it('has no Today with nothing out today, and names the next date instead', () => {
    const list = listOf(
      movie('Dune', '2026-12-14'),
      movie('Ember', '2026-12-20'),
      movie('Bay', '2027-03-01'),
    );
    expect(list.today).toBeNull();
    expect(list.next?.title).toBe('Ember');
  });

  it('writes each date once, the latest of the 14 days before first', () => {
    const list = listOf(
      movie('Old', '2026-11-30'),
      movie('Bay', '2026-12-01'),
      movie('Ash', '2026-12-14'),
      movie('Cliff', '2026-12-14'),
      movie('Today', TODAY),
    );
    expect(days(list.outNow)).toEqual([
      ['2026-12-14', ['Ash', 'Cliff']],
      ['2026-12-01', ['Bay']],
    ]);
  });

  it('keeps the next 14 days on the rail, and the dates after for "Later"', () => {
    const list = listOf(
      movie('Fog', '2027-01-20'),
      movie('Ember', '2026-12-16'),
      movie('Gale', '2026-12-29'),
      movie('Haze', '2026-12-30'),
      movie('Iris', '2027-01-20'),
    );
    expect(days(list.soon)).toEqual([
      ['2026-12-16', ['Ember']],
      ['2026-12-29', ['Gale']],
    ]);
    expect(days(list.later)).toEqual([
      ['2026-12-30', ['Haze']],
      ['2027-01-20', ['Fog', 'Iris']],
    ]);
  });

  it('is empty with nothing dated in the Timeline', () => {
    expect(listOf(movie('Undated', null))).toEqual({
      today: null,
      outNow: [],
      soon: [],
      later: [],
      next: null,
    });
  });
});
