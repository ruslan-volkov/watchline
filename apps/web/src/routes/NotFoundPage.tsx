import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

import { paths } from '../auth/guard';

export function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <main className="flex flex-col items-start gap-3 py-5">
      <h1 className="text-[26px] font-bold">{t('notFound.title')}</h1>
      <p className="text-muted-foreground">{t('notFound.body')}</p>
      <Link
        to={paths.home}
        className="inline-flex min-h-10 items-center rounded-full border-2 border-primary-edge bg-primary px-5 font-bold text-primary-foreground"
      >
        {t('notFound.home')}
      </Link>
    </main>
  );
}
