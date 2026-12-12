import { isLongEnoughPassword, MIN_PASSWORD_LENGTH } from './password';

describe('isLongEnoughPassword', () => {
  it('accepts a password of the project’s minimum length', () => {
    expect(isLongEnoughPassword('x'.repeat(MIN_PASSWORD_LENGTH))).toBe(true);
  });

  it('refuses a shorter one, which the project would refuse', () => {
    expect(isLongEnoughPassword('x'.repeat(MIN_PASSWORD_LENGTH - 1))).toBe(false);
  });
});
