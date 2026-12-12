import type { EntryWithMedia, MediaType, WatchStatus } from '@watchline/domain';

interface CatalogueRef {
  mediaType: MediaType;
  tmdbId: number;
}

export function releaseYear(releaseDate: string | null): string | null {
  return releaseDate ? releaseDate.slice(0, 4) : null;
}

export function mediaHref({ mediaType, tmdbId }: CatalogueRef) {
  return {
    to: '/media/$type/$tmdbId',
    params: { type: mediaType, tmdbId: String(tmdbId) },
  } as const;
}

export interface TrackedMedia {
  mediaId: string;
  status: WatchStatus;
}

export function trackedByMedia(entries: readonly EntryWithMedia[] | undefined) {
  const byKey = new Map<string, TrackedMedia>();
  const keyOf = (ref: CatalogueRef) => `${ref.mediaType}-${ref.tmdbId}`;
  for (const entry of entries ?? []) {
    byKey.set(keyOf({ mediaType: entry.media.media_type, tmdbId: entry.media.tmdb_id }), {
      mediaId: entry.media_id,
      status: entry.status,
    });
  }
  return { get: (ref: CatalogueRef) => byKey.get(keyOf(ref)) };
}
