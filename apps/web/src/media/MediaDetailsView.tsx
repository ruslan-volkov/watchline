import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useMediaDetails, useNow, useSession } from '@watchline/client';
import { type MediaDetails, numberedSeasons } from '@watchline/domain';
import { EntryPanel } from './EntryPanel';
import { FirstTrack } from './FirstTrack';
import { MediaHeader } from './MediaHeader';
import type { MediaRef } from './mediaParams';
import { RatingDialog } from './RatingDialog';
import { SeriesPanel } from './SeriesPanel';
import { useMediaPage } from './useMediaPage';

export function MediaDetailsView({ media: ref }: { media: MediaRef }) {
  const { t } = useTranslation();
  const details = useMediaDetails(ref);
  const signedIn = useSession() !== null;
  const now = useNow();
  // The first Track makes the person a Guest before it writes their Watch Entry: its Statuses
  // stay until it settles, so the picked one doesn't blink off as the session arrives.
  const [firstTrack, setFirstTrack] = useState(false);

  if (details.isPending) {
    return (
      <p role="status" className="text-muted-foreground">
        {t('common.loading')}
      </p>
    );
  }
  if (details.isError) {
    return (
      <div role="alert" className="flex flex-col items-start gap-2">
        <p className="text-muted-foreground">{t('media.failed')}</p>
        <button
          type="button"
          onClick={() => void details.refetch()}
          className="rounded border border-border px-3 py-2 font-semibold"
        >
          {t('search.retry')}
        </button>
      </div>
    );
  }
  if (!details.data) return <MediaNotFound />;

  if (!signedIn || firstTrack) {
    return (
      <div className="flex flex-col gap-5">
        <MediaHeader details={details.data} seasonCount={details.data.seasonCount ?? 0} now={now} />
        <FirstTrack details={details.data} onTracking={setFirstTrack} />
      </div>
    );
  }
  return <YourEntryOn media={ref} details={details.data} now={now} />;
}

function YourEntryOn({
  media: ref,
  details,
  now,
}: {
  media: MediaRef;
  details: MediaDetails;
  now: Date;
}) {
  const page = useMediaPage(ref);
  const { entry } = page.media;
  return (
    <div className="flex flex-col gap-5">
      <MediaHeader
        details={details}
        seasonCount={numberedSeasons(page.media.copy).length}
        now={now}
      />
      <EntryPanel page={page} />
      {ref.mediaType === 'tv' ? <SeriesPanel page={page} /> : null}
      {page.rating && entry ? (
        <RatingDialog
          key={page.rating.entryId}
          open
          title={details.title}
          initialRating={entry.rating}
          initialNotes={entry.notes}
          onSave={page.rate}
          onClose={page.closeRating}
        />
      ) : null}
    </div>
  );
}

export function MediaNotFound() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-start gap-2">
      <h1 className="text-lg font-bold">{t('media.notFound')}</h1>
      <p className="text-muted-foreground">{t('media.notFoundHint')}</p>
      <Link to="/search" className="font-semibold text-link">
        {t('media.back')}
      </Link>
    </div>
  );
}
