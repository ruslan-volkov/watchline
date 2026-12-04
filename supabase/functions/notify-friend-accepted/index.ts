import { createClient } from 'npm:@supabase/supabase-js@2';

import { requiredEnv } from '../_shared/env.ts';
import { notifier } from '../_shared/push.ts';
import { friendAcceptedMessage } from './message.ts';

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
 * Notifies the requester that their friend request was accepted — the mirror of
 * notify-friend-request. Called by the app right after the row flips to
 * "accepted"; verify_jwt is on, and the accepter's identity comes from their own
 * token, never from the body.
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

  let friendshipId: string | null = null;
  try {
    const body = await req.json();
    friendshipId = typeof body?.friendshipId === 'string' ? body.friendshipId : null;
  } catch (_e) {
    friendshipId = null;
  }
  if (!friendshipId) return json({ error: 'friendshipId required' }, 400);

  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  // Only the addressee can announce an acceptance, and only once the row really
  // says "accepted". The requester is read from that row, not from the body, so
  // the endpoint can't be used to ping an arbitrary user.
  const { data: friendship, error: friendshipError } = await admin
    .from('friendships')
    .select('user_id')
    .eq('id', friendshipId)
    .eq('friend_id', user.id)
    .eq('status', 'accepted')
    .maybeSingle();
  if (friendshipError) {
    console.error('notify-friend-accepted: could not read the friendship', friendshipError);
    return json({ error: 'internal error' }, 500);
  }
  if (!friendship) return json({ error: 'no accepted request' }, 403);

  const requesterId = friendship.user_id as string;

  // A missing username shouldn't cost the requester their Notification, so a failed read
  // is logged and the message goes out anyway.
  const { data: accepter, error: accepterError } = await admin
    .from('profiles')
    .select('username')
    .eq('id', user.id)
    .maybeSingle();
  if (accepterError) {
    console.error('notify-friend-accepted: could not read the accepter', accepterError);
  }

  try {
    const message = friendAcceptedMessage(accepter?.username);
    return json(await notifier(admin)([requesterId], 'friend_request', message));
  } catch (error) {
    console.error('notify-friend-accepted: could not read recipients', error);
    return json({ error: 'could not read recipients' }, 500);
  }
});
