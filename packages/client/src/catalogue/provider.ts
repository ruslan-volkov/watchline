import type { Language } from '../language/inLanguage';
import type { MediaProvider } from './mediaProvider';
import { createMockMediaProvider } from './mock';
import { createTmdbMediaProvider } from './tmdb';

export function createMediaProvider({
  tmdbAccessToken,
  language,
}: {
  tmdbAccessToken: string | undefined;
  language: Language;
}): MediaProvider {
  return tmdbAccessToken
    ? createTmdbMediaProvider(tmdbAccessToken, language)
    : createMockMediaProvider({ language });
}
