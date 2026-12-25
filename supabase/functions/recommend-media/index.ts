import { createClient } from '@supabase/supabase-js';

import { requiredEnv } from '../_shared/env.ts';
import { errorReporter } from '../_shared/errorReport.ts';
import { notifier } from '../_shared/push.ts';
import { handleRecommendMedia } from './handler.ts';
import type { Caller } from './sender.ts';

const report = errorReporter('recommend-media');

const SUPABASE_URL = requiredEnv('SUPABASE_URL');
const SUPABASE_ANON_KEY = requiredEnv('SUPABASE_ANON_KEY');
const SUPABASE_SERVICE_ROLE_KEY = requiredEnv('SUPABASE_SERVICE_ROLE_KEY');

async function callerOf(authorization: string): Promise<Caller | null> {
  const caller = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authorization } },
  });
  const { data, error } = await caller.auth.getUser();
  return error ? null : data.user;
}

Deno.serve((req: Request) => {
  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  return handleRecommendMedia(req, {
    callerOf,
    admin,
    notify: notifier(admin),
    report,
    now: () => new Date(),
  });
});
