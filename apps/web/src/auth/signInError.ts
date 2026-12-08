import { isAuthApiError, isAuthRetryableFetchError } from '@supabase/supabase-js';

/** The web message that explains why signing in failed. */
export type SignInErrorKey =
  | 'signIn.error.wrongCredentials'
  | 'signIn.error.emailNotConfirmed'
  | 'signIn.error.tooManyAttempts'
  | 'signIn.error.unreachable'
  | 'signIn.error.unknown';

const byCode: Partial<Record<string, SignInErrorKey>> = {
  invalid_credentials: 'signIn.error.wrongCredentials',
  email_not_confirmed: 'signIn.error.emailNotConfirmed',
  over_request_rate_limit: 'signIn.error.tooManyAttempts',
};

/** Reads a failed sign-in as one of the web's messages, so it shows in the User's
 *  Language rather than in Supabase's English. */
export function signInErrorKey(error: unknown): SignInErrorKey {
  if (isAuthRetryableFetchError(error)) return 'signIn.error.unreachable';
  if (isAuthApiError(error) && error.code) return byCode[error.code] ?? 'signIn.error.unknown';
  return 'signIn.error.unknown';
}
