import { createClient } from 'npm:@supabase/supabase-js@2';

import { requiredEnv } from '../_shared/env.ts';
import { errorReporter } from '../_shared/errorReport.ts';
import { notifier } from '../_shared/push.ts';
import { describeEvent } from './event.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function json(obj: unknown, status = 200): Response {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const report = errorReporter('nas-download-complete');

const SUPABASE_URL = requiredEnv('SUPABASE_URL');
const SUPABASE_SERVICE_ROLE_KEY = requiredEnv('SUPABASE_SERVICE_ROLE_KEY');

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405);

  const token = new URL(req.url).searchParams.get('token') ?? '';
  if (!UUID.test(token)) return json({ error: 'unauthorized' }, 401);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'invalid body' }, 400);
  }

  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  const { data: owner, error: ownerError } = await admin
    .from('nas_webhook_tokens')
    .select('user_id')
    .eq('token', token)
    .maybeSingle();
  if (ownerError) {
    console.error('nas-download-complete: could not read the webhook token', ownerError);
    report(ownerError, { status: 500 });
    return json({ error: 'internal error' }, 500);
  }
  if (!owner) return json({ error: 'unauthorized' }, 401);

  const message = describeEvent(body);
  if (!message) return json({ sent: 0, failed: 0, forgotten: 0, reason: 'ignored' });

  try {
    return json(await notifier(admin)([owner.user_id], 'download', message));
  } catch (error) {
    console.error('nas-download-complete: could not read recipients', error);
    report(error, { status: 500 });
    return json({ error: 'could not read recipients' }, 500);
  }
});
