import { useTranslation } from 'react-i18next';

import { LANGUAGES } from '@watchline/i18n';
import { THEMES } from './preferences';
import { usePreferences } from './usePreferences';

export function PreferenceFields() {
  const { t } = useTranslation();
  const { language, theme, chooseLanguage, chooseTheme } = usePreferences();

  return (
    <>
      <fieldset className="flex flex-col gap-xs">
        <legend className="mb-xs text-sm text-textSecondary">{t('accountMenu.language')}</legend>
        {LANGUAGES.map((option) => (
          <label key={option} className="flex items-center gap-sm" lang={option}>
            <input
              type="radio"
              name="language"
              checked={language === option}
              onChange={() => chooseLanguage(option)}
            />
            {t(`accountMenu.languages.${option}`)}
          </label>
        ))}
      </fieldset>
      <fieldset className="flex flex-col gap-xs">
        <legend className="mb-xs text-sm text-textSecondary">{t('accountMenu.theme')}</legend>
        {THEMES.map((option) => (
          <label key={option} className="flex items-center gap-sm">
            <input
              type="radio"
              name="theme"
              checked={theme === option}
              onChange={() => chooseTheme(option)}
            />
            {t(`accountMenu.themes.${option}`)}
          </label>
        ))}
      </fieldset>
    </>
  );
}
