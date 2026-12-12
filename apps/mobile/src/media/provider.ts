import { createMediaProvider, type MediaProvider } from '@watchline/client';

export const mediaProvider: MediaProvider = createMediaProvider({
  tmdbAccessToken: process.env.EXPO_PUBLIC_TMDB_ACCESS_TOKEN,
});
