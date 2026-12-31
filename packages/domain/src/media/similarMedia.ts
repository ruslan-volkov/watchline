import type { MediaType } from './types';

interface CatalogueRef {
  mediaType: MediaType;
  tmdbId: number;
}

export function similarMedia<M extends CatalogueRef>(
  list: readonly M[],
  isTracked: (ref: CatalogueRef) => boolean,
): M[] {
  const untracked = list.filter((m) => !isTracked(m));
  const tracked = list.filter((m) => isTracked(m));
  return [...untracked, ...tracked];
}
