import { useTranslation } from 'react-i18next';

import { useTrending, useWatchEntries } from '@watchline/client';
import type { MediaSummary } from '@watchline/domain';
import { useAnnouncement } from '../announce/useAnnouncement';
import { MediaLink } from '../media/MediaLink';
import { releaseYear, type TrackedMedia, trackedByMedia } from '../search/resultLine';
import { TitleStatus } from '../status/TitleStatus';

const SKELETON_TILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const gridClasses =
  'grid grid-cols-[repeat(auto-fill,minmax(176px,1fr))] gap-x-5 gap-y-7 max-[599px]:grid-cols-2 max-[599px]:gap-x-3 max-[599px]:gap-y-6';

function Skeleton() {
  return (
    <ul aria-hidden="true" className={gridClasses}>
      {SKELETON_TILES.map((tile) => (
        <li key={tile} data-skeleton="" className="flex flex-col gap-2">
          <div className="aspect-[2/3] w-full animate-pulse rounded-[26px] bg-muted" />
          <div className="h-4 w-3/4 animate-pulse rounded-full bg-muted" />
          <div className="h-3 w-1/2 animate-pulse rounded-full bg-muted" />
          <div className="h-10 w-full animate-pulse rounded-full bg-muted" />
        </li>
      ))}
    </ul>
  );
}

function Tile({
  item,
  rank,
  tracked,
}: {
  item: MediaSummary;
  rank: number;
  tracked: TrackedMedia | undefined;
}) {
  const { t } = useTranslation();
  const year = releaseYear(item.releaseDate);
  const kind = item.mediaType === 'tv' ? t('search.series') : t('search.movie');
  return (
    <li className="flex min-w-0 flex-col gap-1">
      <MediaLink
        media={item}
        source="trending"
        className="group flex flex-col gap-1 rounded-[26px]"
      >
        <span className="relative block">
          {item.posterPath ? (
            <img
              src={item.posterPath}
              alt=""
              loading="lazy"
              className="aspect-[2/3] w-full rounded-[26px] bg-muted object-cover"
            />
          ) : (
            <span
              aria-hidden="true"
              className="flex aspect-[2/3] w-full items-center justify-center rounded-[26px] bg-muted p-4 text-center font-heading text-lg font-extrabold text-muted-foreground"
            >
              {item.title}
            </span>
          )}
          <span
            aria-hidden="true"
            className="absolute top-2.5 left-2.5 grid size-9 place-items-center rounded-full bg-foreground font-heading font-black text-background"
          >
            {rank}
          </span>
        </span>
        <span className="mt-1 truncate font-bold text-foreground group-hover:underline group-hover:decoration-2 group-hover:underline-offset-3">
          {item.title}
        </span>
      </MediaLink>
      <p className="mb-1 truncate text-sm text-muted-foreground">
        {year ? `${kind} · ${year}` : kind}
      </p>
      <TitleStatus
        item={item}
        tracked={tracked}
        surface="trending"
        addLabel={t('search.addToLists')}
        wide
      />
    </li>
  );
}

export function TrendingPosters() {
  const { t } = useTranslation();
  const trending = useTrending();
  const { data: entries } = useWatchEntries();
  const tracked = trackedByMedia(entries);

  useAnnouncement(
    trending.isPending
      ? t('search.trendingLoading')
      : trending.isError
        ? null
        : trending.data.length === 0
          ? t('search.trendingEmpty')
          : t('search.trendingFound', { count: trending.data.length }),
  );

  if (trending.isPending) return <Skeleton />;
  if (trending.isError) {
    return (
      <div role="alert" className="flex flex-col items-start gap-3">
        <p className="text-muted-foreground">{t('search.trendingFailed')}</p>
        <button
          type="button"
          onClick={() => void trending.refetch()}
          className="min-h-10 rounded-full border-2 border-input px-4 font-semibold hover:bg-accent"
        >
          {t('search.retry')}
        </button>
      </div>
    );
  }
  if (trending.data.length === 0) {
    return (
      <div>
        <p className="font-semibold">{t('search.trendingEmpty')}</p>
        <p className="text-muted-foreground">{t('search.trendingEmptyHint')}</p>
      </div>
    );
  }
  return (
    <ol className={gridClasses}>
      {trending.data.map((item, n) => (
        <Tile
          key={`${item.mediaType}-${item.tmdbId}`}
          item={item}
          rank={n + 1}
          tracked={tracked.get(item)}
        />
      ))}
    </ol>
  );
}
