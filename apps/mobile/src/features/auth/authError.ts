import { isAuthApiError, isAuthRetryableFetchError } from '@supabase/supabase-js';

import { i18n } from '@/lib/i18n';

const signInByCode = {
  wrongCredentials: ['invalid_credentials'],
  emailNotConfirmed: ['email_not_confirmed'],
  tooManyAttempts: ['over_request_rate_limit'],
} as const;

const signUpByCode = {
  accountExists: ['email_exists', 'user_already_exists'],
  weakPassword: ['weak_password'],
  invalidEmail: ['email_address_invalid'],
  tooManyAttempts: ['over_request_rate_limit', 'over_email_send_rate_limit'],
} as const;

function failure<Case extends string>(
  error: unknown,
  byCode: Record<Case, readonly string[]>,
): Case | 'unreachable' | 'unknown' {
  if (isAuthRetryableFetchError(error)) return 'unreachable';
  if (!isAuthApiError(error) || !error.code) return 'unknown';
  const { code } = error;
  const cases = Object.keys(byCode) as Case[];
  return cases.find((key) => byCode[key].includes(code)) ?? 'unknown';
}

export function signInErrorMessage(error: unknown): string {
  return i18n.t(`signIn.error.${failure(error, signInByCode)}`);
}

export function signUpErrorMessage(error: unknown): string {
  return i18n.t(`signUp.error.${failure(error, signUpByCode)}`);
}
