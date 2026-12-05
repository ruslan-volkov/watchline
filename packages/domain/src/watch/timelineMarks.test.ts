import {
  type CopyEpisode,
  type CopySeason,
  type MarkRef,
  type SeriesCopy,
  type TimelineItem,
  withMarks,
} from '@watchline/domain';

const TODAY = '2026-12-15';

const ep = (s: number, e: number, airDate: string | null): CopyEpisode => ({
  seasonNumber: s,
  episodeNumber: e,
  title: `Épisode ${s}.${e}`,
  airDate,
});
const season = (n: number, episodes: CopyEpisode[]): CopySeason => ({
  seasonNumber: n,
  name: `Saison ${n}`,
  isSpecial: n === 0,
  episodes,
});
const copy = (run: SeriesCopy['run']): SeriesCopy => ({
  run,
  seasons: [
    season(1, [ep(1, 1, '2026-12-01'), ep(1, 2, '2026-12-08')]),
    season(2, [ep(2, 1, null)]),
  ],
});
const marks = (...refs: [number, number][]): MarkRef[] =>
  refs.map(([seasonNumber, episodeNumber]) => ({ seasonNumber, episodeNumber }));

const veilleurs: TimelineItem = {
  entryId: 'veilleurs',
  mediaId: 'media-veilleurs',
  tmdbId: 1,
  mediaType: 'tv',
  title: 'Les Veilleurs',
  posterPath: null,
  backdropPath: null,
  kind: 'episode',
  date: '2026-12-01',
  episode: { seasonNumber: 1, episodeNumber: 1, title: 'Épisode 1.1' },
};
const comete: TimelineItem = {
  ...veilleurs,
  entryId: 'comete',
  mediaId: 'media-comete',
  mediaType: 'movie',
  title: 'Comète',
  kind: 'release',
  episode: null,
};

/** The Series' item after the Marks, as `S1E2 2026-12-08`, `à jour`, or `none`. */
const after = (run: SeriesCopy['run'], given: MarkRef[]) => {
  const item = withMarks([comete, veilleurs], 'veilleurs', copy(run), given, TODAY).find(
    (i) => i.entryId === 'veilleurs',
  );
  if (!item) return 'none';
  return item.episode
    ? `S${item.episode.seasonNumber}E${item.episode.episodeNumber} ${item.date ?? 'undated'} ${item.episode.title}`
    : `à jour ${item.date ?? 'undated'}`;
};

describe('withMarks: the Next Episode moves with the Marks', () => {
  it.each([
    ['a Mark moves it to the next Episode', marks([1, 1]), 'S1E2 2026-12-08 Épisode 1.2'],
    ['across a Season, to one with no Air Date', marks([1, 1], [1, 2]), 'S2E1 undated Épisode 2.1'],
    ['an Unmark moves it back', marks(), 'S1E1 2026-12-01 Épisode 1.1'],
  ])('%s', (_case, given, expected) => {
    expect(after('running', given)).toBe(expected);
  });

  it('a Series caught up while Running waits for a date', () => {
    expect(after('running', marks([1, 1], [1, 2], [2, 1]))).toBe('à jour undated');
  });

  it('a Series caught up once Ended leaves the Timeline', () => {
    expect(after('ended', marks([1, 1], [1, 2], [2, 1]))).toBe('none');
  });

  it('leaves the other items alone', () => {
    const items = withMarks([comete, veilleurs], 'veilleurs', copy('running'), marks(), TODAY);
    expect(items[0]).toBe(comete);
  });

  it('leaves the items alone when the entry has no Next Episode item', () => {
    const items = [comete];
    expect(withMarks(items, 'veilleurs', copy('running'), marks([1, 1]), TODAY)).toEqual([comete]);
  });
});
