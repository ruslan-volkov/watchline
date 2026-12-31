import { useId, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '#components/ui/button';
import { PrivacyLink } from '../privacy/PrivacyLink';
import type { Analytics } from './analytics';

export function AnalyticsConsentBar({ analytics }: { analytics: Analytics }) {
  const { t } = useTranslation();
  const id = useId();
  const answered = useSyncExternalStore(
    analytics.subscribe,
    analytics.answered,
    analytics.answered,
  );
  if (answered) return null;

  return (
    <section
      aria-labelledby={`${id}-question`}
      aria-describedby={`${id}-body`}
      className="sticky bottom-(--nav-bottom) z-40 flex justify-center p-3"
    >
      <div className="flex w-full max-w-[40rem] flex-col gap-3 rounded-[26px] bg-card px-5 py-4 text-card-foreground shadow-lg ring-1 ring-border sm:flex-row sm:items-center sm:gap-4">
        <div className="min-w-0 flex-1">
          <h2 id={`${id}-question`} className="font-extrabold">
            {t('analytics.ask.question')}
          </h2>
          <p id={`${id}-body`} className="text-sm text-muted-foreground">
            {t('analytics.ask.body')}
          </p>
          <p className="text-sm">
            <PrivacyLink />
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button variant="outline" onClick={() => analytics.setEnabled(false)}>
            {t('analytics.ask.refuse')}
          </Button>
          <Button variant="outline" onClick={() => analytics.setEnabled(true)}>
            {t('analytics.ask.accept')}
          </Button>
        </div>
      </div>
    </section>
  );
}
