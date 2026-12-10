import type { MediaProvider } from './mediaProvider';
import { createMockMediaProvider } from './mock';
import { createTmdbMediaProvider } from './tmdb';

/**
 * The Catalogue the app reads from: real TMDB when it is given an access token, otherwise
 * the offline fixtures. Both implement the same interface, so nothing else changes.
 */
export function createMediaProvider({
  tmdbAccessToken,
}: {
  tmdbAccessToken: string | undefined;
}): MediaProvider {
  return tmdbAccessToken ? createTmdbMediaProvider(tmdbAccessToken) : createMockMediaProvider();
}
