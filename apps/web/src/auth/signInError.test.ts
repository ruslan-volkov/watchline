import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js';
import type { AuthFailureReport } from '@watchline/client';

import { signInErrorKey } from './signInError';

function mapped(error: unknown) {
  const reports: AuthFailureReport[] = [];
  const key = signInErrorKey(error, (report) => reports.push(report));
  return { key, reports };
}

describe('signInErrorKey', () => {
  it('says the email or password is wrong when Supabase refuses the credentials', () => {
    const refused = new AuthApiError('Invalid login credentials', 400, 'invalid_credentials');
    expect(mapped(refused)).toEqual({ key: 'signIn.error.wrongCredentials', reports: [] });
  });

  it('says the email is not confirmed yet', () => {
    const unconfirmed = new AuthApiError('Email not confirmed', 400, 'email_not_confirmed');
    expect(mapped(unconfirmed)).toEqual({ key: 'signIn.error.emailNotConfirmed', reports: [] });
  });

  it('asks to wait after too many attempts', () => {
    const limited = new AuthApiError('Rate limit', 429, 'over_request_rate_limit');
    expect(mapped(limited)).toEqual({ key: 'signIn.error.tooManyAttempts', reports: [] });
  });

  it('says Ostensibly cannot be reached when the request never got an answer', () => {
    expect(mapped(new AuthRetryableFetchError('Failed to fetch', 0))).toEqual({
      key: 'signIn.error.unreachable',
      reports: [],
    });
  });

  it.each([
    new AuthApiError('Database error', 500, 'unexpected_failure'),
    new Error('boom'),
    'boom',
  ])('falls back to a general message for anything else (%p)', (error) => {
    expect(mapped(error).key).toBe('signIn.error.unknown');
  });

  it('sends one handled Error Report, fingerprinted by the code, for a code it does not know', () => {
    const { reports } = mapped(
      new AuthApiError('Sign-in failed for ada@example.com', 422, 'unexpected_failure'),
    );

    expect(reports.map(({ fingerprint }) => fingerprint)).toEqual(['auth:unexpected_failure']);
    expect(reports[0]?.error.message).toBe('unexpected_failure (status 422)');
  });

  it('sends one Error Report for a server error, even with a code it knows', () => {
    const { key, reports } = mapped(new AuthApiError('Boom', 500, 'invalid_credentials'));

    expect(key).toBe('signIn.error.wrongCredentials');
    expect(reports.map(({ fingerprint }) => fingerprint)).toEqual(['auth:invalid_credentials']);
  });

  it('sends one Error Report when Auth answers with a gateway error, still saying it is unreachable', () => {
    const { key, reports } = mapped(new AuthRetryableFetchError('Bad gateway', 502));

    expect(key).toBe('signIn.error.unreachable');
    expect(reports.map(({ fingerprint }) => fingerprint)).toEqual(['auth:no_code']);
  });
});
