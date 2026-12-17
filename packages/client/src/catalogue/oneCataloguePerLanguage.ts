import type { Language } from '../language/inLanguage';
import type { MediaProvider } from './mediaProvider';

export function oneCataloguePerLanguage(
  create: (language: Language) => MediaProvider,
): (language: Language) => MediaProvider {
  const byLanguage = new Map<Language, MediaProvider>();
  return (language) => {
    let catalogue = byLanguage.get(language);
    if (!catalogue) {
      catalogue = create(language);
      byLanguage.set(language, catalogue);
    }
    return catalogue;
  };
}
