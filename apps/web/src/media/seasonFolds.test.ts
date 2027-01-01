import { type CopySeason, type MarkRef, seasonSections, seriesProgress } from '@watchline/domain';
import { firstOpenSeason } from './seasonFolds';
import { episode, season } from './seriesFakes';

const TODAY = '2026-12-01';

const opensFirst = (seasons: CopySeason[], marked: MarkRef[]) => {
  const copy = { run: 'running' as const, seasons };
  return firstOpenSeason(seriesProgress(copy, marked, TODAY), seasonSections(copy));
};

const mark = (seasonNumber: number, episodeNumber: number): MarkRef => ({
  seasonNumber,
  episodeNumber,
});

const threeSeasons = [
  season(0, [episode(0, 1)]),
  season(1, [episode(1, 1), episode(1, 2)]),
  season(2, [episode(2, 1), episode(2, 2)]),
  season(3, [episode(3, 1), episode(3, 2, null)]),
];

describe('firstOpenSeason: the Season open when the Media page opens', () => {
  it('is the Season of the Next Episode', () => {
    expect(opensFirst(threeSeasons, [mark(1, 1), mark(1, 2)])).toBe(2);
  });

  it('is Season 1 when nothing is Marked', () => {
    expect(opensFirst(threeSeasons, [])).toBe(1);
  });

  it('is Season 1 when nothing is Marked and nothing has Aired', () => {
    expect(
      opensFirst([season(1, [episode(1, 1, null)]), season(2, [episode(2, 1, null)])], []),
    ).toBe(1);
  });

  it('is the last Season when there is no Next Episode', () => {
    expect(opensFirst(threeSeasons, [mark(3, 2)])).toBe(3);
  });

  it('is never the Specials, even when only they are listed', () => {
    expect(opensFirst([season(0, [episode(0, 1)])], [])).toBeNull();
  });
});
