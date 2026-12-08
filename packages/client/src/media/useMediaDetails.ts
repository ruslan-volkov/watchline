import { useQuery } from '@tanstack/react-query';
import type { MediaType } from '@watchline/domain';

import { useCatalogue } from '../clientContext';
import { mediaDetailsQuery } from './mediaDetails';

/** One Media's details, read from the Catalogue the app provided. */
export function useMediaDetails(ref: { mediaType: MediaType; tmdbId: number }) {
  return useQuery(mediaDetailsQuery(useCatalogue(), ref));
}
