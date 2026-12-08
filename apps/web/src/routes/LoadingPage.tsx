import { useTranslation } from 'react-i18next';

/** A neutral page while the guard waits for the session and profile. */
export function LoadingPage() {
  const { t } = useTranslation();
  return (
    <main className="flex min-h-dvh items-center justify-center p-screenPadding">
      <p role="status" className="text-textMeta">
        {t('common.loading')}
      </p>
    </main>
  );
}
