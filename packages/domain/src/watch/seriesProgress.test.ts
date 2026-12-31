import {
  type CopyEpisode,
  type CopySeason,
  type MarkRef,
  type SeriesCopy,
  isUpTo,
  seriesProgress,
  seriesProgressLine,
} from '@watchline/domain';
import { marks } from './markFakes';

const TODAY = '2026-12-01';

const ep = (s: number, e: number, airDate: string | null = '2026-01-01'): CopyEpisode => ({
  seasonNumber: s,
  episodeNumber: e,
  title: `Épisode ${e}`,
  airDate,
});

const season = (n: number, episodes: CopyEpisode[]): CopySeason => ({
  seasonNumber: n,
  name: n === 0 ? 'Épisodes spéciaux' : `Saison ${n}`,
  isSpecial: n === 0,
  episodes,
});

const series = (seasons: CopySeason[], run: SeriesCopy['run'] = 'running'): SeriesCopy => ({
  run,
  seasons,
});

const twoSeasons = series([
  season(1, [ep(1, 1), ep(1, 2), ep(1, 3)]),
  season(2, [ep(2, 1, '2026-11-24'), ep(2, 2, '2026-12-02'), ep(2, 3, null)]),
]);

const label = (e: CopyEpisode | null) => (e ? `S${e.seasonNumber}E${e.episodeNumber}` : null);

describe('seriesProgress: watched and total', () => {
  it.each([
    ['nothing Marked', marks(), 0, 6],
    ['some Marked', marks([1, 1], [1, 3]), 2, 6],
    ['every Episode Marked', marks([1, 1], [1, 2], [1, 3], [2, 1], [2, 2], [2, 3]), 6, 6],
  ])('%s', (_case, given, watched, total) => {
    const p = seriesProgress(twoSeasons, given, TODAY);
    expect([p.watched, p.total]).toEqual([watched, total]);
  });
});

describe('seriesProgress: Next Episode', () => {
  it.each([
    ['nothing Marked: the first Episode', marks(), 'S1E1'],
    ['in order', marks([1, 1], [1, 2]), 'S1E3'],
    ['skipped Episodes never come back', marks([1, 3]), 'S2E1'],
    ['across a Season, past a skipped one', marks([1, 1], [2, 1]), 'S2E2'],
    ['one that has not Aired yet', marks([1, 1], [1, 2], [1, 3], [2, 1]), 'S2E2'],
    ['one with no Air Date', marks([2, 2]), 'S2E3'],
    ['none after the last Episode', marks([2, 3]), null],
  ])('%s', (_case, given, next) => {
    expect(label(seriesProgress(twoSeasons, given, TODAY).nextEpisode)).toBe(next);
  });
});

describe('seriesProgressLine: what the details screen states', () => {
  it('names the Next Episode, with the counts', () => {
    const p = seriesProgress(twoSeasons, marks([1, 1], [1, 2]), TODAY);
    expect(seriesProgressLine(p)).toEqual({
      kind: 'next',
      season: 1,
      episode: 3,
      watched: 2,
      total: 6,
    });
  });

  it('says up to date once nothing comes after the furthest Mark', () => {
    const p = seriesProgress(twoSeasons, marks([2, 3]), TODAY);
    expect(seriesProgressLine(p)).toEqual({ kind: 'upToDate', watched: 1, total: 6 });
  });
});

describe('seriesProgress: Aired', () => {
  const p = seriesProgress(twoSeasons, marks(), TODAY);

  it.each([
    ['earlier', '2026-11-24', true],
    ['today', TODAY, true],
    ['tomorrow', '2026-12-02', false],
    ['no Air Date', null, false],
  ])('an Episode dated %s', (_case, airDate, aired) => {
    expect(p.isAired(ep(2, 1, airDate))).toBe(aired);
  });
});

