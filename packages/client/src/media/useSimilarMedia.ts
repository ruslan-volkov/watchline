import { useQuery } from '@tanstack/react-query';
import type { MediaType } from '@watchline/domain';

import { useCatalogue } from '../clientContext';
import { similarMediaQuery } from './similarMedia';

export function useSimilarMedia(ref: { mediaType: MediaType; tmdbId: number }) {
  return useQuery(similarMediaQuery(useCatalogue(), ref));
}
