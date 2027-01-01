import { useTranslation } from 'react-i18next';

import { type MediaDetails, releaseLine } from '@watchline/domain';
import { SHARED_NAMESPACE } from '@watchline/i18n';
import { type DetailsFacts, detailsFacts } from './detailsFacts';

function useFactsLine(facts: DetailsFacts): string {
  const { t } = useTranslation();
  const parts = [facts.kind === 'series' ? t('search.series') : t('search.movie')];
  if (facts.year) parts.push(facts.year);
  const { runtime } = facts;
  if (runtime) {
    if (runtime.hours === 0) parts.push(t('media.runtimeMinutes', runtime));
    else if (runtime.minutes === 0) parts.push(t('media.runtimeHours', runtime));
    else parts.push(t('media.runtime', runtime));
  }
  if (facts.seasons) parts.push(t('media.seasons', { count: facts.seasons }));
  return parts.join(' · ');
}

export function MediaHeader({
  details,
  seasonCount,
  now,
}: {
  details: MediaDetails;
  seasonCount: number;
  now: Date;
}) {
  const { t: shared } = useTranslation(SHARED_NAMESPACE);
  const facts = useFactsLine(detailsFacts(details, seasonCount));
  const release = releaseLine(details, now);
  const genres = (details.genres ?? []).slice(0, 3);

  return (
    <section className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] grid-rows-[auto_1fr] gap-x-4 gap-y-4 min-[600px]:gap-x-7">
      <MediaPoster details={details} />
      <div className="flex min-w-0 flex-col gap-2">
        <h1 className="text-[26px] leading-tight font-extrabold break-words text-foreground">
          {details.title}
        </h1>
        <p className="text-sm font-semibold text-muted-foreground">{facts}</p>
        {release ? (
          <p
            className={`text-sm font-semibold ${release.upcoming ? 'text-link' : 'text-muted-foreground'}`}
          >
            {shared(`release.${release.kind}`, release)}
          </p>
        ) : null}
        {genres.length > 0 ? (
          <ul className="flex flex-wrap gap-1">
            {genres.map((genre) => (
              <li
                key={genre}
                className="rounded-full bg-card px-3 py-1 text-sm font-semibold text-muted-foreground ring-1 ring-border ring-inset"
              >
                {genre}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      {details.overview ? (
        <p className="col-span-2 max-w-[62ch] text-[17px] leading-relaxed text-pretty text-muted-foreground min-[600px]:col-span-1 min-[600px]:col-start-2">
          {details.overview}
        </p>
      ) : null}
    </section>
  );
}

function MediaPoster({ details }: { details: MediaDetails }) {
  const className =
    'aspect-[2/3] w-28 self-start rounded-poster bg-muted object-cover min-[600px]:row-span-2 min-[600px]:w-37 min-[1100px]:w-45';
  return details.posterPath ? (
    <img src={details.posterPath} alt="" className={className} />
  ) : (
    <div aria-hidden="true" className={className} />
  );
}
