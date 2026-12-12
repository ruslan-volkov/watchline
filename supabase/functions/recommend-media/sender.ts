export type Caller = { id: string; is_anonymous?: boolean };

export function json(obj: unknown, status = 200): Response {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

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
