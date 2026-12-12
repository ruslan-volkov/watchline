import { authErrorKey } from './authErrorKey';

/** The web message that explains why signing in failed. */
export type SignInErrorKey =
  | 'signIn.error.wrongCredentials'
  | 'signIn.error.emailNotConfirmed'
  | 'signIn.error.tooManyAttempts'
  | 'signIn.error.unreachable'
  | 'signIn.error.unknown';

/** Reads a failed sign-in as one of the web's messages. */
export function signInErrorKey(error: unknown): SignInErrorKey {
  return authErrorKey<SignInErrorKey>(error, {
    byCode: {
      invalid_credentials: 'signIn.error.wrongCredentials',
      email_not_confirmed: 'signIn.error.emailNotConfirmed',
      over_request_rate_limit: 'signIn.error.tooManyAttempts',
    },
    unreachable: 'signIn.error.unreachable',
    unknown: 'signIn.error.unknown',
  });
}
