import type { Enums } from '@watchline/domain';
import { defaultLanguage, type Language } from '@watchline/i18n';

export type ThemePreference = Enums<'theme_pref'>;

/** The Language the page speaks: the signed-in User's, otherwise the browser's by the
 *  default rule (French or English, otherwise English). */
export function pageLanguage(
  profile: { language: Language } | null,
  browserLanguage: string | undefined,
): Language {
  return profile?.language ?? defaultLanguage(browserLanguage);
}

/** The class the root element takes for a theme. « system », or nobody signed in, takes
 *  none: the stylesheet then follows the computer's light or dark mode. */
export function themeClass(preference: ThemePreference | undefined): 'light' | 'dark' | null {
  return preference === 'light' || preference === 'dark' ? preference : null;
}
