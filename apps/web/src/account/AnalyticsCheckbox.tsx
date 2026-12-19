import { useId, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';

import { analytics } from '../lib/webAnalytics';

export function AnalyticsCheckbox() {
  const { t } = useTranslation();
  const enabled = useSyncExternalStore(analytics.subscribe, analytics.enabled);
  const labelId = useId();
  const hintId = useId();

  return (
    <label className="flex items-start gap-sm">
      <input
        type="checkbox"
        className="mt-xs"
        aria-labelledby={labelId}
        aria-describedby={hintId}
        checked={enabled}
        onChange={(event) => {
          const on = event.target.checked;
          analytics.setEnabled(on);
          if (on) analytics.track('setting_changed', { setting: 'analytics', value: 'on' });
        }}
      />
      <span className="flex flex-col">
        <span id={labelId}>{t('analyticsConsent.label')}</span>
        <span id={hintId} className="text-sm text-textSecondary">
          {t('analyticsConsent.hint')}
        </span>
      </span>
    </label>
  );
}
