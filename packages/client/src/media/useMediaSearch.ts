import { useQuery } from '@tanstack/react-query';

import { useCatalogue } from '../clientContext';
import type { MediaSummary } from '@watchline/domain';
import { searchKeys } from './searchKeys';

export function useMediaSearch(query: string) {
  const catalogue = useCatalogue();
  const trimmed = query.trim();
  return useQuery<MediaSummary[]>({
    queryKey: searchKeys.media(trimmed),
    queryFn: () => catalogue.search(trimmed),
    staleTime: 60_000,
  });
}

export function useTrending() {
  const catalogue = useCatalogue();
  return useQuery<MediaSummary[]>({
    queryKey: searchKeys.trending(),
    queryFn: () => catalogue.trending(),
    staleTime: 60 * 60_000,
  });
}
