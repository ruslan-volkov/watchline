import type { Language } from '@watchline/i18n';
import { createBrowserPreferences, resolvePreferences } from './preferences';

export const browserPreferences = createBrowserPreferences({
  read: (key) => localStorage.getItem(key),
  write: (key, value) => localStorage.setItem(key, value),
});

export function initialLanguage(): Language {
  return resolvePreferences({
    profile: null,
    browser: { language: browserPreferences.language(), theme: null },
    browserLanguage: navigator.language,
  }).language;
}
