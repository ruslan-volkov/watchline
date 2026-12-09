import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js';

import { signInErrorKey } from './signInError';

describe('signInErrorKey', () => {
  it('says the email or password is wrong when Supabase refuses the credentials', () => {
    const refused = new AuthApiError('Invalid login credentials', 400, 'invalid_credentials');
    expect(signInErrorKey(refused)).toBe('signIn.error.wrongCredentials');
  });

  it('says the email is not confirmed yet', () => {
    const unconfirmed = new AuthApiError('Email not confirmed', 400, 'email_not_confirmed');
    expect(signInErrorKey(unconfirmed)).toBe('signIn.error.emailNotConfirmed');
  });

  it('asks to wait after too many attempts', () => {
    const limited = new AuthApiError('Rate limit', 429, 'over_request_rate_limit');
    expect(signInErrorKey(limited)).toBe('signIn.error.tooManyAttempts');
  });

  it('says Watchline cannot be reached when the request never got an answer', () => {
    expect(signInErrorKey(new AuthRetryableFetchError('Failed to fetch', 0))).toBe(
      'signIn.error.unreachable',
    );
  });

  it.each([
    new AuthApiError('Database error', 500, 'unexpected_failure'),
    new Error('boom'),
    'boom',
  ])('falls back to a general message for anything else (%p)', (error) => {
    expect(signInErrorKey(error)).toBe('signIn.error.unknown');
  });
});
