import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import { SHARED_NAMESPACE } from '@watchline/i18n';

export function AboutSection() {
  const { t } = useTranslation(SHARED_NAMESPACE);
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-xs text-sm text-textSecondary">
      <h2 id={titleId}>{t('about.title')}</h2>
      <a href="https://www.themoviedb.org" className="self-start py-xs">
        <img src="/tmdb-logo.svg" width={108} height={14} alt={t('about.tmdbSite')} />
      </a>
      <p>{t('about.source')}</p>
      <p>{t('about.notice')}</p>
    </section>
  );
}
