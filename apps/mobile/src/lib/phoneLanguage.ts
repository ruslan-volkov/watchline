import { useAuth } from '@watchline/client';
import { appLanguage, type Language } from '@watchline/i18n';
import { getLocales } from 'expo-localization';
import { useLayoutEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { i18n } from '@/lib/i18n';

export function usePhoneLanguage(): Language {
  const { profile } = useAuth();
  const language = appLanguage(profile, getLocales()[0]?.languageTag);

  useLayoutEffect(() => {
    if (i18n.language !== language) void i18n.changeLanguage(language);
  }, [language]);

  return language;
}

export function useRerenderOnLanguageChange(): void {
  useTranslation();
}
