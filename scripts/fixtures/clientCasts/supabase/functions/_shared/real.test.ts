import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const admin: SupabaseClient = createClient('http://localhost', 'service-key');
const props = { admin, client: admin };
