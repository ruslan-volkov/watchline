import {
  type CopyEpisode,
  type CopySeason,
  nowWatchingCard,
  type SeriesCopy,
} from '@watchline/domain';

const TODAY = '2026-12-01';

const ep = (s: number, e: number, airDate: string | null = '2026-01-01'): CopyEpisode => ({
  seasonNumber: s,
  episodeNumber: e,
  title: `Épisode ${e}`,
  airDate,
});

const season = (n: number, episodes: CopyEpisode[]): CopySeason => ({
  seasonNumber: n,
  name: `Saison ${n}`,
  isSpecial: n === 0,
  episodes,
});

/** S1: three aired Episodes. S2: one aired, one tomorrow, one with no Air Date. */
const twoSeasons: SeriesCopy = {
  run: 'running',
  seasons: [
    season(1, [ep(1, 1), ep(1, 2), ep(1, 3)]),
    season(2, [ep(2, 1, '2026-11-24'), ep(2, 2, '2026-12-02'), ep(2, 3, null)]),
  ],
};

const marks = (...refs: [number, number][]) =>
  refs.map(([seasonNumber, episodeNumber]) => ({ seasonNumber, episodeNumber }));

describe('nowWatchingCard', () => {
  it('shows the Next Episode after the furthest Mark, and Progress against the copy', () => {
    const card = nowWatchingCard(twoSeasons, marks([1, 1], [1, 3], [9, 9]), TODAY);
    expect(card.subtitle).toBe('S2E1 · 2/6');
    expect(card.progress).toBeCloseTo(2 / 6);
    expect(card.nextEpisodeAired).toBe(true);
  });

  it.each([
    ['Aired today or earlier', marks([1, 3]), true],
    ['airs tomorrow', marks([2, 1]), false],
    ['has no Air Date', marks([2, 2]), false],
  ])(
    'only a Next Episode that has Aired can be Marked from the card: one that %s',
    (_c, given, aired) => {
      expect(nowWatchingCard(twoSeasons, given, TODAY).nextEpisodeAired).toBe(aired);
    },
  );

  it('is waiting for a date when the Next Episode has none', () => {
    const card = nowWatchingCard(twoSeasons, marks([2, 2]), TODAY);
    expect(card.awaitingDate).toBe(true);
    expect(card.subtitle).toBe('S2E3 · 1/6');
  });

  it('reads as caught up once the last Episode is Marked', () => {
    const card = nowWatchingCard(twoSeasons, marks([2, 3]), TODAY);
    expect(card.nextEpisode).toBeNull();
    expect(card.nextEpisodeAired).toBe(false);
    expect(card.subtitle).toBe('Terminé · 1/6');
  });

  it('is waiting for Episodes when the copy lists none yet', () => {
    const card = nowWatchingCard({ run: 'unreleased', seasons: [] }, marks(), TODAY);
    expect(card.subtitle).toBe('Épisodes à venir');
    expect(card.awaitingDate).toBe(true);
  });

  it('has nothing to show before the Series is in the copy', () => {
    const card = nowWatchingCard(null, marks([1, 1]), TODAY);
    expect([card.watched, card.total, card.progress]).toEqual([0, 0, 0]);
    expect(card.nextEpisode).toBeNull();
    expect(card.awaitingDate).toBe(false);
    expect(card.subtitle).toBe('Épisodes indisponibles');
  });

  it.each([
    ['its Season’s last unwatched Episode', marks([1, 1], [1, 2]), true],
    ['its Season’s last, with a skipped one still unwatched', marks([1, 2]), false],
    ['an Episode with more left in its Season', marks([1, 1]), false],
    ['in a Season with Episodes not Aired yet', marks([1, 3]), false],
    ['none: caught up', marks([2, 3]), false],
  ])('Marking the Next Episode completes its Season when it is %s', (_c, given, completes) => {
    expect(nowWatchingCard(twoSeasons, given, TODAY).nextEpisodeCompletesSeason).toBe(completes);
  });

  it('completes no Season before the Series is in the copy', () => {
    expect(nowWatchingCard(null, marks([1, 1]), TODAY).nextEpisodeCompletesSeason).toBe(false);
  });
});
