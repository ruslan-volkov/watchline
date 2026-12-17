import { createMediaProvider, oneCataloguePerLanguage } from '@watchline/client';

export const phoneCatalogues = (config: { tmdbAccessToken: string | undefined }) =>
  oneCataloguePerLanguage((language) => createMediaProvider({ ...config, language }));

export const catalogueIn = phoneCatalogues({
  tmdbAccessToken: process.env.EXPO_PUBLIC_TMDB_ACCESS_TOKEN,
});
