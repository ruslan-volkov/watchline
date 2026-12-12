import type { Enums } from '@watchline/domain';
import { defaultLanguage, type Language } from '@watchline/i18n';

export type ThemePreference = Enums<'theme_pref'>;

export function pageLanguage(
  profile: { language: Language } | null,
  browserLanguage: string | undefined,
): Language {
  return profile?.language ?? defaultLanguage(browserLanguage);
}

export function themeClass(preference: ThemePreference | undefined): 'light' | 'dark' | null {
  return preference === 'light' || preference === 'dark' ? preference : null;
}
