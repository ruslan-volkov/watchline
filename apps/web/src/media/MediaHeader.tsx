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
    <section className="flex flex-col gap-3 sm:flex-row sm:items-start">
      {details.posterPath ? (
        <img
          src={details.posterPath}
          alt=""
          className="aspect-[2/3] w-28 shrink-0 rounded-poster bg-surfaceAlt object-cover sm:w-40"
        />
      ) : (
        <div
          aria-hidden="true"
          className="aspect-[2/3] w-28 shrink-0 rounded-poster bg-surfaceAlt sm:w-40"
        />
      )}
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="text-2xl font-bold break-words text-textPrimary">{details.title}</h1>
        <p className="text-sm font-semibold text-textMeta">{facts}</p>
        {release ? (
          <p
            className={`text-sm font-semibold ${release.upcoming ? 'text-accentInk' : 'text-textSecondary'}`}
          >
            {shared(`release.${release.kind}`, release)}
          </p>
        ) : null}
        {genres.length > 0 ? (
          <ul className="flex flex-wrap gap-1">
            {genres.map((genre) => (
              <li
                key={genre}
                className="rounded-full bg-surfaceAlt px-2 py-1 text-xs font-semibold text-textSecondary"
              >
                {genre}
              </li>
            ))}
          </ul>
        ) : null}
        {details.overview ? (
          <p className="mt-2 leading-relaxed text-textSecondary">{details.overview}</p>
        ) : null}
      </div>
    </section>
  );
}
