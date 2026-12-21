import type { ReportAuthFailure } from '@watchline/client';

import { authErrorKey } from './authErrorKey';

export type SignInErrorKey =
  | 'signIn.error.wrongCredentials'
  | 'signIn.error.emailNotConfirmed'
  | 'signIn.error.tooManyAttempts'
  | 'signIn.error.unreachable'
  | 'signIn.error.unknown';

export function signInErrorKey(error: unknown, report: ReportAuthFailure): SignInErrorKey {
  return authErrorKey<SignInErrorKey>(
    error,
    {
      byCode: {
        invalid_credentials: 'signIn.error.wrongCredentials',
        email_not_confirmed: 'signIn.error.emailNotConfirmed',
        over_request_rate_limit: 'signIn.error.tooManyAttempts',
      },
      unreachable: 'signIn.error.unreachable',
      unknown: 'signIn.error.unknown',
    },
    report,
  );
}
