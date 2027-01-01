import { useTranslation } from 'react-i18next';

import { LANGUAGES } from '@watchline/i18n';
import { Segments } from '#components/ui/controls';
import { THEMES } from './preferences';
import { usePreferences } from './usePreferences';

export function PreferenceFields() {
  const { t } = useTranslation();
  const { language, theme, chooseLanguage, chooseTheme } = usePreferences();

  return (
    <>
      <Segments
        legend={t('accountMenu.language')}
        name="language"
        value={language}
        onChoose={chooseLanguage}
        options={LANGUAGES.map((option) => ({
          value: option,
          label: t(`accountMenu.languages.${option}`),
          lang: option,
        }))}
      />
      <Segments
        legend={t('accountMenu.theme')}
        name="theme"
        value={theme}
        onChoose={chooseTheme}
        options={THEMES.map((option) => ({
          value: option,
          label: t(`accountMenu.themes.${option}`),
        }))}
      />
    </>
  );
}
