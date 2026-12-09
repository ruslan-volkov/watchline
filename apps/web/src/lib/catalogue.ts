import { createCatalogueFunctionProvider, type MediaProvider } from '@watchline/client';
import type { Language } from '@watchline/i18n';

/**
 * The web's Catalogue in each Language: the catalogue Edge Function, called with the anon
 * key. The TMDB token never reaches the browser (docs/adr/0005). Each Language keeps one
 * Catalogue, so it changes only when the User's Language does.
 */
export function webCatalogues(config: {
  supabaseUrl: string;
  anonKey: string;
}): (language: Language) => MediaProvider {
  const byLanguage = new Map<Language, MediaProvider>();
  return (language) => {
    let catalogue = byLanguage.get(language);
    if (!catalogue) {
      catalogue = createCatalogueFunctionProvider({ ...config, language });
      byLanguage.set(language, catalogue);
    }
    return catalogue;
  };
}
