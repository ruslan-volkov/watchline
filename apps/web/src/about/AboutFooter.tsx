import { useTranslation } from 'react-i18next';

import { SHARED_NAMESPACE } from '@watchline/i18n';

export function AboutFooter() {
  const { t } = useTranslation(SHARED_NAMESPACE);
  return (
    <footer className="sticky top-full mx-auto flex max-w-5xl flex-col gap-xs px-screenPadding py-md text-sm text-textSecondary">
      <h2 className="font-semibold">{t('about.title')}</h2>
      <a href="https://www.themoviedb.org" className="self-start py-xs">
        <img src="/tmdb-logo.svg" width={108} height={14} alt={t('about.tmdbSite')} />
      </a>
      <p>{t('about.source')}</p>
      <p>{t('about.notice')}</p>
    </footer>
  );
}
