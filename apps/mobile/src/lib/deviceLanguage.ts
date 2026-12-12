import { getLocales } from 'expo-localization';

import { defaultLanguage, type Language } from '@watchline/i18n';

export function deviceLanguage(): Language {
  return defaultLanguage(getLocales()[0]?.languageTag);
}
