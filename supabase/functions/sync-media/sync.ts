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
  /** The ids of the Media the schedule refreshes at this cadence (due_media, 0026). */
  due(cadence: Cadence): Promise<string[]>;
}

/** How often the schedule refreshes a Media: nightly while it can still change, weekly
 * once its Run is over (due_media, 0026). */
export type Cadence = 'nightly' | 'weekly';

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

export interface ScheduledRunResult {
  cadence: Cadence;
  /** How many Media were due. */
  due: number;
  /** How many were fetched and rewritten. */
  refreshed: number;
  /** The Media that weren't, and why; each keeps its older copy. */
  failed: { mediaId: string; error: CatalogueErrorKind | 'internal' }[];
}

/** A copy this young already says what the Catalogue says: a detail screen just refreshed
 * it, or an earlier run did. Skipping it saves Catalogue calls. */
const SCHEDULED_MAX_AGE_HOURS = 6;

/** Media synced at once: enough to finish within the function's time limit, few enough to
 * stay well under TMDB's rate limit (a Series is one call per Season). */
const SCHEDULED_CONCURRENCY = 4;

/**
 * The scheduled entry point: refreshes every Media due at this cadence through the same
 * per-Media sync as a user's request. Each Media is synced on its own, so one that fails
 * (Catalogue or database) is reported and the rest still run.
 */
export function createScheduledSync(deps: {
  store: MediaStore;
  catalogue: Catalogue;
  now: () => Date;
}) {
  const sync = createSync(deps);

  return async function syncDue(cadence: Cadence): Promise<ScheduledRunResult> {
    const ids = await deps.store.due(cadence);
    const result: ScheduledRunResult = { cadence, due: ids.length, refreshed: 0, failed: [] };

    const syncOne = async (mediaId: string) => {
      try {
        const synced = await sync({ mediaId, maxAgeHours: SCHEDULED_MAX_AGE_HOURS });
        if (synced.error) result.failed.push({ mediaId, error: synced.error });
        else if (synced.refreshed) result.refreshed += 1;
      } catch (e) {
        console.error('sync-media: scheduled sync failed for', mediaId, e);
        result.failed.push({ mediaId, error: e instanceof SyncFailed ? e.kind : 'internal' });
      }
    };

    const queue = [...ids];
    const worker = async () => {
      for (let id = queue.shift(); id !== undefined; id = queue.shift()) await syncOne(id);
    };
    await Promise.all(Array.from({ length: SCHEDULED_CONCURRENCY }, worker));
    result.failed.sort((a, b) => ids.indexOf(a.mediaId) - ids.indexOf(b.mediaId));
    return result;
  };
}

/** The cadence of a scheduled request's body, or null when it isn't one. */
export function readCadence(body: unknown): Cadence | null {
  if (typeof body !== 'object' || body === null) return null;
  const { cadence } = body as Record<string, unknown>;
  return cadence === 'nightly' || cadence === 'weekly' ? cadence : null;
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
