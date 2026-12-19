import { createClient } from 'npm:@supabase/supabase-js@2';

import { withCors } from '../_shared/cors.ts';
import { requiredEnv } from '../_shared/env.ts';
import { errorReporter } from '../_shared/errorReport.ts';
import type { Catalogue } from './catalogue.ts';
import { fixtureCatalogue } from './fixtureCatalogue.ts';
import { supabaseMediaStore } from './store.ts';
import {
  createScheduledSync,
  createSync,
  readCadence,
  readSyncRequest,
  SyncFailed,
  type SyncRequest,
} from './sync.ts';
import { tmdbCatalogue } from './tmdbCatalogue.ts';

function json(obj: unknown, status = 200): Response {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const report = errorReporter('sync-media');

const idsOf = (request: SyncRequest) =>
  'mediaId' in request
    ? { media_id: request.mediaId }
    : { tmdb_id: request.ref.tmdbId, media_type: request.ref.mediaType };

const SUPABASE_URL = requiredEnv('SUPABASE_URL');
const SUPABASE_ANON_KEY = requiredEnv('SUPABASE_ANON_KEY');
const SUPABASE_SERVICE_ROLE_KEY = requiredEnv('SUPABASE_SERVICE_ROLE_KEY');

const tmdbToken = Deno.env.get('TMDB_ACCESS_TOKEN');
const catalogue: Catalogue = tmdbToken ? tmdbCatalogue({ token: tmdbToken }) : fixtureCatalogue();
if (!tmdbToken) console.log('sync-media: no TMDB_ACCESS_TOKEN, using the fixtures Catalogue');

// The secret pg_cron sends in x-cron-secret for a scheduled run (0027). Unlike daily-digest,
// the function still boots without it, because users call it too: only scheduled runs are
// refused then.
const CRON_SECRET = Deno.env.get('CRON_SECRET');
if (!CRON_SECRET) console.log('sync-media: no CRON_SECRET, scheduled runs are refused');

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
      report(e, { status: 500, properties: { cadence } });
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
    report(e, { status: 500, request: req, userId: user.id, properties: idsOf(request) });
    return json({ error: 'internal' }, 500);
  }
}

Deno.serve(withCors(handle, 'POST'));
