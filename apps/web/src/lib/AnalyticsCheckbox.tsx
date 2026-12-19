import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';

import type { Analytics } from './analytics';

export function chooseAnalytics(analytics: Analytics, on: boolean) {
  analytics.setEnabled(on);
  if (on) analytics.track('setting_changed', { setting: 'analytics', value: 'on' });
}

export function AnalyticsCheckbox({ analytics }: { analytics: Analytics }) {
  const { t } = useTranslation();
  const enabled = useSyncExternalStore(analytics.subscribe, analytics.enabled, analytics.enabled);

  return (
    <label className="flex items-start gap-sm">
      <input
        type="checkbox"
        className="mt-xs"
        checked={enabled}
        onChange={(event) => chooseAnalytics(analytics, event.target.checked)}
      />
      <span className="flex flex-col">
        {t('analytics.share')}
        <span className="text-sm text-textSecondary">{t('analytics.hint')}</span>
      </span>
    </label>
  );
}
