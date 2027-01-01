import {
  type CopyEpisode,
  type CopySeason,
  EntryError,
  type MarkRef,
  type SeriesCopy,
  seriesProgress,
  type WatchStatus,
} from '@watchline/domain';

import type { EntryChange } from './api';
import { createMarkFlow, type MarkFlowSource } from './markFlow';

const TODAY = '2026-12-01';
const MEDIA_ID = 'media-1';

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

const series: SeriesCopy = {
  run: 'running',
  seasons: [
    season(0, [ep(0, 1), ep(0, 2), ep(0, 3, '2026-12-02')]),
    season(1, [ep(1, 1), ep(1, 2), ep(1, 3)]),
    season(2, [ep(2, 1, '2026-11-24'), ep(2, 2, '2026-12-02')]),
  ],
};

const label = (e: MarkRef) => `S${e.seasonNumber}E${e.episodeNumber}`;

type Write =
  | { kind: 'mark'; episodes: string[]; mode: 'manual' | 'cascade' }
  | { kind: 'unmark'; episodes: string[] }
  | { kind: 'setStatus'; status: WatchStatus }
  | { kind: 'remove'; mediaId: string };

function seriesWithMarks(
  marked: [number, number][],
  {
    previousStatus = 'watching',
    statusAfter = 'watching',
    refuse,
  }: {
    previousStatus?: WatchStatus | null;
    statusAfter?: WatchStatus;
    refuse?: EntryError;
  } = {},
) {
  const writes: Write[] = [];
  const marks: MarkRef[] = marked.map(([seasonNumber, episodeNumber]) => ({
    seasonNumber,
    episodeNumber,
  }));
  const change = (): EntryChange => ({
    entry: { media_id: MEDIA_ID, status: statusAfter } as EntryChange['entry'],
    marks: [],
    previousStatus,
  });
  const write = async (w: Write) => {
    writes.push(w);
    if (refuse) throw refuse;
    return change();
  };
  const source: MarkFlowSource = {
    progress: seriesProgress(series, marks, TODAY),
    isMarked: (e) => marks.some((m) => label(m) === label(e)),
    markEpisodes: (episodes, mode) => write({ kind: 'mark', episodes: episodes.map(label), mode }),
    unmarkEpisodes: (episodes) => write({ kind: 'unmark', episodes: episodes.map(label) }),
    setStatus: (status) => write({ kind: 'setStatus', status }),
    removeEntry: async (mediaId) => {
      writes.push({ kind: 'remove', mediaId });
    },
  };
  return { flow: createMarkFlow(source), writes };
}

describe('markFlow: what a tap on an Episode means', () => {
  it('unmarks a Marked Episode', () => {
    const { flow } = seriesWithMarks([[1, 1]]);
    expect(flow.tap(ep(1, 1))).toEqual({ kind: 'unmark' });
  });

  it('marks an Episode with no earlier unwatched Aired Episode', () => {
    const { flow } = seriesWithMarks([[1, 1]]);
    expect(flow.tap(ep(1, 2))).toEqual({ kind: 'mark' });
  });

  it('asks, with how many earlier Aired Episodes are unwatched', () => {
    const { flow } = seriesWithMarks([[1, 1]]);
    expect(flow.tap(ep(2, 1, '2026-11-24'))).toEqual({ kind: 'ask', earlier: 2 });
  });

  it('refuses an Episode that has not Aired', () => {
    const { flow } = seriesWithMarks([]);
    expect(flow.tap(ep(2, 2, '2026-12-02'))).toEqual({ kind: 'unaired' });
  });

  it('still unmarks an Episode Marked before it Aired', () => {
    const { flow } = seriesWithMarks([[2, 2]]);
    expect(flow.tap(ep(2, 2, '2026-12-02'))).toEqual({ kind: 'unmark' });
  });
});