describe('seriesProgress: waiting for a date', () => {
  const caughtUp = marks([1, 1], [1, 2], [1, 3]);
  const oneSeason = (run: SeriesCopy['run']) =>
    series([season(1, [ep(1, 1), ep(1, 2), ep(1, 3)])], run);

  it.each([
    ['the Next Episode has no Air Date', twoSeasons, marks([2, 2]), true],
    ['the Next Episode is dated', twoSeasons, marks([2, 1]), false],
    ['the Next Episode has Aired', twoSeasons, marks([1, 1]), false],
    ['caught up on a Running Series', oneSeason('running'), caughtUp, true],
    ['caught up on an Unreleased Series', oneSeason('unreleased'), caughtUp, true],
    ['caught up on an Ended Series', oneSeason('ended'), caughtUp, false],
    ['caught up on a Canceled Series', oneSeason('canceled'), caughtUp, false],
    ['caught up on a Series with no Run', oneSeason(null), caughtUp, false],
  ])('%s', (_case, copy, given, waiting) => {
    expect(seriesProgress(copy, given, TODAY).awaitingDate).toBe(waiting);
  });
});

describe('seriesProgress: the Season to open by default', () => {
  const withSpecials = series([season(0, [ep(0, 1)]), ...twoSeasons.seasons]);

  it.each([
    ['nothing Marked: the first Season with an Aired Episode', marks(), 1],
    ['part-way through Season 1', marks([1, 1]), 1],
    ['Season 1 done: the Season of the Next Episode', marks([1, 1], [1, 2], [1, 3]), 2],
    ['a skipped Episode does not hold Season 1 open', marks([1, 3]), 2],
    ['caught up to the last Episode: every Season closed', marks([2, 3]), null],
    ['only a Special Marked: as if nothing were Marked', marks([0, 1]), 1],
    ['only an Episode the copy no longer lists: as if nothing were Marked', marks([5, 1]), 1],
  ])('%s', (_case, given, open) => {
    expect(seriesProgress(withSpecials, given, TODAY).defaultSeason).toBe(open);
  });

  it('nothing Marked: skips a Season with nothing Aired yet', () => {
    const lateFirstSeason = series([
      season(1, [ep(1, 1, null), ep(1, 2, '2026-12-24')]),
      season(2, [ep(2, 1)]),
    ]);
    expect(seriesProgress(lateFirstSeason, marks(), TODAY).defaultSeason).toBe(2);
  });

  it('nothing Marked and nothing Aired: every Season closed', () => {
    const unaired = series([season(1, [ep(1, 1, null), ep(1, 2, '2026-12-24')])]);
    expect(seriesProgress(unaired, marks(), TODAY).defaultSeason).toBe(null);
  });
});

describe('seriesProgress: earlierUnwatched, for the Cascade question', () => {
  const copy = series([
    season(0, [ep(0, 1)]),
    season(1, [ep(1, 1), ep(1, 2, null), ep(1, 3)]),
    season(2, [ep(2, 1), ep(2, 2)]),
  ]);
  const earlier = (given: MarkRef[], tapped: CopyEpisode) =>
    seriesProgress(copy, given, TODAY).earlierUnwatched(tapped).map(label);

  it.each([
    ['the first Episode has none', marks(), ep(1, 1), []],
    ['every unwatched Episode before it, in order', marks(), ep(2, 2), ['S1E1', 'S1E3', 'S2E1']],
    ['Marked ones are left out', marks([1, 1], [2, 1]), ep(2, 2), ['S1E3']],
    ['one with no Air Date is left out: it cannot be Marked', marks(), ep(1, 3), ['S1E1']],
    ['a Special is never part of a Cascade', marks(), ep(1, 1), []],
    ['tapping a Special asks nothing', marks(), ep(0, 1), []],
  ])('%s', (_case, given, tapped, expected) => {
    expect(earlier(given, tapped)).toEqual(expected);
  });
});

describe('seriesProgress: one Season, for marking it whole', () => {
  const ofSeason = (given: MarkRef[], n: number) => {
    const s = seriesProgress(twoSeasons, given, TODAY).season(n);
    return { aired: s.aired.map(label), airedUnwatched: s.airedUnwatched.map(label) };
  };

  it.each([
    ['nothing Marked', marks(), 1, ['S1E1', 'S1E2', 'S1E3'], ['S1E1', 'S1E2', 'S1E3']],
    ['some Marked', marks([1, 2]), 1, ['S1E1', 'S1E2', 'S1E3'], ['S1E1', 'S1E3']],
    ['Episodes that have not Aired are left out', marks(), 2, ['S2E1'], ['S2E1']],
    ['every Aired Episode Marked', marks([2, 1]), 2, ['S2E1'], []],
    ['a Season the copy does not list', marks(), 7, [], []],
  ])('%s', (_case, given, n, aired, airedUnwatched) => {
    expect(ofSeason(given, n)).toEqual({ aired, airedUnwatched });
  });
});

