import { isAuthApiError, isAuthRetryableFetchError } from '@supabase/supabase-js';

/** The web message that explains why signing up failed. */
export type SignUpErrorKey =
  | 'signUp.error.accountExists'
  | 'signUp.error.weakPassword'
  | 'signUp.error.invalidEmail'
  | 'signUp.error.tooManyAttempts'
  | 'signUp.error.unreachable'
  | 'signUp.error.unknown';

const byCode: Partial<Record<string, SignUpErrorKey>> = {
  // A Guest attaching the e-mail of a User (ADR 0007): offered sign-in, nothing merged.
  email_exists: 'signUp.error.accountExists',
  user_already_exists: 'signUp.error.accountExists',
  weak_password: 'signUp.error.weakPassword',
  email_address_invalid: 'signUp.error.invalidEmail',
  over_request_rate_limit: 'signUp.error.tooManyAttempts',
  over_email_send_rate_limit: 'signUp.error.tooManyAttempts',
};

/** Reads a failed sign-up as one of the web's messages, so it shows in the person's
 *  Language rather than in Supabase's English. */
export function signUpErrorKey(error: unknown): SignUpErrorKey {
  if (isAuthRetryableFetchError(error)) return 'signUp.error.unreachable';
  if (isAuthApiError(error) && error.code) return byCode[error.code] ?? 'signUp.error.unknown';
  return 'signUp.error.unknown';
}
