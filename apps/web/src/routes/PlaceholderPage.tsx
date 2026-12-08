import { useTranslation } from 'react-i18next';

export function PlaceholderPage() {
  const { t } = useTranslation();
  return (
    <main className="mx-auto max-w-3xl p-screenPadding">
      <p className="text-textSecondary">{t('placeholder.line')}</p>
    </main>
  );
}
