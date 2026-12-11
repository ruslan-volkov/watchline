import { rowCompletesSeason } from './homeRows';
import type { CopyEpisode, SeriesCopy } from './mediaCopy';
import { nowWatchingCard } from './nowWatchingCard';
import type { MarkRef } from './seriesProgress';

const TODAY = '2026-12-01';

const ep = (s: number, e: number): CopyEpisode => ({
  seasonNumber: s,
  episodeNumber: e,
  title: `Épisode ${e}`,
  airDate: '2026-01-01',
});

/** S1: two Aired Episodes. S2: one. */
const copy: SeriesCopy = {
  run: 'running',
  seasons: [
    { seasonNumber: 1, name: 'Saison 1', isSpecial: false, episodes: [ep(1, 1), ep(1, 2)] },
    { seasonNumber: 2, name: 'Saison 2', isSpecial: false, episodes: [ep(2, 1)] },
  ],
};

const card = (mediaId: string, marks: MarkRef[]) => ({
  ...nowWatchingCard(copy, marks, TODAY),
  entry: { media_id: mediaId },
});

const row = (mediaId: string, episode: MarkRef | undefined) => ({
  mediaId,
  episode,
  check: episode ? ('episode' as const) : ('movie' as const),
});

describe('rowCompletesSeason', () => {
  it('is true when the row’s check Marks the last unwatched Episode of a Season', () => {
    const cards = [card('a', [ep(1, 1)])];
    expect(rowCompletesSeason(cards, row('a', ep(1, 2)))).toBe(true);
  });

  it('is false for any other Episode', () => {
    const cards = [card('a', [])];
    expect(rowCompletesSeason(cards, row('a', ep(1, 1)))).toBe(false);
  });

  it('reads the card of the row’s own Series', () => {
    const cards = [card('a', []), card('b', [ep(1, 1)])];
    expect(rowCompletesSeason(cards, row('a', ep(1, 1)))).toBe(false);
    expect(rowCompletesSeason(cards, row('b', ep(1, 2)))).toBe(true);
  });

  it('is false when the row shows another Episode than the card’s Next Episode', () => {
    const cards = [card('a', [ep(1, 1)])];
    expect(rowCompletesSeason(cards, row('a', ep(2, 1)))).toBe(false);
  });

  it('is false for a Movie, or a Series with no card', () => {
    expect(rowCompletesSeason([], row('a', ep(1, 2)))).toBe(false);
    expect(rowCompletesSeason([card('a', [ep(1, 1)])], row('a', undefined))).toBe(false);
  });
});
