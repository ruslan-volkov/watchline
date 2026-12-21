import { isAuthApiError, isAuthRetryableFetchError } from '@supabase/supabase-js';
import { authFailureReport, type ReportAuthFailure } from '@watchline/client';

export interface AuthErrorKeys<Key extends string> {
  byCode: Partial<Record<string, Key>>;
  unreachable: Key;
  unknown: Key;
}

function keyFor<Key extends string>(
  error: unknown,
  { byCode, unreachable, unknown }: AuthErrorKeys<Key>,
): Key {
  if (isAuthRetryableFetchError(error)) return unreachable;
  if (isAuthApiError(error) && error.code) return byCode[error.code] ?? unknown;
  return unknown;
}

export function authErrorKey<Key extends string>(
  error: unknown,
  keys: AuthErrorKeys<Key>,
  report: ReportAuthFailure,
): Key {
  const key = keyFor(error, keys);
  const failure = authFailureReport(error, key !== keys.unknown);
  if (failure) report(failure);
  return key;
}
