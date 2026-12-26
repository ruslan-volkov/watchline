import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js';
import type { AuthFailureReport } from '@watchline/client';

import { signUpErrorKey } from './signUpError';

function mapped(error: unknown) {
  const reports: AuthFailureReport[] = [];
  const key = signUpErrorKey(error, (report) => reports.push(report));
  return { key, reports };
}

describe('signUpErrorKey', () => {
  it.each([
    new AuthApiError(
      'A user with this email address has already been registered',
      422,
      'email_exists',
    ),
    new AuthApiError('User already registered', 422, 'user_already_exists'),
  ])('says the account exists when the e-mail belongs to a User (%p)', (refused) => {
    expect(mapped(refused)).toEqual({ key: 'signUp.error.accountExists', reports: [] });
  });

  it('asks for a stronger password', () => {
    const weak = new AuthApiError('Password should be at least 6 characters', 422, 'weak_password');
    expect(mapped(weak)).toEqual({ key: 'signUp.error.weakPassword', reports: [] });
  });

  it('says the e-mail is not valid', () => {
    const invalid = new AuthApiError('Invalid email', 400, 'email_address_invalid');
    expect(mapped(invalid)).toEqual({ key: 'signUp.error.invalidEmail', reports: [] });
  });

  it.each(['over_request_rate_limit', 'over_email_send_rate_limit'])(
    'asks to wait after too many attempts (%s)',
    (code) => {
      expect(mapped(new AuthApiError('Rate limit', 429, code))).toEqual({
        key: 'signUp.error.tooManyAttempts',
        reports: [],
      });
    },
  );

  it('says Ostensibly cannot be reached when the request never got an answer', () => {
    expect(mapped(new AuthRetryableFetchError('Failed to fetch', 0))).toEqual({
      key: 'signUp.error.unreachable',
      reports: [],
    });
  });

  it.each([new AuthApiError('Database error', 500, 'unexpected_failure'), new Error('boom')])(
    'falls back to a general message for anything else (%p)',
    (error) => {
      expect(mapped(error).key).toBe('signUp.error.unknown');
    },
  );

  it('sends one handled Error Report, fingerprinted by the code, for a code it does not know', () => {
    const { reports } = mapped(
      new AuthApiError('Sign-up failed for ada@example.com', 400, 'signup_disabled'),
    );

    expect(reports.map(({ fingerprint }) => fingerprint)).toEqual(['auth:signup_disabled']);
    expect(reports[0]?.error.message).toBe('signup_disabled (status 400)');
  });

  it('sends one Error Report for a server error, even with a code it knows', () => {
    const { key, reports } = mapped(new AuthApiError('Boom', 500, 'weak_password'));

    expect(key).toBe('signUp.error.weakPassword');
    expect(reports.map(({ fingerprint }) => fingerprint)).toEqual(['auth:weak_password']);
  });

  it('sends one Error Report for a server error with a code it does not know', () => {
    const { reports } = mapped(new AuthApiError('Database error', 500, 'unexpected_failure'));

    expect(reports.map(({ fingerprint }) => fingerprint)).toEqual(['auth:unexpected_failure']);
  });
});