describe('seriesProgress: the Specials, for marking them whole', () => {
  const withSpecials = series([
    season(0, [ep(0, 1), ep(0, 2), ep(0, 3, '2026-12-24')]),
    season(1, [ep(1, 1), ep(1, 2)]),
  ]);
  const specialsProgress = (given: MarkRef[]) => {
    const s = seriesProgress(withSpecials, given, TODAY).season(0);
    return { aired: s.aired.map(label), airedUnwatched: s.airedUnwatched.map(label) };
  };

  it.each([
    ['nothing Marked', marks(), ['S0E1', 'S0E2'], ['S0E1', 'S0E2']],
    ['one Marked', marks([0, 2]), ['S0E1', 'S0E2'], ['S0E1']],
    ['a numbered Mark is not a Special', marks([1, 1]), ['S0E1', 'S0E2'], ['S0E1', 'S0E2']],
    ['every Aired Special Marked', marks([0, 1], [0, 2]), ['S0E1', 'S0E2'], []],
  ])('%s', (_case, given, aired, airedUnwatched) => {
    expect(specialsProgress(given)).toEqual({ aired, airedUnwatched });
  });
});

describe('seriesProgress: Specials and Episodes the copy no longer lists', () => {
  const withSpecials = series([season(0, [ep(0, 1), ep(0, 2)]), season(1, [ep(1, 1), ep(1, 2)])]);

  it('never counts a Special, Marked or not', () => {
    const p = seriesProgress(withSpecials, marks([0, 1], [1, 1]), TODAY);
    expect([p.watched, p.total]).toEqual([1, 2]);
  });

  it('keeps a Mark on an Episode the copy no longer lists out of Progress', () => {
    const p = seriesProgress(withSpecials, marks([1, 1], [1, 9], [4, 1]), TODAY);
    expect([p.watched, p.total]).toEqual([1, 2]);
  });

  it.each([
    ['one Special Marked', marks([0, 1]), [0, 2, 'S1E1']],
    ['every Special Marked', marks([0, 1], [0, 2]), [0, 2, 'S1E1']],
    ['every Special and Episode Marked', marks([0, 1], [0, 2], [1, 1], [1, 2]), [2, 2, null]],
    ['every Episode Marked, no Special', marks([1, 1], [1, 2]), [2, 2, null]],
    ['every Special Marked, Episodes left', marks([0, 1], [0, 2], [1, 1]), [1, 2, 'S1E2']],
  ])('Marking Specials never changes Progress: %s', (_case, given, expected) => {
    const p = seriesProgress(withSpecials, given, TODAY);
    expect([p.watched, p.total, label(p.nextEpisode)]).toEqual(expected);
  });

  it('never makes a Special the Next Episode', () => {
    expect(label(seriesProgress(withSpecials, marks(), TODAY).nextEpisode)).toBe('S1E1');
  });

  it('does not let a Mark the copy no longer lists move the Next Episode', () => {
    expect(label(seriesProgress(withSpecials, marks([1, 1], [4, 1]), TODAY).nextEpisode)).toBe(
      'S1E2',
    );
  });
});

/**
 * The Next Episode cases timeline_items() is tested on (supabase/tests/database/
 * timeline_items.test.sql), on the same copy and day: the two rules must agree.
 */
