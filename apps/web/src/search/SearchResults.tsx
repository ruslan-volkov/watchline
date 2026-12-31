import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { useAnalytics, useMediaSearch, useWatchEntries } from '@watchline/client';
import { useAnnouncement } from '../announce/useAnnouncement';
import { PageTitle } from '../standalone/StandalonePage';
import { TrendingPosters } from '../trending/TrendingPosters';
import { ResultRow } from './ResultRow';
import { trackedByMedia } from './resultLine';

function useSearchPerformed(query: string, results: readonly unknown[] | undefined) {
  const track = useAnalytics();
  const sent = useRef<string | null>(null);
  const q = query.trim();
  useEffect(() => {
    if (!q || !results || sent.current === q) return;
    sent.current = q;
    track('search_performed', { query_length: q.length, result_count: results.length });
  }, [q, results, track]);
}

function Results({ query }: { query: string }) {
  const { t } = useTranslation();
  const search = useMediaSearch(query);
  const { data: entries } = useWatchEntries();
  const tracked = trackedByMedia(entries);
  useSearchPerformed(query, search.data);

  useAnnouncement(
    search.isPending
      ? t('search.loading')
      : search.isError
        ? null
        : search.data.length === 0
          ? t('search.noResults')
          : t('search.found', { count: search.data.length }),
  );

  if (search.isPending) return <p className="text-muted-foreground">{t('search.loading')}</p>;
  if (search.isError) {
    return (
      <div role="alert" className="flex flex-col items-start gap-3">
        <p className="text-muted-foreground">{t('search.failed')}</p>
        <button
          type="button"
          onClick={() => void search.refetch()}
          className="min-h-10 rounded-full border-2 border-input px-4 font-semibold hover:bg-accent"
        >
          {t('search.retry')}
        </button>
      </div>
    );
  }
  if (search.data.length === 0) {
    return (
      <div>
        <p className="font-semibold">{t('search.noResults')}</p>
        <p className="text-muted-foreground">{t('search.noResultsHint')}</p>
      </div>
    );
  }
  return (
    <ul className="flex flex-col gap-2">
      {search.data.map((item) => (
        <ResultRow
          key={`${item.mediaType}-${item.tmdbId}`}
          item={item}
          tracked={tracked.get(item)}
        />
      ))}
    </ul>
  );
}

export function SearchResults({ query }: { query: string }) {
  const { t } = useTranslation();
  const showTrending = query.trim() === '';

  return (
    <main className="w-full py-5">
      <PageTitle className="mb-5">
        {showTrending ? t('search.trending') : t('search.results', { query })}
      </PageTitle>
      {showTrending ? (
        <TrendingPosters />
      ) : (
        <div className="max-w-3xl">
          <Results query={query} />
        </div>
      )}
    </main>
  );
}
