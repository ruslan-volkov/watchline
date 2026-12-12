import { authErrorKey } from './authErrorKey';

/** The web message that explains why signing up failed. */
export type SignUpErrorKey =
  | 'signUp.error.accountExists'
  | 'signUp.error.weakPassword'
  | 'signUp.error.invalidEmail'
  | 'signUp.error.tooManyAttempts'
  | 'signUp.error.unreachable'
  | 'signUp.error.unknown';

/** Reads a failed sign-up as one of the web's messages. An e-mail that belongs to a User,
 *  which a Guest may try to attach (ADR 0007), reads as the account existing. */
export function signUpErrorKey(error: unknown): SignUpErrorKey {
  return authErrorKey<SignUpErrorKey>(error, {
    byCode: {
      email_exists: 'signUp.error.accountExists',
      user_already_exists: 'signUp.error.accountExists',
      weak_password: 'signUp.error.weakPassword',
      email_address_invalid: 'signUp.error.invalidEmail',
      over_request_rate_limit: 'signUp.error.tooManyAttempts',
      over_email_send_rate_limit: 'signUp.error.tooManyAttempts',
    },
    unreachable: 'signUp.error.unreachable',
    unknown: 'signUp.error.unknown',
  });
}
