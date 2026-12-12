import { useQuery } from '@tanstack/react-query';
import type { MediaType } from '@watchline/domain';

import { useCatalogue } from '../clientContext';
import { mediaDetailsQuery } from './mediaDetails';

export function useMediaDetails(ref: { mediaType: MediaType; tmdbId: number }) {
  return useQuery(mediaDetailsQuery(useCatalogue(), ref));
}
