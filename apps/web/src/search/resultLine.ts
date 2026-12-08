import type { EntryWithMedia, MediaType, WatchStatus } from '@watchline/domain';

/** A Media as the Catalogue knows it. */
interface CatalogueRef {
  mediaType: MediaType;
  tmdbId: number;
}

/** The year a result shows: that of its Release Date or Premiere, if it has one. */
export function releaseYear(releaseDate: string | null): string | null {
  return releaseDate ? releaseDate.slice(0, 4) : null;
}

/** The details page of a Media. */
export function mediaHref({ mediaType, tmdbId }: CatalogueRef) {
  return {
    to: '/media/$type/$tmdbId',
    params: { type: mediaType, tmdbId: String(tmdbId) },
  } as const;
}

/** A Media the User tracks: its id in Watchline's copy, for Remove, and its Status. */
export interface TrackedMedia {
  mediaId: string;
  status: WatchStatus;
}

/** The User's Watch Entries, looked up by the Media a result shows. */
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
