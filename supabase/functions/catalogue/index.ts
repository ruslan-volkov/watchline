import { createClient } from '@supabase/supabase-js';

import { requiredEnv } from '../_shared/env.ts';
import { errorReporter } from '../_shared/errorReport.ts';
import { json } from '../_shared/http.ts';
import { createLog } from '../_shared/log.ts';
import { fixtureCatalogue } from '../sync-media/fixtureCatalogue.ts';
import { tmdbCatalogue } from '../sync-media/tmdbCatalogue.ts';
import { type CatalogueSource, handleCatalogueRequest, type RequestCounter } from './handler.ts';

const COUNT_TIMEOUT_MS = 1000;

const log = createLog('catalogue');

const tmdbToken = Deno.env.get('TMDB_ACCESS_TOKEN');
const catalogue: CatalogueSource = tmdbToken
  ? tmdbCatalogue({ token: tmdbToken })
  : fixtureCatalogue();
if (!tmdbToken) log.info('no TMDB_ACCESS_TOKEN, using the fixtures Catalogue');

const admin = createClient(requiredEnv('SUPABASE_URL'), requiredEnv('SUPABASE_SERVICE_ROLE_KEY'), {
  global: {
    fetch: (input, init) =>
      fetch(input, { ...init, signal: AbortSignal.timeout(COUNT_TIMEOUT_MS) }),
  },
});

const requests: RequestCounter = {
  async count(ip, windowSeconds) {
    const { data, error } = await admin.rpc('count_catalogue_request', {
      p_ip: ip,
      p_window_seconds: windowSeconds,
    });
    if (error) throw error;
    return data;
  },
};

const report = errorReporter('catalogue');

const utcToday = () => new Date().toISOString().slice(0, 10);

Deno.serve(async (req: Request) => {
  try {
    return await handleCatalogueRequest(req, {
      catalogue,
      today: utcToday,
      requests,
      now: () => new Date(),
      log,
    });
  } catch (e) {
    report(e, { status: 500, request: req });
    return json({ error: 'internal' }, 500, { 'Access-Control-Allow-Origin': '*' });
  }
});
