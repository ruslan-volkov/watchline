import {
  isLongEnoughUsername,
  isUsernameTaken,
  MAX_USERNAME_LENGTH,
  storedUsername,
} from '@watchline/domain';

const conflict = {
  message: 'duplicate key value violates unique constraint "profiles_username_lower_key"',
  code: '23505',
};

describe('isUsernameTaken', () => {
  it('recognises the refusal of a Username another User holds', () => {
    expect(isUsernameTaken(conflict)).toBe(true);
  });

  it('does not take another unique key’s refusal for a taken Username', () => {
    const otherKey = {
      message: 'duplicate key value violates unique constraint "profiles_pkey"',
      code: '23505',
    };

    expect(isUsernameTaken(otherKey)).toBe(false);
  });

  it('does not take any other refusal for a taken Username', () => {
    expect(isUsernameTaken({ message: 'refused', code: '42501' })).toBe(false);
    expect(isUsernameTaken({ ...conflict, code: '42501' })).toBe(false);
    expect(isUsernameTaken(new Error('offline'))).toBe(false);
    expect(isUsernameTaken(null)).toBe(false);
    expect(isUsernameTaken('23505')).toBe(false);
  });
});

describe('storedUsername', () => {
  it('drops the spaces the database refuses at either end, and keeps the case', () => {
    expect(storedUsername('  Marin ')).toBe('Marin');
  });

  it('drops any other whitespace at either end too, so the database never sees it', () => {
    expect(storedUsername('\tmarin\n')).toBe('marin');
  });

  it('keeps the spaces inside a Username', () => {
    expect(storedUsername('marin le bleu')).toBe('marin le bleu');
  });
});

describe('isLongEnoughUsername', () => {
  it('accepts a Username of two characters', () => {
    expect(isLongEnoughUsername('al')).toBe(true);
  });

  it('refuses a single character', () => {
    expect(isLongEnoughUsername('a')).toBe(false);
  });

  it('refuses a single emoji, which the database counts as one character', () => {
    expect(isLongEnoughUsername('🎬')).toBe(false);
  });

  it('accepts two emoji', () => {
    expect(isLongEnoughUsername('🎬🍿')).toBe(true);
  });
});

describe('MAX_USERNAME_LENGTH', () => {
  it('is the 24 characters the database allows', () => {
    expect(MAX_USERNAME_LENGTH).toBe(24);
  });
});
