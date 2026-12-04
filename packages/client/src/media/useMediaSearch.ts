import { useQuery } from '@tanstack/react-query';

import { useCatalogue } from '../clientContext';
import type { MediaSummary } from '@watchline/domain';
import { searchKeys } from './searchKeys';

/** Search the Catalogue the app provided (TMDB, or the offline fixtures). */
export function useMediaSearch(query: string) {
  const catalogue = useCatalogue();
  const trimmed = query.trim();
  return useQuery<MediaSummary[]>({
    queryKey: searchKeys.media(trimmed),
    queryFn: () => catalogue.search(trimmed),
    staleTime: 60_000,
  });
}

/** Trending titles this week — shown when the search box is empty. */
export function useTrending() {
  const catalogue = useCatalogue();
  return useQuery<MediaSummary[]>({
    queryKey: searchKeys.trending(),
    queryFn: () => catalogue.trending(),
    staleTime: 60 * 60_000,
  });
}
