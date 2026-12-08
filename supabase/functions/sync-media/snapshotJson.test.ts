import type { MediaSnapshot, SeasonSnapshot } from './catalogue';
import { snapshotJson } from './snapshotJson';

const movie: MediaSnapshot = {
  ref: { mediaType: 'movie', tmdbId: 693134 },
  title: { fr: 'Dune : Deuxième partie', en: 'Dune: Part Two' },
  originalTitle: 'Dune: Part Two',
  overview: { fr: 'Le voyage de Paul Atréides.', en: 'Paul Atreides’ journey.' },
  posterPath: 'https://image.tmdb.org/t/p/w500/poster.jpg',
  backdropPath: null,
  releaseDate: '2024-02-27',
  run: null,
  seasons: [],
};

const season = (overrides: Partial<SeasonSnapshot>): SeasonSnapshot => ({
  seasonNumber: 1,
  name: { fr: 'Saison 1', en: 'Season 1' },
  isSpecial: false,
  episodes: [],
  ...overrides,
});

describe('the snapshot sync-media stores', () => {
  it('stores the French in the columns readers have always read, and the English beside it', () => {
    expect(snapshotJson(movie)).toEqual({
      tmdb_id: 693134,
      media_type: 'movie',
      title: 'Dune : Deuxième partie',
      title_en: 'Dune: Part Two',
      original_title: 'Dune: Part Two',
      overview: 'Le voyage de Paul Atréides.',
      overview_en: 'Paul Atreides’ journey.',
      poster_path: 'https://image.tmdb.org/t/p/w500/poster.jpg',
      backdrop_path: null,
      release_date: '2024-02-27',
      run: null,
      seasons: [],
    });
  });

  it('fills a missing translation from the other Language', () => {
    const json = snapshotJson({
      ...movie,
      title: { fr: null, en: 'Dune: Part Two' },
      overview: { fr: 'Le voyage de Paul Atréides.', en: null },
    });
    expect(json).toMatchObject({
      title: 'Dune: Part Two',
      overview_en: 'Le voyage de Paul Atréides.',
    });
  });

  it('falls back to the original title when neither Language has one', () => {
    const json = snapshotJson({ ...movie, title: { fr: null, en: null }, originalTitle: 'Дюна' });
    expect(json).toMatchObject({ title: 'Дюна', title_en: 'Дюна', original_title: 'Дюна' });
  });

  it('leaves the overview empty when neither Language has one', () => {
    const json = snapshotJson({ ...movie, overview: { fr: null, en: null } });
    expect(json).toMatchObject({ overview: null, overview_en: null });
  });

  it('names Seasons and Episodes in both Languages, falling back to the other one', () => {
    const json = snapshotJson({
      ...movie,
      ref: { mediaType: 'tv', tmdbId: 1396 },
      seasons: [
        season({
          name: { fr: 'Saison 1', en: null },
          episodes: [
            { episodeNumber: 1, title: { fr: 'Chute libre', en: 'Pilot' }, airDate: '2008-01-20' },
            { episodeNumber: 2, title: { fr: null, en: 'Cat’s in the Bag…' }, airDate: null },
          ],
        }),
      ],
    });
    expect(json.seasons).toEqual([
      {
        season_number: 1,
        name: 'Saison 1',
        name_en: 'Saison 1',
        episodes: [
          { episode_number: 1, title: 'Chute libre', title_en: 'Pilot', air_date: '2008-01-20' },
          {
            episode_number: 2,
            title: 'Cat’s in the Bag…',
            title_en: 'Cat’s in the Bag…',
            air_date: null,
          },
        ],
      },
    ]);
  });

  it('names a Season or Episode neither Language names generically, in each Language', () => {
    const json = snapshotJson({
      ...movie,
      ref: { mediaType: 'tv', tmdbId: 1396 },
      seasons: [
        season({
          seasonNumber: 0,
          isSpecial: true,
          name: { fr: null, en: null },
          episodes: [{ episodeNumber: 3, title: { fr: null, en: null }, airDate: null }],
        }),
        season({ seasonNumber: 2, name: { fr: null, en: null } }),
      ],
    });
    expect(json.seasons).toEqual([
      {
        season_number: 0,
        name: 'Épisodes spéciaux',
        name_en: 'Specials',
        episodes: [
          { episode_number: 3, title: 'Épisode 3', title_en: 'Episode 3', air_date: null },
        ],
      },
      { season_number: 2, name: 'Saison 2', name_en: 'Season 2', episodes: [] },
    ]);
  });
});
