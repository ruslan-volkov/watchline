import { Link, useParams } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

import { mediaParams } from '../media/mediaParams';

/** `/media/:type/:tmdbId`: a Media's details page. A placeholder until the Media details
 *  ticket builds it, so the results already open somewhere. */
export function MediaPage() {
  const { t } = useTranslation();
  const media = mediaParams(useParams({ from: '/signedIn/media/$type/$tmdbId' }));
  return (
    <main className="mx-auto w-full max-w-3xl p-screenPadding">
      <p className="mb-md text-textSecondary">
        {media ? t('media.comingSoon') : t('media.notFound')}
      </p>
      <Link to="/search" className="font-semibold text-accentInk">
        {t('media.back')}
      </Link>
    </main>
  );
}
