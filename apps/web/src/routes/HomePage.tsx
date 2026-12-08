import { useTranslation } from 'react-i18next';

/** The first signed-in page, until Media Search fills it. */
export function HomePage() {
  const { t } = useTranslation();
  return (
    <main className="mx-auto max-w-5xl p-screenPadding">
      <p className="text-textSecondary">{t('home.line')}</p>
    </main>
  );
}
