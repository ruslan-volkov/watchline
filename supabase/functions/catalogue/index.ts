import { createClient } from 'npm:@supabase/supabase-js@2';

import { requiredEnv } from '../_shared/env.ts';
import { errorReporter } from '../_shared/errorReport.ts';
import { fixtureCatalogue } from '../sync-media/fixtureCatalogue.ts';
import { tmdbCatalogue } from '../sync-media/tmdbCatalogue.ts';
import { type CatalogueSource, handleCatalogueRequest, type RequestCounter } from './handler.ts';

const COUNT_TIMEOUT_MS = 1000;

const tmdbToken = Deno.env.get('TMDB_ACCESS_TOKEN');
const catalogue: CatalogueSource = tmdbToken
  ? tmdbCatalogue({ token: tmdbToken })
  : fixtureCatalogue();
if (!tmdbToken) console.log('catalogue: no TMDB_ACCESS_TOKEN, using the fixtures Catalogue');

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
    const res = await handleCatalogueRequest(req, {
      catalogue,
      today: utcToday,
      requests,
      now: () => new Date(),
      log: (message, error) => console.warn(message, req.url, error ?? ''),
    });
    if (res.status === 502) console.error('catalogue: TMDB could not answer', req.url);
    return res;
  } catch (e) {
    console.error('catalogue: failed', req.url, e);
    report(e, { status: 500, request: req });
    return new Response(JSON.stringify({ error: 'internal' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
    });
  }
});
