import { useTranslation } from 'react-i18next';

import { LANGUAGES } from '@watchline/i18n';
import { analytics, useAnalyticsConsent } from '../lib/webAnalytics';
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

export function AnalyticsField() {
  const { t } = useTranslation();
  const analyticsEnabled = useAnalyticsConsent();

  return (
    <label className="flex items-start gap-sm">
      <input
        type="checkbox"
        className="mt-xs"
        checked={analyticsEnabled}
        onChange={(event) => {
          const on = event.target.checked;
          analytics.setEnabled(on);
          if (on) analytics.track('setting_changed', { setting: 'analytics', value: 'on' });
        }}
      />
      <span className="flex flex-col">
        {t('accountMenu.analytics')}
        <span className="text-sm text-textSecondary">{t('accountMenu.analyticsHint')}</span>
      </span>
    </label>
  );
}
