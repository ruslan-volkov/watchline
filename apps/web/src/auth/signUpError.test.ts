import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js';

import { signUpErrorKey } from './signUpError';

describe('signUpErrorKey', () => {
  it.each([
    new AuthApiError(
      'A user with this email address has already been registered',
      422,
      'email_exists',
    ),
    new AuthApiError('User already registered', 422, 'user_already_exists'),
  ])('says the account exists when the e-mail belongs to a User (%p)', (refused) => {
    expect(signUpErrorKey(refused)).toBe('signUp.error.accountExists');
  });

  it('asks for a stronger password', () => {
    const weak = new AuthApiError('Password should be at least 6 characters', 422, 'weak_password');
    expect(signUpErrorKey(weak)).toBe('signUp.error.weakPassword');
  });

  it('says the e-mail is not valid', () => {
    const invalid = new AuthApiError('Invalid email', 400, 'email_address_invalid');
    expect(signUpErrorKey(invalid)).toBe('signUp.error.invalidEmail');
  });

  it.each(['over_request_rate_limit', 'over_email_send_rate_limit'])(
    'asks to wait after too many attempts (%s)',
    (code) => {
      expect(signUpErrorKey(new AuthApiError('Rate limit', 429, code))).toBe(
        'signUp.error.tooManyAttempts',
      );
    },
  );

  it('says Watchline cannot be reached when the request never got an answer', () => {
    expect(signUpErrorKey(new AuthRetryableFetchError('Failed to fetch', 0))).toBe(
      'signUp.error.unreachable',
    );
  });

  it.each([new AuthApiError('Database error', 500, 'unexpected_failure'), new Error('boom')])(
    'falls back to a general message for anything else (%p)',
    (error) => {
      expect(signUpErrorKey(error)).toBe('signUp.error.unknown');
    },
  );
});
