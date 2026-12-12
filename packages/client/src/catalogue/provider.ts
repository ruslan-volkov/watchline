import type { MediaProvider } from './mediaProvider';
import { createMockMediaProvider } from './mock';
import { createTmdbMediaProvider } from './tmdb';

export function createMediaProvider({
  tmdbAccessToken,
}: {
  tmdbAccessToken: string | undefined;
}): MediaProvider {
  return tmdbAccessToken ? createTmdbMediaProvider(tmdbAccessToken) : createMockMediaProvider();
}
