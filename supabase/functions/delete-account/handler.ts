// What the delete-account Edge Function does with a request, given the accounts it acts on.
// Kept free of Deno APIs so Jest can test it; index.ts only wires Supabase in.

/** The accounts the function acts on, as the service role sees them. */
export interface Accounts {
  /** The User the `Authorization` header's token belongs to, or null when it is no one's. */
  callerOf(authorization: string): Promise<string | null>;
  /** Removes every file under the User's folder in the `avatars` bucket. */
  removeAvatars(userId: string): Promise<void>;
  /** Deletes the User's `auth.users` row; their profile and everything under it cascade. */
  deleteUser(userId: string): Promise<void>;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/**
 * Delete Account: erases the caller, read from their own token and never from the body.
 * Storage does not cascade, so the avatar goes first: if it cannot, the account stays and
 * the User can try again, rather than leaving a photo nothing points to.
 */
export async function handleDeleteAccount(req: Request, accounts: Accounts): Promise<Response> {
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405);

  const authorization = req.headers.get('Authorization') ?? '';
  if (!authorization.startsWith('Bearer ')) return json({ error: 'unauthorized' }, 401);
  const userId = await accounts.callerOf(authorization);
  if (!userId) return json({ error: 'unauthorized' }, 401);

  try {
    await accounts.removeAvatars(userId);
    await accounts.deleteUser(userId);
  } catch (error) {
    console.error('delete-account: could not delete the account', error);
    return json({ error: 'internal error' }, 500);
  }
  return json({ deleted: true });
}
