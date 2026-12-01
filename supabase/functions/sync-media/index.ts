import { createClient } from 'npm:@supabase/supabase-js@2';

import type { Catalogue } from './catalogue.ts';
import { fixtureCatalogue } from './fixtureCatalogue.ts';
import { supabaseMediaStore } from './store.ts';
import { createSync, readSyncRequest, SyncFailed } from './sync.ts';
import { tmdbCatalogue } from './tmdbCatalogue.ts';

function json(obj: unknown, status = 200): Response {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** An env var the runtime always injects; refuse to boot without it. */
function required(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`sync-media: ${name} is not set`);
  return value;
}
const SUPABASE_URL = required('SUPABASE_URL');
const ANON_KEY = required('SUPABASE_ANON_KEY');
const SERVICE_ROLE_KEY = required('SUPABASE_SERVICE_ROLE_KEY');

// Without a token the sync answers from fixtures: local development, Maestro and an empty
// local backend all work offline, against the same Media the app's offline search shows.
const tmdbToken = Deno.env.get('TMDB_ACCESS_TOKEN');
const catalogue: Catalogue = tmdbToken ? tmdbCatalogue({ token: tmdbToken }) : fixtureCatalogue();
if (!tmdbToken) console.log('sync-media: no TMDB_ACCESS_TOKEN, using the fixtures Catalogue');

/**
 * Copies a Media from the Catalogue into `media`, the only way that table is written.
 * verify_jwt is on, and the caller must be a signed-in user; the write itself goes through
 * the service-role functions of 0023.
 *
 * Body: `{ ref: { mediaType, tmdbId } | mediaId, maxAgeHours }`. A copy younger than
 * maxAgeHours is returned without asking the Catalogue; a missing copy is infinitely old.
 * Answers 200 `{ mediaId, syncedAt, refreshed, error }`, where `error` says why a refresh
 * failed while an older copy is still returned. With no copy to fall back on, 404
 * (`not_found`) or 502 (`unavailable`), and the caller must not create an entry.
 */
Deno.serve(async (req: Request) => {
  const auth = req.headers.get('Authorization') ?? '';
  if (!auth.startsWith('Bearer ')) return json({ error: 'unauthorized' }, 401);

  const caller = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: auth } },
  });
  const {
    data: { user },
    error: authError,
  } = await caller.auth.getUser();
  if (authError || !user) return json({ error: 'unauthorized' }, 401);

  const request = readSyncRequest(await req.json().catch(() => null));
  if (!request) return json({ error: 'bad_request' }, 400);

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
  const sync = createSync({ store: supabaseMediaStore(admin), catalogue, now: () => new Date() });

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
});
