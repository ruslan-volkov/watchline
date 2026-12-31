import { useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';

import { useSimilarMedia, useWatchEntries } from '@watchline/client';
import { type MediaSummary, similarMedia } from '@watchline/domain';
import { SHARED_NAMESPACE } from '@watchline/i18n';
import { releaseYear, type TrackedMedia, trackedByMedia } from '../search/resultLine';
import { MediaLink } from './MediaLink';
import type { MediaRef } from './mediaParams';

const SHOWN_FIRST = 5;

export function MoreLikeThis({ media }: { media: MediaRef }) {
  const { t } = useTranslation();
  const similar = useSimilarMedia(media);
  const entries = useWatchEntries();
  const tracked = trackedByMedia(entries.data);
  const [ordered, setOrdered] = useState<MediaSummary[] | null>(null);
  const [all, setAll] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  const headingId = useId();

  if (ordered === null && similar.data && !entries.isLoading) {
    setOrdered(similarMedia(similar.data, (ref) => tracked.get(ref) !== undefined));
  }
  if (!ordered || ordered.length === 0) return null;

  const shown = all ? ordered : ordered.slice(0, SHOWN_FIRST);
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4">
      <h2 id={headingId} className="text-[22px] font-extrabold text-foreground">
        {t('media.similar')}
      </h2>
      <ul
        ref={list}
        className="grid grid-cols-3 gap-x-3 gap-y-5 min-[600px]:grid-cols-5 min-[600px]:gap-x-4"
      >
        {shown.map((item) => (
          <Tile key={`${item.mediaType}-${item.tmdbId}`} item={item} tracked={tracked.get(item)} />
        ))}
      </ul>
      {!all && ordered.length > SHOWN_FIRST ? (
        <button
          type="button"
          onClick={() => {
            flushSync(() => setAll(true));
            list.current?.querySelectorAll('a')[SHOWN_FIRST]?.focus();
          }}
          className="min-h-10 self-start rounded-full border border-input px-4 text-sm font-semibold text-foreground hover:bg-accent"
        >
          {t('media.similarShowMore')}
        </button>
      ) : null}
    </section>
  );
}

function Tile({ item, tracked }: { item: MediaSummary; tracked: TrackedMedia | undefined }) {
  const { t } = useTranslation();
  const { t: shared } = useTranslation(SHARED_NAMESPACE);
  const kind = item.mediaType === 'tv' ? t('search.series') : t('search.movie');
  const year = releaseYear(item.releaseDate);
  const note = tracked ? shared(`status.${tracked.status}`) : year ? `${kind} · ${year}` : kind;
  return (
    <li className="min-w-0">
      <MediaLink
        media={item}
        source="similar_media"
        aria-label={`${item.title}, ${note}`}
        className="group flex flex-col gap-1 rounded-[22px]"
      >
        {item.posterPath ? (
          <img
            src={item.posterPath}
            alt=""
            loading="lazy"
            className="mb-1 aspect-[2/3] w-full rounded-[20px] bg-muted object-cover ring-1 ring-border ring-inset"
          />
        ) : (
          <span
            aria-hidden="true"
            className="mb-1 flex aspect-[2/3] w-full items-center justify-center rounded-[20px] bg-muted p-2 text-center font-heading text-sm font-extrabold break-words text-muted-foreground"
          >
            {item.title}
          </span>
        )}
        <span
          data-title=""
          className="truncate font-bold text-foreground group-hover:underline group-hover:decoration-2 group-hover:underline-offset-3"
        >
          {item.title}
        </span>
        <span data-note="" className="truncate text-sm font-semibold text-muted-foreground">
          {note}
        </span>
      </MediaLink>
    </li>
  );
}