describe('markFlow: running the choice', () => {
  it('marks only this one', async () => {
    const { flow, writes } = seriesWithMarks([]);
    const marked = await flow.mark(ep(1, 3));
    expect(writes).toEqual([{ kind: 'mark', episodes: ['S1E3'], mode: 'manual' }]);
    expect(marked.episodes.map(label)).toEqual(['S1E3']);
  });

  it('marks this one with the earlier ones, as a Cascade', async () => {
    const { flow, writes } = seriesWithMarks([[1, 2]]);
    const marked = await flow.mark(ep(2, 1, '2026-11-24'), { withEarlier: true });
    expect(writes).toEqual([{ kind: 'mark', episodes: ['S1E1', 'S1E3', 'S2E1'], mode: 'cascade' }]);
    expect(marked.episodes.map(label)).toEqual(['S1E1', 'S1E3', 'S2E1']);
  });

  it('unmarks one Episode', async () => {
    const { flow, writes } = seriesWithMarks([[1, 1]]);
    await flow.unmark(ep(1, 1));
    expect(writes).toEqual([{ kind: 'unmark', episodes: ['S1E1'] }]);
  });

  it('refuses to mark an Episode that has not Aired, without a write', async () => {
    const { flow, writes } = seriesWithMarks([]);
    await expect(flow.mark(ep(2, 2, '2026-12-02'))).rejects.toEqual(
      new EntryError('not_aired', [{ seasonNumber: 2, episodeNumber: 2 }]),
    );
    expect(writes).toEqual([]);
  });

  it('passes a refused Mark back as the EntryError', async () => {
    const refused = new EntryError('not_synced', []);
    const { flow } = seriesWithMarks([], { refuse: refused });
    await expect(flow.mark(ep(1, 1))).rejects.toBe(refused);
  });
});

describe('markFlow: a whole Season', () => {
  it('marks every Aired Episode of the Season not yet Marked, without asking', async () => {
    const { flow, writes } = seriesWithMarks([[2, 1]]);
    await flow.markSeason(1);
    expect(writes).toEqual([{ kind: 'mark', episodes: ['S1E1', 'S1E2', 'S1E3'], mode: 'manual' }]);
  });

  it('counts the unwatched Episodes of the Seasons before it, and none before the Specials', () => {
    const { flow } = seriesWithMarks([[1, 2]]);
    expect(flow.earlierThanSeason(2)).toBe(2);
    expect(flow.earlierThanSeason(1)).toBe(0);
    expect(flow.earlierThanSeason(0)).toBe(0);
  });

  it('marks the Season with the earlier unwatched Episodes, and Undo takes back only those', async () => {
    const { flow, writes } = seriesWithMarks([[1, 2]]);
    const marked = await flow.markSeasonWithEarlier(2);
    await marked.undo();
    expect(writes.slice(0, 2)).toEqual([
      { kind: 'mark', episodes: ['S1E1', 'S1E3', 'S2E1'], mode: 'cascade' },
      { kind: 'unmark', episodes: ['S1E1', 'S1E3', 'S2E1'] },
    ]);
  });

  it('leaves out the Episodes that have not Aired', async () => {
    const { flow, writes } = seriesWithMarks([]);
    await flow.markSeason(2);
    expect(writes).toEqual([{ kind: 'mark', episodes: ['S2E1'], mode: 'manual' }]);
  });

  it('unmarks every Aired Episode of the Season', async () => {
    const { flow, writes } = seriesWithMarks([
      [1, 1],
      [1, 2],
      [1, 3],
    ]);
    await flow.unmarkSeason(1);
    expect(writes).toEqual([{ kind: 'unmark', episodes: ['S1E1', 'S1E2', 'S1E3'] }]);
  });
});

