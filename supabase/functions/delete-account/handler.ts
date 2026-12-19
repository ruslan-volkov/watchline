import type { ReportError } from '../_shared/errorReport.ts';

export interface Accounts {
  callerOf(authorization: string): Promise<string | null>;
  removeAvatars(userId: string): Promise<void>;
  deleteUser(userId: string): Promise<void>;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export async function handleDeleteAccount(
  req: Request,
  accounts: Accounts,
  report: ReportError = () => {},
): Promise<Response> {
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
    report(error, { status: 500, request: req, userId });
    return json({ error: 'internal error' }, 500);
  }
  return json({ deleted: true });
}
