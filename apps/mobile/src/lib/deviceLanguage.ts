import { getLocales } from 'expo-localization';

import { defaultLanguage, type Language } from '@watchline/i18n';

/**
 * The Language a new User signs up in: the device's preferred language when it is French
 * or English, otherwise English (the default rule of @watchline/i18n). The phone itself
 * still speaks French until the "Mobile in English" spec.
 */
export function deviceLanguage(): Language {
  return defaultLanguage(getLocales()[0]?.languageTag);
}
