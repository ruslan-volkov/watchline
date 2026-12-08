import type { MediaType } from '@watchline/domain';

/** The Media a details page's address names. */
export interface MediaRef {
  mediaType: MediaType;
  tmdbId: number;
}

/** Reads `/media/:type/:tmdbId` once, at the edge: null when it names no Media. */
export function mediaParams(params: { type: string; tmdbId: string }): MediaRef | null {
  const { type, tmdbId } = params;
  if (type !== 'movie' && type !== 'tv') return null;
  if (!/^[1-9]\d*$/.test(tmdbId)) return null;
  return { mediaType: type, tmdbId: Number(tmdbId) };
}
