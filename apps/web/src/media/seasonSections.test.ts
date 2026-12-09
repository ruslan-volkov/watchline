import type { CopySeason, SeriesCopy } from '@watchline/domain';

import { seasonSections } from './seasonSections';

const season = (seasonNumber: number, episodeCount = 2): CopySeason => ({
  seasonNumber,
  name: seasonNumber === 0 ? 'Specials' : `Season ${seasonNumber}`,
  isSpecial: seasonNumber === 0,
  episodes: Array.from({ length: episodeCount }, (_, i) => ({
    seasonNumber,
    episodeNumber: i + 1,
    title: `Episode ${i + 1}`,
    airDate: '2026-01-05',
  })),
});

/** A copy as sync-media writes it: Seasons in order, the Specials first when listed. */
const copy = (...seasons: CopySeason[]): SeriesCopy => ({ run: 'running', seasons });

const shown = (sections: ReturnType<typeof seasonSections>) =>
  sections.map((s) => [s.season.seasonNumber, s.openAtFirst]);

describe('seasonSections: the sections a Series’ details page lists', () => {
  it('lists the Specials after the numbered Seasons', () => {
    expect(shown(seasonSections(copy(season(0), season(1), season(2)), 1))).toEqual([
      [1, true],
      [2, false],
      [0, false],
    ]);
  });

  it('lists no Specials section for a Series with no Specials', () => {
    expect(shown(seasonSections(copy(season(1), season(2)), 2))).toEqual([
      [1, false],
      [2, true],
    ]);
  });

  it('lists no Specials section when the copy’s Season 0 has no Episode', () => {
    expect(shown(seasonSections(copy(season(0, 0), season(1)), 1))).toEqual([[1, true]]);
  });

  it('keeps the Specials closed at first, even with nothing to open on', () => {
    expect(shown(seasonSections(copy(season(0), season(1)), null))).toEqual([
      [1, false],
      [0, false],
    ]);
  });

  it('lists nothing before the copy has loaded', () => {
    expect(seasonSections(null, null)).toEqual([]);
  });
});
