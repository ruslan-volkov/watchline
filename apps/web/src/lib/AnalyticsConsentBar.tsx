import { useId, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';

import { PrivacyLink } from '../privacy/PrivacyLink';
import type { Analytics } from './analytics';

const answerButton =
  'rounded border border-border bg-surface px-3 py-1 font-semibold text-textPrimary hover:bg-bg';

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
      className="sticky bottom-0 z-40 flex justify-center p-3"
    >
      <div className="flex w-full max-w-[40rem] flex-col gap-2 rounded border border-border bg-surface p-3 text-textPrimary shadow-lg sm:flex-row sm:items-center sm:gap-3">
        <div className="min-w-0 flex-1">
          <h2 id={`${id}-question`} className="font-semibold">
            {t('analytics.ask.question')}
          </h2>
          <p id={`${id}-body`} className="text-sm text-textSecondary">
            {t('analytics.ask.body')}
          </p>
          <p className="text-sm">
            <PrivacyLink />
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            className={answerButton}
            onClick={() => analytics.setEnabled(false)}
          >
            {t('analytics.ask.refuse')}
          </button>
          <button type="button" className={answerButton} onClick={() => analytics.setEnabled(true)}>
            {t('analytics.ask.accept')}
          </button>
        </div>
      </div>
    </section>
  );
}
