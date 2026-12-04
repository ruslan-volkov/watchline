import { createClient } from 'npm:@supabase/supabase-js@2';

import { requiredEnv } from '../_shared/env.ts';
import { notifier } from '../_shared/push.ts';
import { friendRequestMessage } from './message.ts';

function json(obj: unknown, status = 200): Response {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

// Env vars the runtime always injects; refuse to boot without them.
const SUPABASE_URL = requiredEnv('SUPABASE_URL', (name) => Deno.env.get(name));
const SUPABASE_ANON_KEY = requiredEnv('SUPABASE_ANON_KEY', (name) => Deno.env.get(name));
const SUPABASE_SERVICE_ROLE_KEY = requiredEnv('SUPABASE_SERVICE_ROLE_KEY', (name) =>
  Deno.env.get(name),
);

/**
 * Notifies the addressee of a friend request. Called by the app right after the
 * request row is inserted — verify_jwt is on, and the caller's identity comes
 * from their own token, never from the body.
 */
Deno.serve(async (req: Request) => {
  const auth = req.headers.get('Authorization') ?? '';
  if (!auth.startsWith('Bearer ')) return json({ error: 'unauthorized' }, 401);

  const caller = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: auth } },
  });
  const {
    data: { user },
    error: authError,
  } = await caller.auth.getUser();
  if (authError || !user) return json({ error: 'unauthorized' }, 401);

  let addresseeId: string | null = null;
  try {
    const body = await req.json();
    addresseeId = typeof body?.addresseeId === 'string' ? body.addresseeId : null;
  } catch (_e) {
    addresseeId = null;
  }
  if (!addresseeId) return json({ error: 'addresseeId required' }, 400);

  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  // The push is only legitimate if that pending request really exists and was
  // sent by the caller. Without this check the endpoint would be a way to ping
  // any user at will.
  const { data: friendship, error: friendshipError } = await admin
    .from('friendships')
    .select('id')
    .eq('user_id', user.id)
    .eq('friend_id', addresseeId)
    .eq('status', 'pending')
    .maybeSingle();
  if (friendshipError) {
    console.error('notify-friend-request: could not read the friendship', friendshipError);
    return json({ error: 'internal error' }, 500);
  }
  if (!friendship) return json({ error: 'no pending request' }, 403);

  // A missing username shouldn't cost the addressee their Notification, so a failed read
  // is logged and the message goes out anyway.
  const { data: sender, error: senderError } = await admin
    .from('profiles')
    .select('username')
    .eq('id', user.id)
    .maybeSingle();
  if (senderError) console.error('notify-friend-request: could not read the sender', senderError);

  try {
    const message = friendRequestMessage(sender?.username);
    return json(await notifier(admin)([addresseeId], 'friend_request', message));
  } catch (error) {
    console.error('notify-friend-request: could not read recipients', error);
    return json({ error: 'could not read recipients' }, 500);
  }
});
