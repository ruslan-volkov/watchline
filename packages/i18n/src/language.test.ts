import { defaultLanguage } from '@watchline/i18n';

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
