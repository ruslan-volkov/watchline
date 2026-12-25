import {
  type Catalogue,
  CatalogueError,
  type CatalogueErrorKind,
  type CatalogueRef,
  type IsoDate,
  type MediaSnapshot,
  type MediaType,
  type Run,
} from './catalogue.ts';
import type { ReportProperties } from '../_shared/errorReport.ts';
import { createLog, type LogFacts } from '../_shared/log.ts';
import { mapInPool } from '../_shared/pool.ts';
import { isFresh } from './freshness.ts';

const log = createLog('sync-media');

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
  release_date: IsoDate | null;
  run: Run | null;
  created_at: string;
  synced_at: string | null;
  sync_error: string | null;
  sync_failed_at: string | null;
}

export interface MediaStore {
  find(target: { ref: CatalogueRef } | { mediaId: string }): Promise<MediaRow | null>;
  apply(snapshot: MediaSnapshot): Promise<MediaRow>;
  recordFailure(ref: CatalogueRef, error: string): Promise<MediaRow | null>;
  due(cadence: Cadence): Promise<string[]>;
}

export type Cadence = 'nightly' | 'weekly';

export type Freshness = { maxAgeHours: number } | { anyCopy: true };

export type SyncRequest = ({ ref: CatalogueRef } | { mediaId: string }) & Freshness;

export interface SyncResult {
  mediaId: string;
  syncedAt: string | null;
  refreshed: boolean;
  error: CatalogueErrorKind | null;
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

const usable = (copy: MediaRow, freshness: Freshness, now: Date) =>
  'anyCopy' in freshness || isFresh(copy.synced_at, freshness.maxAgeHours, now);

const answer = (
  media: MediaRow,
  refreshed: boolean,
  error: CatalogueErrorKind | null,
): SyncResult => ({ mediaId: media.id, syncedAt: media.synced_at, refreshed, error, media });

export interface ScheduledRunResult {
  cadence: Cadence;
  due: number;
  refreshed: number;
  failed: { mediaId: string; error: CatalogueErrorKind | 'internal' }[];
}

/** A copy this young already says what the Catalogue says: a detail screen just refreshed
 * it, or an earlier run did. Skipping it saves Catalogue calls. */
const SCHEDULED_MAX_AGE_HOURS = 6;

/** Media synced at once: enough to finish within the function's time limit, few enough to
 * stay under TMDB's rate limit with each Media's own Seasons in flight too. */
const SCHEDULED_CONCURRENCY = 4;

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
        log.error('scheduled sync failed', { error: e, facts: { mediaId } });
        result.failed.push({ mediaId, error: e instanceof SyncFailed ? e.kind : 'internal' });
      }
    };

    await mapInPool(ids, SCHEDULED_CONCURRENCY, syncOne);
    result.failed.sort((a, b) => ids.indexOf(a.mediaId) - ids.indexOf(b.mediaId));
    return result;
  };
}

export const syncReportIds = (request: SyncRequest): ReportProperties =>
  'mediaId' in request
    ? { media_id: request.mediaId }
    : { tmdb_id: request.ref.tmdbId, media_type: request.ref.mediaType };

export const syncLogFacts = (request: SyncRequest): LogFacts =>
  'mediaId' in request ? { mediaId: request.mediaId } : request.ref;

export function readCadence(body: unknown): Cadence | null {
  if (typeof body !== 'object' || body === null) return null;
  const { cadence } = body as Record<string, unknown>;
  return cadence === 'nightly' || cadence === 'weekly' ? cadence : null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

function readFreshness(maxAgeHours: unknown, anyCopy: unknown): Freshness | null {
  if (anyCopy !== undefined) {
    if (anyCopy !== true || maxAgeHours !== undefined) return null;
    return { anyCopy };
  }
  if (typeof maxAgeHours !== 'number' || !(maxAgeHours >= 0)) return null;
  return { maxAgeHours };
}
