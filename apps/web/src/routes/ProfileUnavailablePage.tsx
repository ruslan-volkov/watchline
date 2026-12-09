import { useTranslation } from 'react-i18next';

import { useAuth } from '@watchline/client';

/** Where the guard holds a signed-in User whose profile could not be read, so a failed
 *  read never passes for a missing Username. */
export function ProfileUnavailablePage() {
  const { t } = useTranslation();
  const { retryProfile } = useAuth();
  return (
    <main className="flex min-h-dvh items-center justify-center p-screenPadding">
      <div role="alert" className="flex max-w-[28rem] flex-col items-start gap-sm">
        <h1 className="text-2xl font-bold">{t('profileUnavailable.title')}</h1>
        <p className="text-textSecondary">{t('profileUnavailable.body')}</p>
        <button
          type="button"
          onClick={() => void retryProfile()}
          className="rounded border border-border px-md py-sm font-semibold"
        >
          {t('profileUnavailable.retry')}
        </button>
      </div>
    </main>
  );
}
