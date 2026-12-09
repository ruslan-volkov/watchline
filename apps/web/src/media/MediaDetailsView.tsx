import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useMediaDetails } from '@watchline/client';
import { numberedSeasons } from '@watchline/domain';
import { EntryPanel } from './EntryPanel';
import { MediaHeader } from './MediaHeader';
import type { MediaRef } from './mediaParams';
import { RatingDialog } from './RatingDialog';
import { SeriesPanel } from './SeriesPanel';
import { useMediaPage } from './useMediaPage';

/**
 * A Media's details page: what the Catalogue says about it in the User's Language, the
 * User's Watch Entry on it, and for a Series its Seasons and Episodes to Mark.
 */
export function MediaDetailsView({ media: ref }: { media: MediaRef }) {
  const { t } = useTranslation();
  const details = useMediaDetails(ref);
  const page = useMediaPage(ref);
  const [now] = useState(() => new Date());
  const { entry } = page.media;

  if (details.isPending) {
    return (
      <p role="status" className="text-textMeta">
        {t('common.loading')}
      </p>
    );
  }
  if (details.isError) {
    return (
      <div role="alert" className="flex flex-col items-start gap-sm">
        <p className="text-textSecondary">{t('media.failed')}</p>
        <button
          type="button"
          onClick={() => void details.refetch()}
          className="rounded border border-border px-md py-sm font-semibold"
        >
          {t('search.retry')}
        </button>
      </div>
    );
  }
  if (!details.data) return <MediaNotFound />;

  return (
    <div className="flex flex-col gap-lg">
      <MediaHeader
        details={details.data}
        seasonCount={numberedSeasons(page.media.copy).length}
        now={now}
      />
      <EntryPanel page={page} />
      {ref.mediaType === 'tv' ? <SeriesPanel page={page} /> : null}
      {page.rating && entry ? (
        <RatingDialog
          key={page.rating.entryId}
          open
          title={details.data.title}
          initialRating={entry.rating}
          initialNotes={entry.notes}
          onSave={page.rate}
          onClose={page.closeRating}
        />
      ) : null}
    </div>
  );
}

/** A Media address the Catalogue doesn't know. */
export function MediaNotFound() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-start gap-sm">
      <h1 className="text-lg font-bold">{t('media.notFound')}</h1>
      <p className="text-textSecondary">{t('media.notFoundHint')}</p>
      <Link to="/search" className="font-semibold text-accentInk">
        {t('media.back')}
      </Link>
    </div>
  );
}
