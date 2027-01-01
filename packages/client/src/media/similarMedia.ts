import { queryOptions } from '@tanstack/react-query';
import type { MediaType } from '@watchline/domain';

import type { MediaProvider } from '../catalogue/mediaProvider';
import { mediaKeys } from './mediaKeys';

export const similarMediaQuery = (
  catalogue: MediaProvider,
  { mediaType, tmdbId }: { mediaType: MediaType; tmdbId: number },
) =>
  queryOptions({
    queryKey: mediaKeys.similar(mediaType, tmdbId),
    queryFn: () => catalogue.similar(tmdbId, mediaType),
    staleTime: 60 * 60_000,
  });
