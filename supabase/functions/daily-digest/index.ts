import { createClient } from 'npm:@supabase/supabase-js@2';

import { requiredEnv } from '../_shared/env.ts';
import { notifier } from '../_shared/push.ts';
import { createDigest } from './digest.ts';
import { supabaseDigestStore } from './store.ts';

// Shared secret so only the scheduled cron job (not the public internet) can
// trigger the digest. verify_jwt is disabled, so this header is the only gate:
// without the secret the function must refuse to boot rather than fall back to a
// default that is readable by anyone with the repository.
const CRON_SECRET = Deno.env.get('CRON_SECRET');
if (!CRON_SECRET) {
  throw new Error('CRON_SECRET is unset. supabase secrets set --env-file supabase/functions/.env');
}

function json(obj: unknown, status = 200): Response {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

// Env vars the runtime always injects; refuse to boot without them.
const SUPABASE_URL = requiredEnv('SUPABASE_URL', (name) => Deno.env.get(name));
const SUPABASE_SERVICE_ROLE_KEY = requiredEnv('SUPABASE_SERVICE_ROLE_KEY', (name) =>
  Deno.env.get(name),
);

// Runs hourly (0018). Dates come from the copy of the Catalogue, which the nightly sync
// refreshes at 02:00 UTC (0027); see digest.ts.
Deno.serve(async (req: Request) => {
  if (req.headers.get('x-cron-secret') !== CRON_SECRET) {
    return json({ error: 'unauthorized' }, 401);
  }

  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  const digest = createDigest({ store: supabaseDigestStore(admin), notify: notifier(admin) });

  try {
    return json(await digest(new Date()));
  } catch (error) {
    console.error('daily-digest: failed', error);
    return json({ error: (error as Error).message }, 500);
  }
});
