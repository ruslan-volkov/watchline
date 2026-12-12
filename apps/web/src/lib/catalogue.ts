import { createCatalogueFunctionProvider, type MediaProvider } from '@watchline/client';
import type { Language } from '@watchline/i18n';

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
