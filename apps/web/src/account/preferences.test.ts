import { themeClass } from './preferences';

describe('themeClass', () => {
  it('pins the light or dark scheme the User chose', () => {
    expect(themeClass('light')).toBe('light');
    expect(themeClass('dark')).toBe('dark');
  });

  it("leaves the computer's light or dark mode in charge for « system »", () => {
    expect(themeClass('system')).toBeNull();
  });

  it("follows the computer's mode before sign-in", () => {
    expect(themeClass(undefined)).toBeNull();
  });
});
