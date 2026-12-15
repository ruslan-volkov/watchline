import { usernameErrorKey } from './usernameError';

describe('usernameErrorKey', () => {
  it('says the Username is taken when another User holds it', () => {
    const conflict = {
      message: 'duplicate key value violates unique constraint "profiles_username_lower_key"',
      code: '23505',
    };
    expect(usernameErrorKey(conflict)).toBe('shared:username.taken');
  });

  it.each([new Error('Failed to fetch'), { code: '23505', message: 'another unique key' }])(
    'falls back to a general message for anything else (%p)',
    (failure) => {
      expect(usernameErrorKey(failure)).toBe('accountSetup.error.unknown');
    },
  );
});
