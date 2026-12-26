import { createClient } from '@supabase/supabase-js';

import { supabaseCallers } from '../_shared/caller.ts';
import { requiredEnv } from '../_shared/env.ts';
import { errorReporter } from '../_shared/errorReport.ts';
import { notifier } from '../_shared/push.ts';
import { handleRecommendMedia } from './handler.ts';

const report = errorReporter('recommend-media');

const SUPABASE_URL = requiredEnv('SUPABASE_URL');
const SUPABASE_SERVICE_ROLE_KEY = requiredEnv('SUPABASE_SERVICE_ROLE_KEY');
const callerOf = supabaseCallers(SUPABASE_URL, requiredEnv('SUPABASE_ANON_KEY'));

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
