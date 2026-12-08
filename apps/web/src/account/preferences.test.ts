import { pageLanguage, themeClass } from './preferences';

describe('pageLanguage', () => {
  it("speaks the signed-in User's Language, whatever the browser's", () => {
    expect(pageLanguage({ language: 'fr' }, 'en-US')).toBe('fr');
    expect(pageLanguage({ language: 'en' }, 'fr-FR')).toBe('en');
  });

  it("speaks the browser's Language before sign-in", () => {
    expect(pageLanguage(null, 'fr-CA')).toBe('fr');
    expect(pageLanguage(null, 'en-GB')).toBe('en');
  });

  it('speaks English before sign-in to a browser in another language', () => {
    expect(pageLanguage(null, 'de-DE')).toBe('en');
    expect(pageLanguage(null, undefined)).toBe('en');
  });
});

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
