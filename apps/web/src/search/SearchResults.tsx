import { useTranslation } from 'react-i18next';

import { useMediaSearch, useTrending, useWatchEntries } from '@watchline/client';
import { ResultRow } from './ResultRow';
import { trackedByMedia } from './resultLine';

export function SearchResults({ query }: { query: string }) {
  const { t } = useTranslation();
  const showTrending = query.trim() === '';
  const search = useMediaSearch(query);
  const trending = useTrending();
  const shown = showTrending ? trending : search;
  const { data: entries } = useWatchEntries();
  const tracked = trackedByMedia(entries);

  return (
    <main className="mx-auto w-full max-w-3xl p-screenPadding">
      <h1 className="mb-2 text-lg font-bold">
        {showTrending ? t('search.trending') : t('search.results', { query })}
      </h1>
      {shown.isPending ? (
        <p role="status" className="text-muted-foreground">
          {t('search.loading')}
        </p>
      ) : shown.isError ? (
        <div role="alert" className="flex flex-col items-start gap-2">
          <p className="text-muted-foreground">{t('search.failed')}</p>
          <button
            type="button"
            onClick={() => void shown.refetch()}
            className="rounded border border-border px-3 py-2 font-semibold"
          >
            {t('search.retry')}
          </button>
        </div>
      ) : shown.data.length === 0 ? (
        <div>
          <p className="font-semibold">{t('search.noResults')}</p>
          <p className="text-muted-foreground">{t('search.noResultsHint')}</p>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {shown.data.map((item) => (
            <ResultRow
              key={`${item.mediaType}-${item.tmdbId}`}
              item={item}
              tracked={tracked.get(item)}
            />
          ))}
        </ul>
      )}
    </main>
  );
}
