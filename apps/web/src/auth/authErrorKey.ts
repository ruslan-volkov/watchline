import { isAuthApiError, isAuthRetryableFetchError } from '@supabase/supabase-js';

export interface AuthErrorKeys<Key extends string> {
  byCode: Partial<Record<string, Key>>;
  unreachable: Key;
  unknown: Key;
}

export function authErrorKey<Key extends string>(
  error: unknown,
  { byCode, unreachable, unknown }: AuthErrorKeys<Key>,
): Key {
  if (isAuthRetryableFetchError(error)) return unreachable;
  if (isAuthApiError(error) && error.code) return byCode[error.code] ?? unknown;
  return unknown;
}
