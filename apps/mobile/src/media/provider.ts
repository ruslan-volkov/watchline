import { createMediaProvider, type MediaProvider } from '@watchline/client';

/** The Catalogue this build reads from: TMDB when EXPO_PUBLIC_TMDB_ACCESS_TOKEN is set. */
export const mediaProvider: MediaProvider = createMediaProvider({
  tmdbAccessToken: process.env.EXPO_PUBLIC_TMDB_ACCESS_TOKEN,
});
