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

/**
 * A Media's details page: what the Catalogue says about it in the User's Language, the
 * User's Watch Entry on it, and for a Series its Seasons and Episodes to Mark. With no
 * session it shows what the Catalogue says and the Statuses to Track it at, which makes
 * the person a Guest (ADR 0007).
 */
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

  if (!signedIn || firstTrack) {
    return (
      <div className="flex flex-col gap-lg">
        <MediaHeader details={details.data} seasonCount={details.data.seasonCount ?? 0} now={now} />
        <FirstTrack details={details.data} onTracking={setFirstTrack} />
      </div>
    );
  }
  return <YourEntryOn media={ref} details={details.data} now={now} />;
}

/** The details page of someone signed in, User or Guest: their Watch Entry on the Media,
 *  and for a Series its Seasons and Episodes to Mark, read from Watchline's copy. */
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
    <div className="flex flex-col gap-lg">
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
