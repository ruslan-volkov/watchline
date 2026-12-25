import { createClient } from '@supabase/supabase-js';

import { posthogPersonsFromEnv, supabaseErasureQueue } from '../_shared/analyticsErasure.ts';
import { requiredEnv } from '../_shared/env.ts';
import { errorReporter } from '../_shared/errorReport.ts';
import { handleEraseAnalytics } from './handler.ts';

const CRON_SECRET = requiredEnv('CRON_SECRET');
const SUPABASE_URL = requiredEnv('SUPABASE_URL');
const SUPABASE_SERVICE_ROLE_KEY = requiredEnv('SUPABASE_SERVICE_ROLE_KEY');

const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
const queue = supabaseErasureQueue(admin);
const erase = posthogPersonsFromEnv();
const report = errorReporter('erase-analytics');

Deno.serve((req: Request) =>
  handleEraseAnalytics(req, { cronSecret: CRON_SECRET, queue, erase, report }),
);
