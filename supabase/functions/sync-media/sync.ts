// Keeps the copy of one Media fresh. Kept free of Deno APIs so Jest can test it; index.ts
// wires it to the database (store.ts) and to a Catalogue adapter.
import {
  type Catalogue,
  CatalogueError,
  type CatalogueErrorKind,
  type CatalogueRef,
  type MediaSnapshot,
  type MediaType,
  type Run,
} from './catalogue.ts';
import { isFresh } from './freshness.ts';

/**
 * A Media's copy: one `media` row, every column, under the names the generated database
 * types give it (packages/domain/src/db.ts, which this Deno code can't import). The app
 * puts it straight into a Watch Entry's `media`.
 */
export interface MediaRow {
  id: string;
  tmdb_id: number;
  media_type: MediaType;
  title: string;
  title_en: string | null;
  original_title: string | null;
  overview: string | null;
  overview_en: string | null;
  poster_path: string | null;
  backdrop_path: string | null;
  /** YYYY-MM-DD. */
  release_date: string | null;
  run: Run | null;
  created_at: string;
  /** null for a row written before the copy existed: infinitely old. */
  synced_at: string | null;
  sync_error: string | null;
  sync_failed_at: string | null;
}

/** Where the copy lives: the database, through the service-role functions of 0023. */
export interface MediaStore {
  find(target: { ref: CatalogueRef } | { mediaId: string }): Promise<MediaRow | null>;
  /** Replaces the whole copy and stamps synced_at; creates it when absent. */
  apply(snapshot: MediaSnapshot): Promise<MediaRow>;
  /** Keeps the copy and stores the error; null when there is no copy. */
  recordFailure(ref: CatalogueRef, error: string): Promise<MediaRow | null>;
  /** The ids of the Media the schedule refreshes at this cadence (due_media, 0026). */
  due(cadence: Cadence): Promise<string[]>;
}

/** How often the schedule refreshes a Media: nightly while it can still change, weekly
 * once its Run is over (due_media, 0026). */
export type Cadence = 'nightly' | 'weekly';

/** How old a copy the caller takes: one younger than `maxAgeHours`, or any that exists. */
export type Freshness = { maxAgeHours: number } | { anyCopy: true };

export type SyncRequest = ({ ref: CatalogueRef } | { mediaId: string }) & Freshness;

export interface SyncResult {
  mediaId: string;
  syncedAt: string | null;
  /** Whether the Catalogue was asked and the copy rewritten. */
  refreshed: boolean;
  /** Why a refresh failed; the older copy above is still good to show. */
  error: CatalogueErrorKind | null;
  /** The stored copy as it stands after this sync. */
  media: MediaRow;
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

  return async function sync(request: SyncRequest): Promise<SyncResult> {
    const copy = await store.find(request);
    if ('mediaId' in request && !copy) {
      throw new SyncFailed('not_found', `no Media ${request.mediaId}`);
    }
    if (copy && usable(copy, request, now())) return answer(copy, false, null);

    const ref: CatalogueRef = copy
      ? { mediaType: copy.media_type, tmdbId: copy.tmdb_id }
      : (request as { ref: CatalogueRef }).ref;
    let snapshot: MediaSnapshot;
    try {
      snapshot = await catalogue.fetch(ref);
    } catch (e) {
      const failure =
        e instanceof CatalogueError ? e : new CatalogueError('unavailable', String(e));
      if (!copy) throw new SyncFailed(failure.kind, failure.message);
      const kept = await store.recordFailure(ref, failure.message);
      return answer(kept ?? copy, false, failure.kind);
    }

    return answer(await store.apply(snapshot), true, null);
  };
}

/** Whether the stored copy will do as it is, without asking the Catalogue. */
const usable = (copy: MediaRow, freshness: Freshness, now: Date) =>
  'anyCopy' in freshness || isFresh(copy.synced_at, freshness.maxAgeHours, now);

const answer = (
  media: MediaRow,
  refreshed: boolean,
  error: CatalogueErrorKind | null,
): SyncResult => ({ mediaId: media.id, syncedAt: media.synced_at, refreshed, error, media });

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
  const { ref, mediaId, maxAgeHours, anyCopy } = body as Record<string, unknown>;
  const freshness = readFreshness(maxAgeHours, anyCopy);
  if (!freshness) return null;

  if (typeof mediaId === 'string' && UUID.test(mediaId)) return { mediaId, ...freshness };
  if (typeof ref !== 'object' || ref === null) return null;
  const { mediaType, tmdbId } = ref as Record<string, unknown>;
  if (mediaType !== 'movie' && mediaType !== 'tv') return null;
  if (typeof tmdbId !== 'number' || !Number.isInteger(tmdbId) || tmdbId <= 0) return null;
  return { ref: { mediaType, tmdbId }, ...freshness };
}

/** Exactly one of `maxAgeHours` (a number, 0 or more) and `anyCopy: true`. */
function readFreshness(maxAgeHours: unknown, anyCopy: unknown): Freshness | null {
  if (anyCopy !== undefined) {
    if (anyCopy !== true || maxAgeHours !== undefined) return null;
    return { anyCopy };
  }
  if (typeof maxAgeHours !== 'number' || !(maxAgeHours >= 0)) return null;
  return { maxAgeHours };
}
