import { useSyncExternalStore } from 'react';

import { useAuth } from '@watchline/client';
import type { Language } from '@watchline/i18n';
import { toasts } from '../toast/appToasts';
import { browserPreferences } from './browserPreferences';
import {
  choosePreference,
  type PagePreferences,
  type PreferenceChoice,
  resolvePreferences,
  type ThemePreference,
} from './preferences';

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
  const choose = (choice: PreferenceChoice) => {
    choosePreference(browserPreferences, choice, profile ? updateProfile : null).catch(
      toasts.failed,
    );
  };

  return {
    ...current,
    chooseLanguage: (next) => choose({ language: next }),
    chooseTheme: (next) => choose({ theme: next }),
  };
}
