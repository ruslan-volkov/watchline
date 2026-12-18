import { appLanguage, defaultLanguage } from '@watchline/i18n';

describe('defaultLanguage: a new User starts in their device’s language', () => {
  it.each([
    ['fr', 'fr'],
    ['fr-FR', 'fr'],
    ['fr-CA', 'fr'],
    ['FR', 'fr'],
    ['en', 'en'],
    ['en-GB', 'en'],
    ['en_US', 'en'],
  ] as const)('%s → %s', (tag, language) => {
    expect(defaultLanguage(tag)).toBe(language);
  });

  it.each(['de-DE', 'es', 'frr', 'zh-Hant-TW'])('another language, %s, gives English', (tag) => {
    expect(defaultLanguage(tag)).toBe('en');
  });

  it.each([null, undefined, ''])('no language (%p) gives English', (tag) => {
    expect(defaultLanguage(tag)).toBe('en');
  });
});

describe('appLanguage: the Language an app speaks', () => {
  it("speaks the signed-in User's Language, whatever the device's or browser's", () => {
    expect(appLanguage({ language: 'fr' }, 'en-US')).toBe('fr');
    expect(appLanguage({ language: 'en' }, 'fr-FR')).toBe('en');
  });

  it("speaks the device's or browser's language before sign-in", () => {
    expect(appLanguage(null, 'fr-CA')).toBe('fr');
    expect(appLanguage(null, 'en-GB')).toBe('en');
  });

  it('speaks English before sign-in to a device or browser in another language', () => {
    expect(appLanguage(null, 'de-DE')).toBe('en');
    expect(appLanguage(null, undefined)).toBe('en');
  });
});
