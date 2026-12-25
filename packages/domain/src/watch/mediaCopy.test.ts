import {
  type CopyEpisode,
  type CopySeason,
  numberedSeasons,
  seasonSections,
} from '@watchline/domain';
import { specials } from './mediaCopy';

const ep = (s: number, e: number): CopyEpisode => ({
  seasonNumber: s,
  episodeNumber: e,
  title: `Épisode ${e}`,
  airDate: '2026-01-01',
});

const season = (n: number, episodes: CopyEpisode[]): CopySeason => ({
  seasonNumber: n,
  name: n === 0 ? 'Specials' : `Saison ${n}`,
  isSpecial: n === 0,
  episodes,
});

const copy = (...seasons: CopySeason[]) => ({ run: 'running' as const, seasons });

describe('specials: the « Épisodes spéciaux » section of the detail screen', () => {
  it('is the Season 0 the copy lists', () => {
    const s0 = season(0, [ep(0, 1), ep(0, 2)]);
    expect(specials(copy(s0, season(1, [ep(1, 1)])))).toBe(s0);
  });

  it.each([
    ['the copy lists no Specials', copy(season(1, [ep(1, 1)]))],
    ['the copy lists a Season 0 with no Episode', copy(season(0, []), season(1, [ep(1, 1)]))],
    ['there is no copy yet', null],
  ])('is hidden when %s', (_case, given) => {
    expect(specials(given)).toBeNull();
  });
});

describe('numberedSeasons: the Seasons the detail screen counts', () => {
  it('leaves the Specials out', () => {
    const given = copy(season(0, [ep(0, 1)]), season(1, [ep(1, 1)]), season(2, [ep(2, 1)]));
    expect(numberedSeasons(given).map((s) => s.seasonNumber)).toEqual([1, 2]);
  });
});

describe('seasonSections: the sections a Series’ details page lists', () => {
  const shown = (given: Parameters<typeof seasonSections>[0]) =>
    seasonSections(given).map((s) => s.seasonNumber);

  it('lists the Specials after the numbered Seasons', () => {
    expect(
      shown(copy(season(0, [ep(0, 1)]), season(1, [ep(1, 1)]), season(2, [ep(2, 1)]))),
    ).toEqual([1, 2, 0]);
  });

  it.each([
    ['the copy lists no Specials', copy(season(1, [ep(1, 1)]))],
    ['the copy lists a Season 0 with no Episode', copy(season(0, []), season(1, [ep(1, 1)]))],
  ])('lists no Specials when %s', (_case, given) => {
    expect(shown(given)).toEqual([1]);
  });

  it('lists nothing before the copy has loaded', () => {
    expect(shown(null)).toEqual([]);
  });
});
