import { createClient } from '@supabase/supabase-js';

import { requireCaller, supabaseCallers } from '../_shared/caller.ts';
import { withCors } from '../_shared/cors.ts';
import { requiredEnv } from '../_shared/env.ts';
import { errorReporter } from '../_shared/errorReport.ts';
import { json } from '../_shared/http.ts';
import { createLog } from '../_shared/log.ts';
import type { Catalogue } from './catalogue.ts';
import { fixtureCatalogue } from './fixtureCatalogue.ts';
import { supabaseMediaStore } from './store.ts';
import {
  createScheduledSync,
  createSync,
  readCadence,
  readSyncRequest,
  SyncFailed,
  syncLogFacts,
  syncReportIds,
} from './sync.ts';
import { tmdbCatalogue } from './tmdbCatalogue.ts';

const log = createLog('sync-media');
const report = errorReporter('sync-media');

const SUPABASE_URL = requiredEnv('SUPABASE_URL');
const SUPABASE_SERVICE_ROLE_KEY = requiredEnv('SUPABASE_SERVICE_ROLE_KEY');
const callerOf = supabaseCallers(SUPABASE_URL, requiredEnv('SUPABASE_ANON_KEY'));

const tmdbToken = Deno.env.get('TMDB_ACCESS_TOKEN');
const catalogue: Catalogue = tmdbToken ? tmdbCatalogue({ token: tmdbToken }) : fixtureCatalogue();
if (!tmdbToken) log.info('no TMDB_ACCESS_TOKEN, using the fixtures Catalogue');

// The secret pg_cron sends in x-cron-secret for a scheduled run (0027). Unlike daily-digest,
// the function still boots without it, because users call it too: only scheduled runs are
// refused then.
const CRON_SECRET = Deno.env.get('CRON_SECRET');
if (!CRON_SECRET) log.info('no CRON_SECRET, scheduled runs are refused');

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
      log.info('scheduled run', {
        facts: {
          cadence,
          due: result.due,
          refreshed: result.refreshed,
          failed: result.failed.length,
        },
      });
      return json(result);
    } catch (e) {
      log.error('scheduled run failed', { error: e, facts: { cadence } });
      report(e, { status: 500, properties: { cadence } });
      return json({ error: 'internal' }, 500);
    }
  }

  const checked = await requireCaller(req, callerOf);
  if ('refusal' in checked) return checked.refusal;
  const user = checked.caller;

  const request = readSyncRequest(body);
  if (!request) return json({ error: 'bad_request' }, 400);

  const facts = syncLogFacts(request);
  const sync = createSync(deps);

  try {
    const result = await sync(request);
    if (result.error) log.error(`kept the older copy, ${result.error}`, { facts });
    return json(result);
  } catch (e) {
    if (e instanceof SyncFailed) {
      log.error('no copy and the Catalogue failed', { error: e, facts });
      return json({ error: e.kind }, e.kind === 'not_found' ? 404 : 502);
    }
    log.error('failed', { error: e, facts });
    report(e, { status: 500, request: req, userId: user.id, properties: syncReportIds(request) });
    return json({ error: 'internal' }, 500);
  }
}

Deno.serve(withCors(handle, 'POST'));
