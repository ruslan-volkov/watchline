import { fixtureCatalogue } from './fixtureCatalogue';

describe('the fixtures Catalogue', () => {
  const catalogue = fixtureCatalogue({ today: () => '2026-12-31' });

  it('dates Media from today, so the Timeline always has something on it', async () => {
    await expect(catalogue.fetch({ mediaType: 'movie', tmdbId: 100002 })).resolves.toMatchObject({
      title: { fr: 'Comète', en: 'Comet' },
      releaseDate: '2027-01-01',
    });
  });

  // The Maestro flows add « Comète » and « Signal » from the app's offline Media Search.
  it('answers for the Series Maestro adds, as Unreleased', async () => {
    await expect(catalogue.fetch({ mediaType: 'tv', tmdbId: 200003 })).resolves.toMatchObject({
      title: { fr: 'Signal', en: 'Signal' },
      releaseDate: '2027-01-02',
      run: 'unreleased',
    });
  });

  it('gives the French and English texts, and no English where a fixture has none', async () => {
    await expect(catalogue.fetch({ mediaType: 'movie', tmdbId: 100006 })).resolves.toMatchObject({
      title: { fr: 'Papier mâché', en: 'Papier-Mâché' },
      originalTitle: 'Papier mâché',
      overview: { fr: 'Le portrait d’une artiste au bord de la rupture.', en: null },
    });
  });

  it('names untitled Episodes and Seasons generically in each Language', async () => {
    const { seasons } = await catalogue.fetch({ mediaType: 'tv', tmdbId: 200006 });
    expect(seasons.map((s) => s.name)).toEqual([
      { fr: 'Épisodes spéciaux', en: 'Specials' },
      { fr: 'Saison 1', en: 'Season 1' },
      { fr: 'Saison 2', en: 'Season 2' },
    ]);
    expect(seasons[1].episodes.slice(0, 2).map((e) => e.title)).toEqual([
      { fr: 'La colocation', en: 'The Flatshare' },
      { fr: 'Épisode 2', en: 'Episode 2' },
    ]);
  });

  it('tells a Movie and a Series with the same id apart', async () => {
    await expect(catalogue.fetch({ mediaType: 'tv', tmdbId: 100002 })).rejects.toMatchObject({
      kind: 'not_found',
    });
  });

  it('dates Episodes one a week from today, and leaves an undated Return undated', async () => {
    const { run, seasons } = await catalogue.fetch({ mediaType: 'tv', tmdbId: 200005 });
    expect(run).toBe('running');
    expect(seasons.map((s) => s.episodes.map((e) => e.airDate))).toEqual([
      ['2026-08-03', '2026-08-10', '2026-08-17', '2026-08-24', '2026-08-31', '2026-09-07'],
      [null, null],
    ]);
  });
});
