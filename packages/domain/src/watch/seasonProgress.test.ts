import {
  type CopyEpisode,
  type CopySeason,
  type SeriesCopy,
  seasonProgress,
} from '@watchline/domain';

import { marks } from './markFakes';

const ep = (s: number, e: number, airDate: string | null = '2026-01-01'): CopyEpisode => ({
  seasonNumber: s,
  episodeNumber: e,
  title: `Épisode ${e}`,
  airDate,
});

const season = (n: number, count: number, airDate: string | null = '2026-01-01'): CopySeason => ({
  seasonNumber: n,
  name: n === 0 ? 'Épisodes spéciaux' : `Saison ${n}`,
  isSpecial: n === 0,
  episodes: Array.from({ length: count }, (_, i) => ep(n, i + 1, airDate)),
});

const series = (...seasons: CopySeason[]): SeriesCopy => ({ run: 'running', seasons });

const wholeSeason = (n: number, count: number) =>
  Array.from({ length: count }, (_, i) => ({ seasonNumber: n, episodeNumber: i + 1 }));

describe('seasonProgress: the cases of the spec', () => {
  it('nothing Marked: S1 · 0/8', () => {
    expect(seasonProgress(series(season(1, 8), season(2, 8)), [])).toEqual({
      season: 1,
      watched: 0,
      total: 8,
    });
  });

  it('Seasons 1 to 4 skipped, S5E1 Marked: S5 · 1/10', () => {
    const show = series(season(1, 8), season(2, 8), season(3, 8), season(4, 8), season(5, 10));
    expect(seasonProgress(show, marks([5, 1]))).toEqual({ season: 5, watched: 1, total: 10 });
  });

  it('Season 6 finished, Season 7 listed but not dated: S7 · 0/8', () => {
    const show = series(season(6, 6), season(7, 8, null));
    expect(seasonProgress(show, wholeSeason(6, 6))).toEqual({ season: 7, watched: 0, total: 8 });
  });

  it('no Next Episode: the whole Series, 36/36', () => {
    const show = series(season(1, 12), season(2, 12), season(3, 12));
    const all = [...wholeSeason(1, 12), ...wholeSeason(2, 12), ...wholeSeason(3, 12)];
    expect(seasonProgress(show, all)).toEqual({ season: null, watched: 36, total: 36 });
  });

  it('no Next Episode with two skipped: the whole Series, 34/36', () => {
    const show = series(season(1, 12), season(2, 12), season(3, 12));
    const all = [...wholeSeason(1, 12), ...wholeSeason(2, 12), ...wholeSeason(3, 12)];
    const skippedTwo = all.filter(
      (m) => !(m.seasonNumber === 2 && (m.episodeNumber === 4 || m.episodeNumber === 5)),
    );
    expect(seasonProgress(show, skippedTwo)).toEqual({ season: null, watched: 34, total: 36 });
  });
});

describe('seasonProgress: listed Episodes', () => {
  it('counts the Episodes of the Season that have not Aired', () => {
    const show = series(season(1, 3), {
      ...season(2, 0),
      episodes: [ep(2, 1), ep(2, 2), ep(2, 3, '2099-01-01'), ep(2, 4, null)],
    });
    expect(seasonProgress(show, marks([1, 1], [1, 2], [1, 3], [2, 1]))).toEqual({
      season: 2,
      watched: 1,
      total: 4,
    });
  });

  it('counts only the Marks of that Season', () => {
    const show = series(season(1, 4), season(2, 4));
    expect(seasonProgress(show, marks([1, 2], [2, 1]))).toEqual({
      season: 2,
      watched: 1,
      total: 4,
    });
  });

  it('a Mark on an Episode the Catalogue no longer lists does not count', () => {
    const show = series(season(1, 3), season(2, 3));
    expect(seasonProgress(show, marks([1, 1], [1, 9]))).toEqual({
      season: 1,
      watched: 1,
      total: 3,
    });
  });
});

describe('seasonProgress: Specials never count', () => {
  it('a Marked Special is not the Season shown, nor in its count', () => {
    const show = series(season(0, 2), season(1, 5));
    expect(seasonProgress(show, marks([0, 1], [0, 2]))).toEqual({
      season: 1,
      watched: 0,
      total: 5,
    });
  });

  it('with no Next Episode, the whole Series leaves the Specials out', () => {
    const show = series(season(0, 2), season(1, 3));
    expect(seasonProgress(show, [...wholeSeason(0, 2), ...wholeSeason(1, 3)])).toEqual({
      season: null,
      watched: 3,
      total: 3,
    });
  });
});

describe('seasonProgress: skipped Seasons', () => {
  it('a Season skipped in the middle never comes back', () => {
    const show = series(season(1, 2), season(2, 2), season(3, 2));
    expect(seasonProgress(show, marks([1, 1], [1, 2], [3, 1]))).toEqual({
      season: 3,
      watched: 1,
      total: 2,
    });
  });

  it('skipping to the last Episode leaves no Next Episode: the whole Series', () => {
    const show = series(season(1, 3), season(2, 3));
    expect(seasonProgress(show, marks([2, 3]))).toEqual({ season: null, watched: 1, total: 6 });
  });
});
