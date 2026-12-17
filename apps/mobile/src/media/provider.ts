import { createMediaProvider, type MediaProvider } from '@watchline/client';
import type { Language } from '@watchline/i18n';

export function phoneCatalogues(config: {
  tmdbAccessToken: string | undefined;
}): (language: Language) => MediaProvider {
  const byLanguage = new Map<Language, MediaProvider>();
  return (language) => {
    let catalogue = byLanguage.get(language);
    if (!catalogue) {
      catalogue = createMediaProvider({ ...config, language });
      byLanguage.set(language, catalogue);
    }
    return catalogue;
  };
}

export const catalogueIn = phoneCatalogues({
  tmdbAccessToken: process.env.EXPO_PUBLIC_TMDB_ACCESS_TOKEN,
});
