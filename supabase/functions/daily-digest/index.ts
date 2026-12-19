import { createClient } from 'npm:@supabase/supabase-js@2';

import { requiredEnv } from '../_shared/env.ts';
import { errorReporter } from '../_shared/errorReport.ts';
import { notifier } from '../_shared/push.ts';
import { createDigest, digestTally } from './digest.ts';
import { supabaseDigestStore } from './store.ts';

const CRON_SECRET = Deno.env.get('CRON_SECRET');
if (!CRON_SECRET) {
  throw new Error(
    "CRON_SECRET is unset. Set it to the project's Vault digest_cron_secret (docs/deployment.md).",
  );
}

function json(obj: unknown, status = 200): Response {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const report = errorReporter('daily-digest');

const SUPABASE_URL = requiredEnv('SUPABASE_URL');
const SUPABASE_SERVICE_ROLE_KEY = requiredEnv('SUPABASE_SERVICE_ROLE_KEY');

Deno.serve(async (req: Request) => {
  if (req.headers.get('x-cron-secret') !== CRON_SECRET) {
    return json({ error: 'unauthorized' }, 401);
  }

  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  const digest = createDigest({ store: supabaseDigestStore(admin), notify: notifier(admin) });

  const tally = digestTally();
  try {
    return json(await digest(tally));
  } catch (error) {
    console.error('daily-digest: failed', error);
    report(error, { status: 500, properties: { ...tally } });
    return json({ error: (error as Error).message }, 500);
  }
});
