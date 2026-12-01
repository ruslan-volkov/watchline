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

  it('dates Episodes one a week from today, and leaves an undated Return undated', async () => {
    const { run, seasons } = await catalogue.fetch({ mediaType: 'tv', tmdbId: 200005 });
    expect(run).toBe('running');
    expect(seasons.map((s) => s.episodes.map((e) => e.airDate))).toEqual([
      ['2026-08-03', '2026-08-10', '2026-08-17', '2026-08-24', '2026-08-31', '2026-09-07'],
      [null, null],
    ]);
  });
});
