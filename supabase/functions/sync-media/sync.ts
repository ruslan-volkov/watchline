// Keeps the copy of one Media fresh. Kept free of Deno APIs so Jest can test it; index.ts
// wires it to the database (store.ts) and to a Catalogue adapter.
import {
  type Catalogue,
  CatalogueError,
  type CatalogueErrorKind,
  type CatalogueRef,
  type MediaSnapshot,
} from './catalogue.ts';

/** A Media's copy as far as freshness goes. */
export interface StoredMedia {
  id: string;
  ref: CatalogueRef;
  /** null for a row written before the copy existed: infinitely old. */
  syncedAt: string | null;
  syncError: string | null;
}

/** Where the copy lives: the database, through the service-role functions of 0023. */
export interface MediaStore {
  find(target: { ref: CatalogueRef } | { mediaId: string }): Promise<StoredMedia | null>;
  /** Replaces the whole copy and stamps synced_at; creates it when absent. */
  apply(snapshot: MediaSnapshot): Promise<StoredMedia>;
  /** Keeps the copy and stores the error; null when there is no copy. */
  recordFailure(ref: CatalogueRef, error: string): Promise<StoredMedia | null>;
}

export type SyncRequest =
  | { ref: CatalogueRef; maxAgeHours: number }
  | { mediaId: string; maxAgeHours: number };

export interface SyncResult {
  mediaId: string;
  syncedAt: string | null;
  /** Whether the Catalogue was asked and the copy rewritten. */
  refreshed: boolean;
  /** Why a refresh failed; the older copy above is still good to show. */
  error: CatalogueErrorKind | null;
}

/** There is no copy to fall back on: the caller can't track this Media. */
export class SyncFailed extends Error {
  constructor(
    readonly kind: CatalogueErrorKind,
    message: string,
  ) {
    super(message);
    this.name = 'SyncFailed';
  }
}

export function createSync(deps: { store: MediaStore; catalogue: Catalogue; now: () => Date }) {
  const { store, catalogue, now } = deps;

  const isFresh = (copy: StoredMedia, maxAgeHours: number) =>
    copy.syncedAt !== null &&
    now().getTime() - new Date(copy.syncedAt).getTime() < maxAgeHours * 3600_000;

  return async function sync(request: SyncRequest): Promise<SyncResult> {
    const copy = await store.find(request);
    if ('mediaId' in request && !copy) {
      throw new SyncFailed('not_found', `no Media ${request.mediaId}`);
    }
    if (copy && isFresh(copy, request.maxAgeHours)) {
      return { mediaId: copy.id, syncedAt: copy.syncedAt, refreshed: false, error: null };
    }

    const ref = copy?.ref ?? (request as { ref: CatalogueRef }).ref;
    let snapshot: MediaSnapshot;
    try {
      snapshot = await catalogue.fetch(ref);
    } catch (e) {
      const failure =
        e instanceof CatalogueError ? e : new CatalogueError('unavailable', String(e));
      if (!copy) throw new SyncFailed(failure.kind, failure.message);
      await store.recordFailure(ref, failure.message);
      return { mediaId: copy.id, syncedAt: copy.syncedAt, refreshed: false, error: failure.kind };
    }

    const synced = await store.apply(snapshot);
    return { mediaId: synced.id, syncedAt: synced.syncedAt, refreshed: true, error: null };
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The request body as a SyncRequest, or null when it isn't one. */
export function readSyncRequest(body: unknown): SyncRequest | null {
  if (typeof body !== 'object' || body === null) return null;
  const { ref, mediaId, maxAgeHours } = body as Record<string, unknown>;
  if (typeof maxAgeHours !== 'number' || !(maxAgeHours >= 0)) return null;

  if (typeof mediaId === 'string' && UUID.test(mediaId)) return { mediaId, maxAgeHours };
  if (typeof ref !== 'object' || ref === null) return null;
  const { mediaType, tmdbId } = ref as Record<string, unknown>;
  if (mediaType !== 'movie' && mediaType !== 'tv') return null;
  if (typeof tmdbId !== 'number' || !Number.isInteger(tmdbId) || tmdbId <= 0) return null;
  return { ref: { mediaType, tmdbId }, maxAgeHours };
}
