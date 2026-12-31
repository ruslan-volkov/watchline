import { Link } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useMediaDetails, useNow, useSession } from '@watchline/client';
import { type MediaDetails, numberedSeasons } from '@watchline/domain';
import { FirstTrack } from './FirstTrack';
import { MediaHeader, MediaPoster } from './MediaHeader';
import type { MediaRef } from './mediaParams';
import { MoreLikeThis } from './MoreLikeThis';
import { RatingDialog } from './RatingDialog';
import { SeriesPanel } from './SeriesPanel';
import { useMediaPage } from './useMediaPage';
import { YourEntry } from './YourEntry';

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
      <MediaLayout
        details={details.data}
        header={
          <MediaHeader
            details={details.data}
            seasonCount={details.data.seasonCount ?? 0}
            now={now}
          />
        }
        entry={<FirstTrack details={details.data} onTracking={setFirstTrack} />}
      >
        <MoreLikeThis media={ref} />
      </MediaLayout>
    );
  }
  return <YourEntryOn media={ref} details={details.data} now={now} />;
}

function MediaLayout({
  details,
  header,
  entry,
  children,
}: {
  details: MediaDetails;
  header: ReactNode;
  entry: ReactNode;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div className="grid items-start gap-5 min-[900px]:grid-cols-[304px_minmax(0,1fr)] min-[900px]:gap-x-10 min-[900px]:gap-y-8 min-[1100px]:grid-cols-[344px_minmax(0,1fr)] min-[1100px]:gap-x-12">
      <div className="min-w-0 min-[900px]:col-start-2 min-[900px]:row-start-1 min-[900px]:pt-2">
        {header}
      </div>
      <aside
        aria-label={t('yourEntry.heading')}
        className="flex flex-col gap-4 rounded-[34px] bg-card p-5 ring-1 ring-border ring-inset min-[900px]:sticky min-[900px]:top-(--nav-top) min-[900px]:col-start-1 min-[900px]:row-span-2 min-[900px]:row-start-1 min-[900px]:max-h-[calc(100dvh-var(--nav-top)-1rem)] min-[900px]:overflow-y-auto min-[900px]:overscroll-contain min-[900px]:rounded-[38px] min-[900px]:px-5.5 min-[900px]:pt-6"
      >
        <div className="flex min-[900px]:justify-center">
          <MediaPoster details={details} />
        </div>
        {entry}
      </aside>
      <div className="flex min-w-0 flex-col gap-8 empty:hidden min-[900px]:col-start-2 min-[900px]:row-start-2">
        {children}
      </div>
    </div>
  );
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
  const page = useMediaPage(ref, details.title);
  const { entry } = page.media;
  return (
    <MediaLayout
      details={details}
      header={
        <MediaHeader
          details={details}
          seasonCount={numberedSeasons(page.media.copy).length}
          now={now}
        />
      }
      entry={<YourEntry page={page} title={details.title} />}
    >
      {ref.mediaType === 'tv' ? <SeriesPanel page={page} /> : null}
      <MoreLikeThis media={ref} />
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
    </MediaLayout>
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
