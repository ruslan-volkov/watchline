import type { Language } from '../language/inLanguage';
import type { MediaProvider } from './mediaProvider';
import { oneCataloguePerLanguage } from './oneCataloguePerLanguage';

const fakeCatalogue = (language: Language) => ({ language }) as unknown as MediaProvider;

describe('oneCataloguePerLanguage', () => {
  it('creates a Catalogue the first time a Language is asked for, then keeps it', () => {
    const create = jest.fn(fakeCatalogue);
    const catalogueIn = oneCataloguePerLanguage(create);

    expect(catalogueIn('fr')).toBe(catalogueIn('fr'));
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('gives each Language its own Catalogue', () => {
    const catalogueIn = oneCataloguePerLanguage(fakeCatalogue);

    expect(catalogueIn('en')).not.toBe(catalogueIn('fr'));
    expect(catalogueIn('en')).toEqual({ language: 'en' });
  });
});
