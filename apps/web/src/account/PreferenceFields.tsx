import { useTranslation } from 'react-i18next';

import { LANGUAGES } from '@watchline/i18n';
import { THEMES } from './preferences';
import { usePreferences } from './usePreferences';

export function PreferenceFields() {
  const { t } = useTranslation();
  const { language, theme, chooseLanguage, chooseTheme } = usePreferences();

  return (
    <>
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1 text-sm text-muted-foreground">{t('accountMenu.language')}</legend>
        {LANGUAGES.map((option) => (
          <label key={option} className="flex items-center gap-2" lang={option}>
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
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1 text-sm text-muted-foreground">{t('accountMenu.theme')}</legend>
        {THEMES.map((option) => (
          <label key={option} className="flex items-center gap-2">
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