describe('markFlow: the Specials', () => {
  it('marks a Special without asking, whatever is unwatched before it', () => {
    const { flow } = seriesWithMarks([]);
    expect(flow.tap(ep(0, 2))).toEqual({ kind: 'mark' });
  });

  it('never makes a Special part of a Cascade', async () => {
    const { flow, writes } = seriesWithMarks([]);
    await flow.mark(ep(1, 3), { withEarlier: true });
    expect(writes).toEqual([{ kind: 'mark', episodes: ['S1E1', 'S1E2', 'S1E3'], mode: 'cascade' }]);
  });

  it('marks every Aired Special not yet Marked, without asking', async () => {
    const { flow, writes } = seriesWithMarks([[0, 1]]);
    await flow.markSeason(0);
    expect(writes).toEqual([{ kind: 'mark', episodes: ['S0E2'], mode: 'manual' }]);
  });

  it('unmarks every Aired Special', async () => {
    const { flow, writes } = seriesWithMarks([
      [0, 1],
      [0, 2],
    ]);
    await flow.unmarkSeason(0);
    expect(writes).toEqual([{ kind: 'unmark', episodes: ['S0E1', 'S0E2'] }]);
  });
});

describe('markFlow: whether a Mark completes a Season (the Season confetti)', () => {
  it('answers yes for the last unwatched Episode of a Season, and no for any other', () => {
    const { flow } = seriesWithMarks([
      [1, 1],
      [1, 2],
    ]);
    expect(flow.completesSeason(ep(1, 3))).toBe(true);
    const { flow: early } = seriesWithMarks([[1, 1]]);
    expect(early.completesSeason(ep(1, 2))).toBe(false);
  });

  it('answers yes for a Cascade that fills the Season, and no for the Episode alone', () => {
    const { flow } = seriesWithMarks([]);
    expect(flow.completesSeason(ep(1, 3), { withEarlier: true })).toBe(true);
    expect(flow.completesSeason(ep(1, 3))).toBe(false);
  });

  it('answers yes for a whole Season Marked at once, and no once it is already complete', () => {
    expect(seriesWithMarks([[1, 2]]).flow.seasonCompletes(1)).toBe(true);
    const complete = seriesWithMarks([
      [1, 1],
      [1, 2],
      [1, 3],
    ]);
    expect(complete.flow.seasonCompletes(1)).toBe(false);
  });

  it('never answers yes for a Season with an Episode still to Air', () => {
    const { flow } = seriesWithMarks([]);
    expect(flow.seasonCompletes(2)).toBe(false);
    expect(flow.completesSeason(ep(2, 1, '2026-11-24'))).toBe(false);
  });

  it('never answers yes for the Specials', () => {
    const { flow } = seriesWithMarks([[0, 1]]);
    expect(flow.completesSeason(ep(0, 2))).toBe(false);
    expect(flow.seasonCompletes(0)).toBe(false);
  });
});

describe('markFlow: Undo after a Cascade (ADR 0002)', () => {
  const cascade = async (options: Parameters<typeof seriesWithMarks>[1]) => {
    const { flow, writes } = seriesWithMarks([], options);
    const marked = await flow.mark(ep(1, 3), { withEarlier: true });
    writes.length = 0;
    await marked.undo();
    return writes;
  };

  it('Removes the entry the Cascade created', async () => {
    expect(await cascade({ previousStatus: null })).toEqual([
      { kind: 'remove', mediaId: MEDIA_ID },
    ]);
  });

  it('unmarks the Cascade and puts the Status from before it back', async () => {
    expect(await cascade({ previousStatus: 'plan_to_watch', statusAfter: 'watching' })).toEqual([
      { kind: 'unmark', episodes: ['S1E1', 'S1E2', 'S1E3'] },
      { kind: 'setStatus', status: 'plan_to_watch' },
    ]);
  });

  it('only unmarks when the Unmark already left the Status from before', async () => {
    expect(await cascade({ previousStatus: 'watching', statusAfter: 'watching' })).toEqual([
      { kind: 'unmark', episodes: ['S1E1', 'S1E2', 'S1E3'] },
    ]);
  });

  it('leaves a Series that was Completed as the Unmark left it', async () => {
    expect(await cascade({ previousStatus: 'completed', statusAfter: 'watching' })).toEqual([
      { kind: 'unmark', episodes: ['S1E1', 'S1E2', 'S1E3'] },
    ]);
  });
});
