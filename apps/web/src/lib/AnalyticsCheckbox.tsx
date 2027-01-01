import { useId, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';

import { Switch } from '#components/ui/controls';
import type { Analytics } from './analytics';

export function chooseAnalytics(analytics: Analytics, on: boolean) {
  analytics.setEnabled(on);
  if (on) analytics.track('setting_changed', { setting: 'analytics', value: 'on' });
}

export function AnalyticsCheckbox({ analytics }: { analytics: Analytics }) {
  const { t } = useTranslation();
  const id = useId();
  const hintId = `${id}-hint`;
  const enabled = useSyncExternalStore(analytics.subscribe, analytics.enabled, analytics.enabled);

  return (
    <div className="flex items-start justify-between gap-3">
      <span className="flex flex-col">
        <label htmlFor={id} className="font-semibold">
          {t('analytics.share')}
        </label>
        <span id={hintId} className="text-sm text-muted-foreground">
          {t('analytics.hint')}
        </span>
      </span>
      <Switch
        id={id}
        checked={enabled}
        aria-describedby={hintId}
        onChange={(event) => chooseAnalytics(analytics, event.target.checked)}
      />
    </div>
  );
}