describe('seriesProgress: the Next Episode, as timeline_items() decides it', () => {
  const SQL_TODAY = '2026-12-01';
  const copy = series([
    season(0, [ep(0, 1, '2026-12-01')]),
    season(1, [ep(1, 1, '2026-11-01'), ep(1, 2, '2026-11-08'), ep(1, 3, '2026-12-02')]),
    season(2, [ep(2, 1, '2026-12-20'), ep(2, 2, null)]),
  ]);
  const next = (given: MarkRef[]) => {
    const e = seriesProgress(copy, given, SQL_TODAY).nextEpisode;
    return e ? `${label(e)} ${e.airDate ?? 'undated'}` : null;
  };
  const all = marks([1, 1], [1, 2], [1, 3], [2, 1], [2, 2]);

  it.each([
    ['nothing Marked: the first Episode', marks(), 'S1E1 2026-11-01'],
    ['behind: the Next Episode, not the one airing tomorrow', marks([1, 1]), 'S1E2 2026-11-08'],
    ['up to date: the Episode still to air', marks([1, 1], [1, 2]), 'S1E3 2026-12-02'],
    ['a skipped Episode does not come back, in a later Season', marks([1, 3]), 'S2E1 2026-12-20'],
    ['a Next Episode with no Air Date', marks([1, 1], [2, 1]), 'S2E2 undated'],
    ['a Special does not move it', marks([0, 1]), 'S1E1 2026-11-01'],
    ['a Mark the copy no longer lists does not count', marks([1, 1], [5, 1]), 'S1E2 2026-11-08'],
    ['caught up: none', all, null],
  ])('%s', (_case, given, expected) => {
    expect(next(given)).toBe(expected);
  });

  it.each([
    ['caught up on a Running Series is waiting for a date', 'running', true],
    ['caught up on an Ended Series is not', 'ended', false],
  ] as const)('%s', (_case, run, waiting) => {
    expect(seriesProgress({ ...copy, run }, all, SQL_TODAY).awaitingDate).toBe(waiting);
  });
});

describe('seriesProgress: completesSeason, for the Season confetti', () => {
  const copy = series([
    season(0, [ep(0, 1), ep(0, 2)]),
    season(1, [ep(1, 1), ep(1, 2), ep(1, 3)]),
    season(2, [ep(2, 1), ep(2, 2)]),
    season(3, [ep(3, 1), ep(3, 2, '2026-12-02')]),
  ]);
  const completes = (given: MarkRef[], marking: MarkRef[]) =>
    seriesProgress(copy, given, TODAY).completesSeason(marking);

  it.each([
    ['the last Episode left in a Season', marks([1, 1], [1, 2]), marks([1, 3]), 1],
    ['the last one left, out of order', marks([1, 1], [1, 3]), marks([1, 2]), 1],
    ['another Episode, with one still left', marks([1, 1]), marks([1, 2]), null],
    ['the first Episode of a fresh Season', marks(), marks([1, 1]), null],
  ])('Marking %s', (_case, given, marking, expected) => {
    expect(completes(given, marking)).toBe(expected);
  });

  it('a Cascade that fills the Season completes it', () => {
    const p = seriesProgress(copy, marks([1, 2]), TODAY);
    const tapped = ep(1, 3);
    expect(p.completesSeason([tapped, ...p.earlierUnwatched(tapped)])).toBe(1);
  });

  it('a Cascade that leaves an Episode of the Season unwatched completes nothing', () => {
    const p = seriesProgress(copy, marks(), TODAY);
    const tapped = ep(1, 2);
    expect(p.completesSeason([tapped, ...p.earlierUnwatched(tapped)])).toBeNull();
  });

  it('Marking a whole Season completes it', () => {
    const p = seriesProgress(copy, marks([2, 1]), TODAY);
    expect(p.completesSeason(p.season(2).airedUnwatched)).toBe(2);
  });

  it('a Season already fully Marked is not completed again', () => {
    const p = seriesProgress(copy, marks([2, 1], [2, 2]), TODAY);
    expect(p.completesSeason(marks([2, 1], [2, 2]))).toBeNull();
  });

  it('a Season with an Episode not Aired yet cannot be completed', () => {
    const p = seriesProgress(copy, marks(), TODAY);
    expect(p.completesSeason(p.season(3).airedUnwatched)).toBeNull();
    expect(completes(marks(), marks([3, 1], [3, 2]))).toBeNull();
  });

  it('a Season with an Episode with no Air Date cannot be completed', () => {
    const undated = series([season(1, [ep(1, 1), ep(1, 2, null)])]);
    expect(seriesProgress(undated, marks(), TODAY).completesSeason(marks([1, 1], [1, 2]))).toBe(
      null,
    );
  });

  it.each([
    ['the last Special left', marks([0, 1]), marks([0, 2])],
    ['every Special at once', marks(), marks([0, 1], [0, 2])],
  ])('Specials never complete anything: Marking %s', (_case, given, marking) => {
    const p = seriesProgress(copy, given, TODAY);
    expect(p.completesSeason(marking)).toBeNull();
  });

  it.each([
    ['already Marked does not fill the Season', marks([1, 1], [1, 9]), marks([1, 2]), null],
    ['being Marked does not fill the Season', marks([1, 1]), marks([1, 2], [1, 9]), null],
    ['does not stop the Season completing', marks([1, 1], [1, 9]), marks([1, 2], [1, 3]), 1],
  ])('a Mark on an Episode the copy no longer lists %s', (_case, given, marking, expected) => {
    expect(completes(given, marking)).toBe(expected);
  });

  it('re-Marking the last Episode after an Unmark completes the Season again', () => {
    const completed = marks([1, 1], [1, 2], [1, 3]);
    expect(completes(completed, marks([1, 3]))).toBeNull();
    const afterUnmark = completed.filter((m) => m.episodeNumber !== 3);
    expect(completes(afterUnmark, marks([1, 3]))).toBe(1);
  });

  it.each([
    [
      'a Cascade across a Season boundary: the tapped Episode’s Season',
      marks([1, 1], [1, 2]),
      marks([2, 2], [1, 3], [2, 1]),
      2,
    ],
    [
      'a Cascade that completes an earlier Season only: that Season',
      marks([1, 1], [1, 2]),
      marks([2, 1], [1, 3]),
      1,
    ],
    [
      'only the Season being Marked, not one already complete',
      marks([1, 1], [1, 2], [1, 3], [2, 1]),
      marks([2, 2]),
      2,
    ],
  ])('several Seasons listed: %s', (_case, given, marking, expected) => {
    expect(completes(given, marking)).toBe(expected);
  });
});

