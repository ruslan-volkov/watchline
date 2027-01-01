import { useTranslation } from 'react-i18next';

import type { MediaSummary } from '@watchline/domain';
import { MediaLink } from '../media/MediaLink';
import { TitleStatus } from '../status/TitleStatus';
import { releaseYear, type TrackedMedia } from './resultLine';
import { RESULT_ATTRIBUTE } from './useSearchKeyboard';

export function ResultRow({
  item,
  tracked,
}: {
  item: MediaSummary;
  tracked: TrackedMedia | undefined;
}) {
  const { t } = useTranslation();
  const year = releaseYear(item.releaseDate);
  const kind = item.mediaType === 'tv' ? t('search.series') : t('search.movie');

  return (
    <li className="flex min-h-18 flex-wrap items-center gap-x-3 gap-y-2 rounded-[36px] bg-card py-1.5 pr-2.5 pl-5 ring-1 ring-border ring-inset hover:ring-2 hover:ring-input max-[599px]:rounded-[30px] max-[599px]:pl-3">
      <MediaLink
        media={item}
        source="search"
        attributes={{ [RESULT_ATTRIBUTE]: '' }}
        className="group flex min-w-0 flex-1 basis-48 items-center gap-3.5 rounded-2xl"
      >
        {item.posterPath ? (
          <img
            src={item.posterPath}
            alt=""
            loading="lazy"
            className="h-15 w-10 shrink-0 rounded-poster bg-muted object-cover"
          />
        ) : (
          <div aria-hidden="true" className="h-15 w-10 shrink-0 rounded-poster bg-muted" />
        )}
        <div className="min-w-0">
          <p className="truncate font-bold text-foreground group-hover:underline group-hover:decoration-2 group-hover:underline-offset-3">
            {item.title}
          </p>
          <p className="truncate text-sm text-muted-foreground">
            {year ? `${kind} · ${year}` : kind}
          </p>
        </div>
      </MediaLink>
      <TitleStatus item={item} tracked={tracked} surface="search" removable />
    </li>
  );
}
