import { useEffect } from 'react';

import { i18n } from '../i18n/i18n';
import { themeClass } from './preferences';
import { usePreferences } from './usePreferences';

export function usePagePreferences() {
  const { language, theme } = usePreferences();
  const scheme = themeClass(theme);

  useEffect(() => {
    if (i18n.language !== language) void i18n.changeLanguage(language);
  }, [language]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('light', 'dark');
    if (scheme) root.classList.add(scheme);
  }, [scheme]);
}
