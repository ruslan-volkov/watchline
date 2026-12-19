import { useSyncExternalStore } from 'react';

import { useAuth } from '@watchline/client';
import type { Language } from '@watchline/i18n';
import { toasts } from '../toast/appToasts';
import {
  createBrowserPreferences,
  type PagePreferences,
  resolvePreferences,
  type ThemePreference,
} from './preferences';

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

export function usePreferences(): PagePreferences & {
  chooseLanguage(language: Language): void;
  chooseTheme(theme: ThemePreference): void;
} {
  const { profile, updateProfile } = useAuth();
  const language = useSyncExternalStore(browserPreferences.subscribe, browserPreferences.language);
  const theme = useSyncExternalStore(browserPreferences.subscribe, browserPreferences.theme);
  const current = resolvePreferences({
    profile,
    browser: { language, theme },
    browserLanguage: navigator.language,
  });

  return {
    ...current,
    chooseLanguage(next) {
      if (profile) updateProfile({ language: next }).catch(toasts.failed);
      else browserPreferences.setLanguage(next);
    },
    chooseTheme(next) {
      if (profile) updateProfile({ theme_preference: next }).catch(toasts.failed);
      else browserPreferences.setTheme(next);
    },
  };
}
