import { useEffect } from 'react';

import { useAuth } from '@watchline/client';
import { i18n } from '../i18n/i18n';
import { themeClass } from './preferences';
import { browserPreferences } from './browserPreferences';
import { usePreferences } from './usePreferences';

export function usePagePreferences() {
  const { profile } = useAuth();
  const { language, theme } = usePreferences();
  const scheme = themeClass(theme);
  const profileLanguage = profile?.language;
  const profileTheme = profile?.theme_preference;

  useEffect(() => {
    if (i18n.language !== language) void i18n.changeLanguage(language);
  }, [language]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('light', 'dark');
    if (scheme) root.classList.add(scheme);
  }, [scheme]);

  useEffect(() => {
    if (profileLanguage) browserPreferences.setLanguage(profileLanguage);
    if (profileTheme) browserPreferences.setTheme(profileTheme);
  }, [profileLanguage, profileTheme]);
}
