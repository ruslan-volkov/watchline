import { isAuthApiError, isAuthRetryableFetchError } from '@supabase/supabase-js';

/** The messages a form names for its failures: by the project's error code, and for a
 *  request that got no answer or an error no code names. */
export interface AuthErrorKeys<Key extends string> {
  byCode: Partial<Record<string, Key>>;
  unreachable: Key;
  unknown: Key;
}

/** Reads a failed auth request as one of a form's messages, so it shows in the person's
 *  Language rather than in Supabase's English. */
export function authErrorKey<Key extends string>(
  error: unknown,
  { byCode, unreachable, unknown }: AuthErrorKeys<Key>,
): Key {
  if (isAuthRetryableFetchError(error)) return unreachable;
  if (isAuthApiError(error) && error.code) return byCode[error.code] ?? unknown;
  return unknown;
}
