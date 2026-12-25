import { createClient } from '@supabase/supabase-js';

import { json } from './http.ts';

export type Caller = { id: string; is_anonymous?: boolean };

export type CallerOf = (authorization: string) => Promise<Caller | null>;

export function supabaseCallers(url: string, anonKey: string): CallerOf {
  return async (authorization) => {
    const client = createClient(url, anonKey, {
      global: { headers: { Authorization: authorization } },
    });
    const { data, error } = await client.auth.getUser();
    return error ? null : data.user;
  };
}

export async function requireCaller(
  req: Request,
  callerOf: CallerOf,
): Promise<{ caller: Caller } | { refusal: Response }> {
  const authorization = req.headers.get('Authorization') ?? '';
  const caller = authorization.startsWith('Bearer ') ? await callerOf(authorization) : null;
  return caller ? { caller } : { refusal: json({ error: 'unauthorized' }, 401) };
}
