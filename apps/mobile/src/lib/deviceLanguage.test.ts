import { getLocales } from 'expo-localization';

import { deviceLanguage } from './deviceLanguage';

jest.mock('expo-localization', () => ({ getLocales: jest.fn() }));

/** The device's languages, in the order its settings list them. */
function deviceSpeaks(...languageTags: string[]) {
  jest
    .mocked(getLocales)
    .mockReturnValue(
      languageTags.map((languageTag) => ({ languageTag })) as ReturnType<typeof getLocales>,
    );
}

describe('deviceLanguage: the Language a new User signs up in', () => {
  it.each([
    ['fr-FR', 'fr'],
    ['fr-CA', 'fr'],
    ['en-US', 'en'],
    ['en-GB', 'en'],
  ])('is the device’s language when it is French or English (%s → %s)', (tag, language) => {
    deviceSpeaks(tag);
    expect(deviceLanguage()).toBe(language);
  });

  it('is English when the device speaks another language', () => {
    deviceSpeaks('de-DE');
    expect(deviceLanguage()).toBe('en');
  });

  it('follows the language the device prefers, not the ones it lists after', () => {
    deviceSpeaks('de-DE', 'fr-FR');
    expect(deviceLanguage()).toBe('en');
    deviceSpeaks('fr-BE', 'en-US');
    expect(deviceLanguage()).toBe('fr');
  });
});
