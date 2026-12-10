import { createClient } from 'npm:@supabase/supabase-js@2';

import { withCors } from '../_shared/cors.ts';
import { requiredEnv } from '../_shared/env.ts';
import type { Catalogue } from './catalogue.ts';
import { fixtureCatalogue } from './fixtureCatalogue.ts';
import { supabaseMediaStore } from './store.ts';
import {
  createScheduledSync,
  createSync,
  readCadence,
  readSyncRequest,
  SyncFailed,
} from './sync.ts';
import { tmdbCatalogue } from './tmdbCatalogue.ts';

function json(obj: unknown, status = 200): Response {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

// Env vars the runtime always injects; refuse to boot without them.
const SUPABASE_URL = requiredEnv('SUPABASE_URL');
const SUPABASE_ANON_KEY = requiredEnv('SUPABASE_ANON_KEY');
const SUPABASE_SERVICE_ROLE_KEY = requiredEnv('SUPABASE_SERVICE_ROLE_KEY');

// Without a token the sync answers from fixtures: local development, Maestro and an empty
// local backend all work offline, against the same Media the app's offline search shows.
const tmdbToken = Deno.env.get('TMDB_ACCESS_TOKEN');
const catalogue: Catalogue = tmdbToken ? tmdbCatalogue({ token: tmdbToken }) : fixtureCatalogue();
if (!tmdbToken) console.log('sync-media: no TMDB_ACCESS_TOKEN, using the fixtures Catalogue');

// The secret pg_cron sends in x-cron-secret for a scheduled run (0027). Unlike daily-digest,
// the function still boots without it, because users call it too: only scheduled runs are
// refused then.
const CRON_SECRET = Deno.env.get('CRON_SECRET');
if (!CRON_SECRET) console.log('sync-media: no CRON_SECRET, scheduled runs are refused');

/**
 * Copies a Media from the Catalogue into `media`, the only way that table is written. The
 * write itself goes through the service-role functions of 0023.
 *
 * Two callers, so verify_jwt is off (config.toml) and the function checks each itself:
 * - pg_cron (0027) sends `{ cadence: 'nightly' | 'weekly' }` with the x-cron-secret header.
 *   Every Media due at that cadence is synced on its own; the answer is the run's summary,
 *   200 `{ cadence, due, refreshed, failed: [{ mediaId, error }] }`.
 * - Everything else needs a signed-in user's token.
 *
 * Body: `{ ref: { mediaType, tmdbId } | mediaId }` with exactly one of:
 * - `maxAgeHours`: a copy younger than that is returned without asking the Catalogue; a
 *   missing copy is infinitely old.
 * - `anyCopy: true`: any existing copy is returned however old, without asking the
 *   Catalogue; only a missing copy is fetched.
 * Anything else is 400 `bad_request`.
 *
 * Answers 200 `{ mediaId, syncedAt, refreshed, error, media }`. `media` is the stored copy
 * after this sync: the whole `media` row, with its column names. `error` says why a refresh
 * failed while an older copy is still returned. With no copy to fall back on, 404
 * (`not_found`) or 502 (`unavailable`), and the caller must not create an entry.
 */
async function handle(req: Request): Promise<Response> {
  const body = await req.json().catch(() => null);
  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  const deps = { store: supabaseMediaStore(admin), catalogue, now: () => new Date() };

  const cadence = readCadence(body);
  if (cadence) {
    if (!CRON_SECRET || req.headers.get('x-cron-secret') !== CRON_SECRET) {
      return json({ error: 'unauthorized' }, 401);
    }
    try {
      const result = await createScheduledSync(deps)(cadence);
      console.log('sync-media: scheduled run', JSON.stringify(result));
      return json(result);
    } catch (e) {
      console.error('sync-media: scheduled run failed', cadence, e);
      return json({ error: 'internal' }, 500);
    }
  }

  const auth = req.headers.get('Authorization') ?? '';
  if (!auth.startsWith('Bearer ')) return json({ error: 'unauthorized' }, 401);

  const caller = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: auth } },
  });
  const {
    data: { user },
    error: authError,
  } = await caller.auth.getUser();
  if (authError || !user) return json({ error: 'unauthorized' }, 401);

  const request = readSyncRequest(body);
  if (!request) return json({ error: 'bad_request' }, 400);

  const sync = createSync(deps);

  try {
    const result = await sync(request);
    if (result.error) console.error('sync-media: kept the older copy', request, result.error);
    return json(result);
  } catch (e) {
    if (e instanceof SyncFailed) {
      console.error('sync-media: no copy and the Catalogue failed', request, e.message);
      return json({ error: e.kind }, e.kind === 'not_found' ? 404 : 502);
    }
    console.error('sync-media: failed', request, e);
    return json({ error: 'internal' }, 500);
  }
}

// The web calls it from the browser (spec #164), so it answers CORS; pg_cron and the phone
// don't need it, and get the same answers.
Deno.serve(withCors(handle, 'POST'));
