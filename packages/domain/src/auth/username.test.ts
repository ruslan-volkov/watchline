import { isUsernameTaken } from '@watchline/domain';

describe('isUsernameTaken', () => {
  it('recognises the refusal of a Username another User holds', () => {
    const conflict = { message: 'duplicate key value violates unique constraint', code: '23505' };

    expect(isUsernameTaken(conflict)).toBe(true);
  });

  it('does not take any other refusal for a taken Username', () => {
    expect(isUsernameTaken({ message: 'refused', code: '42501' })).toBe(false);
    expect(isUsernameTaken(new Error('offline'))).toBe(false);
    expect(isUsernameTaken(null)).toBe(false);
    expect(isUsernameTaken('23505')).toBe(false);
  });
});
