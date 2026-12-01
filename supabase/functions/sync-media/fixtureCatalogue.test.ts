import { fixtureCatalogue } from './fixtureCatalogue';

describe('the fixtures Catalogue', () => {
  const catalogue = fixtureCatalogue({ today: () => '2026-12-31' });

  it('dates Media from today, so the Timeline always has something on it', async () => {
    await expect(catalogue.fetch({ mediaType: 'movie', tmdbId: 100002 })).resolves.toMatchObject({
      title: 'Comète',
      releaseDate: '2027-01-01',
    });
  });

  // The Maestro flows add « Comète » and « Signal » from the app's offline Media Search.
  it('answers for the Series Maestro adds, as Unreleased', async () => {
    await expect(catalogue.fetch({ mediaType: 'tv', tmdbId: 200003 })).resolves.toMatchObject({
      title: 'Signal',
      releaseDate: '2027-01-02',
      run: 'unreleased',
    });
  });

  it('tells a Movie and a Series with the same id apart', async () => {
    await expect(catalogue.fetch({ mediaType: 'tv', tmdbId: 100002 })).rejects.toMatchObject({
      kind: 'not_found',
    });
  });
});
