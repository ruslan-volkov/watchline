import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useAuth } from '@watchline/client';

export function ProfileUnavailablePage() {
  const { t } = useTranslation();
  const { retryProfile } = useAuth();
  const [retrying, setRetrying] = useState(false);
  const retry = () => {
    setRetrying(true);
    void retryProfile().finally(() => setRetrying(false));
  };
  return (
    <main className="flex min-h-dvh items-center justify-center p-screenPadding">
      <div role="alert" className="flex max-w-[28rem] flex-col items-start gap-2">
        <h1 className="text-2xl font-bold">{t('profileUnavailable.title')}</h1>
        <p className="text-muted-foreground">{t('profileUnavailable.body')}</p>
        <button
          type="button"
          onClick={retry}
          disabled={retrying}
          aria-busy={retrying}
          className="rounded border border-border px-3 py-2 font-semibold disabled:opacity-60"
        >
          {t('profileUnavailable.retry')}
        </button>
      </div>
    </main>
  );
}
