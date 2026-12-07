// Who is calling recommend-media, and whether they may send at all. Kept free of Deno APIs
// so Jest can test it.

/** The part of the caller's auth user this function reads. */
export type Caller = { id: string; is_anonymous?: boolean };

export function json(obj: unknown, status = 200): Response {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/**
 * The sender, from their token and never from the body, or the response that refuses
 * them. A Guest (ADR 0007) may not send a Recommendation or a Nudge. The function writes
 * as `service_role`, which RLS doesn't stop, so the refusal is made here, before the
 * body is read and before anything is read or written as `service_role`. A Guest is
 * told apart by `is_anonymous` on their auth user; a user without it is a User.
 */
export async function senderOf(
  req: Request,
  getUser: (authorization: string) => Promise<Caller | null>,
): Promise<{ sender: Caller } | { refusal: Response }> {
  const authorization = req.headers.get('Authorization') ?? '';
  if (!authorization.startsWith('Bearer ')) {
    return { refusal: json({ error: 'unauthorized' }, 401) };
  }
  const sender = await getUser(authorization);
  if (!sender) return { refusal: json({ error: 'unauthorized' }, 401) };
  if (sender.is_anonymous === true) return { refusal: json({ error: 'guest' }, 403) };
  return { sender };
}
