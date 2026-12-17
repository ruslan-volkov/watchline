import { phoneCatalogues } from './provider';

describe('phoneCatalogues', () => {
  it('keeps one Catalogue per Language, so a Language change is a new Catalogue', () => {
    const catalogueIn = phoneCatalogues({ tmdbAccessToken: undefined });

    expect(catalogueIn('fr')).toBe(catalogueIn('fr'));
    expect(catalogueIn('en')).not.toBe(catalogueIn('fr'));
  });

  it.each([
    ['fr', 'Comète'],
    ['en', 'Comet'],
  ] as const)('answers in the Language it is asked for (%s)', async (language, title) => {
    const [movie] = await phoneCatalogues({ tmdbAccessToken: undefined })(language).search(title);

    expect(movie.title).toBe(title);
  });
});
