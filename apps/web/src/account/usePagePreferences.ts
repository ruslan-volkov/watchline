import { useEffect } from 'react';

import { useAuth } from '@watchline/client';
import { i18n } from '../i18n/i18n';
import { pageLanguage, themeClass } from './preferences';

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