describe('seriesProgress: the last Aired Episode', () => {
  it.each([
    ['skips Episodes not Aired yet or undated', twoSeasons, 'S2E1'],
    ['ignores the Specials', series([season(0, [ep(0, 1)]), season(1, [ep(1, 1, null)])]), null],
  ])('%s', (_case, copy, expected) => {
    expect(label(seriesProgress(copy, marks(), TODAY).lastAired)).toBe(expected);
  });

  it('does not depend on what is Marked', () => {
    expect(label(seriesProgress(twoSeasons, marks([1, 1]), TODAY).lastAired)).toBe('S2E1');
  });
});

describe('seriesProgress: allAired, for Completed by hand (set_status refuses it otherwise)', () => {
  it.each([
    ['every numbered Episode Aired', series([season(1, [ep(1, 1), ep(1, 2)])]), true],
    ['one still to come', twoSeasons, false],
    ['one undated', series([season(1, [ep(1, 1), ep(1, 2, null)])]), false],
    ['nothing listed', series([]), false],
    ['only Specials listed', series([season(0, [ep(0, 1)])]), false],
    ['a Special not Aired yet', series([season(0, [ep(0, 1, null)]), season(1, [ep(1, 1)])]), true],
  ])('%s', (_case, copy, expected) => {
    expect(seriesProgress(copy, marks(), TODAY).allAired).toBe(expected);
  });
});

describe('isUpTo', () => {
  it.each([
    ['the same Episode', ep(2, 3), true],
    ['an earlier Episode of the Season', ep(2, 1), true],
    ['any Episode of an earlier Season', ep(1, 9), true],
    ['a later Episode of the Season', ep(2, 4), false],
    ['the first Episode of a later Season', ep(3, 1), false],
  ])('counts %s as up to S2E3', (_case, episode, expected) => {
    expect(isUpTo(episode, ep(2, 3))).toBe(expected);
  });
});
