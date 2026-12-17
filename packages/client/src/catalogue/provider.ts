import type { Enums } from '@watchline/domain';

import type { MediaProvider } from './mediaProvider';
import { createMockMediaProvider } from './mock';
import { createTmdbMediaProvider } from './tmdb';

export function createMediaProvider({
  tmdbAccessToken,
  language,
}: {
  tmdbAccessToken: string | undefined;
  language: Enums<'app_language'>;
}): MediaProvider {
  return tmdbAccessToken
    ? createTmdbMediaProvider(tmdbAccessToken, language)
    : createMockMediaProvider({ language });
}
