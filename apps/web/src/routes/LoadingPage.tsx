import { useTranslation } from 'react-i18next';

export function LoadingPage() {
  const { t } = useTranslation();
  return (
    <main className="flex min-h-dvh items-center justify-center p-screenPadding">
      <p role="status" className="text-muted-foreground">
        {t('common.loading')}
      </p>
    </main>
  );
}
