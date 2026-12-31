import { useTranslation } from 'react-i18next';

export function LibraryPage() {
  const { t } = useTranslation();
  return (
    <main className="py-5">
      <h1 className="text-[26px] font-bold">{t('library.title')}</h1>
    </main>
  );
}
