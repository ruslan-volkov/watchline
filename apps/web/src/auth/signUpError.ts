import type { ReportAuthFailure } from '@watchline/client';

import { authErrorKey } from './authErrorKey';

export type SignUpErrorKey =
  | 'signUp.error.accountExists'
  | 'signUp.error.weakPassword'
  | 'signUp.error.invalidEmail'
  | 'signUp.error.tooManyAttempts'
  | 'signUp.error.unreachable'
  | 'signUp.error.unknown';

export function signUpErrorKey(error: unknown, report: ReportAuthFailure): SignUpErrorKey {
  return authErrorKey<SignUpErrorKey>(
    error,
    {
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
    },
    report,
  );
}
