import type { Enums } from '@watchline/domain';

export type ThemePreference = Enums<'theme_pref'>;

export function themeClass(preference: ThemePreference | undefined): 'light' | 'dark' | null {
  return preference === 'light' || preference === 'dark' ? preference : null;
}
