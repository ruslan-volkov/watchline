import { useTranslation } from 'react-i18next';

import type { LibraryCounters } from '@watchline/domain';

export function Counters({ counters }: { counters: LibraryCounters }) {
  const { t, i18n } = useTranslation();
  const { episodes, series, movies, averageRating } = counters;
  const average =
    averageRating === null
      ? t('library.noAverage')
      : t('library.average', {
          rating: new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 }).format(
            averageRating,
          ),
        });
  const parts = [
    t('library.episodes', { count: episodes }),
    t('library.series', { count: series }),
    t('library.movies', { count: movies }),
    average,
  ];
  return (
    <ul
      aria-label={t('library.counters')}
      className="mb-1 flex max-[599px]:order-last max-[599px]:mt-7 max-[599px]:mb-0 flex-wrap gap-x-2 font-accent text-muted-foreground italic"
    >
      {parts.map((part, index) => (
        <li key={part} className="flex gap-x-2">
          {index > 0 ? <span aria-hidden="true" className="before:content-['·']" /> : null}
          {part}
        </li>
      ))}
    </ul>
  );
}
