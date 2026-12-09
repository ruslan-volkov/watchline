import { queryOptions } from '@tanstack/react-query';
import type { MediaType } from '@watchline/domain';

import type { MediaProvider } from '../catalogue/mediaProvider';
import { mediaKeys } from './mediaKeys';

/** One Media's details from `catalogue`; null when the Catalogue doesn't have it. */
export const mediaDetailsQuery = (
  catalogue: MediaProvider,
  { mediaType, tmdbId }: { mediaType: MediaType; tmdbId: number },
) =>
  queryOptions({
    queryKey: mediaKeys.detail(mediaType, tmdbId),
    queryFn: () => catalogue.getDetails(tmdbId, mediaType),
  });
