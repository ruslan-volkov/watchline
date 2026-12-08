import { useEffect } from 'react';

import { useAuth } from '@watchline/client';
import { i18n } from '../i18n/i18n';
import { pageLanguage, themeClass } from './preferences';

/** Keeps the page in the signed-in User's Language and theme, and in the browser's
 *  Language and the computer's light or dark mode before sign-in. */
export function usePagePreferences() {
  const { profile } = useAuth();
  const language = pageLanguage(profile, navigator.language);
  const scheme = themeClass(profile?.theme_preference);

  useEffect(() => {
    if (i18n.language !== language) void i18n.changeLanguage(language);
  }, [language]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('light', 'dark');
    if (scheme) root.classList.add(scheme);
  }, [scheme]);
}
