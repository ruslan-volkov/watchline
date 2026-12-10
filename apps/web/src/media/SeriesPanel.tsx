import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { seasonSections, seriesProgressLine } from '@watchline/domain';
import { SHARED_NAMESPACE } from '@watchline/i18n';
import { CascadeDialog } from './CascadeDialog';
import { RefusedChange } from './RefusedChange';
import { SeasonSection } from './SeasonSection';
import type { MediaPageState } from './useMediaPage';

/**
 * A Series' Progress, with its Next Episode or up to date, and its Seasons and Episodes
 * from the Catalogue copy, then its Specials. The Season holding the Next Episode opens first.
 */
export function SeriesPanel({ page }: { page: MediaPageState }) {
  const { t } = useTranslation();
  const { t: shared } = useTranslation(SHARED_NAMESPACE);
  const { copy, progress, entry, isLoading } = page.media;
  const sections = seasonSections(copy);
  // A click on a Season's header overrides whether it opens at first. The Specials never
  // hold the Next Episode, so they start closed.
  const [opened, setOpened] = useState<Record<number, boolean>>({});

  const line = progress && progress.total > 0 ? seriesProgressLine(progress) : null;

  return (
    <section className="flex flex-col gap-sm">
      {entry && progress && line ? (
        <div className="flex flex-col gap-xs">
          <div className="flex justify-between gap-md text-sm font-semibold">
            <span className="text-textSecondary">{shared(`progress.${line.kind}`, line)}</span>
            <span className="text-textMeta">{shared('progress.counts', line)}</span>
          </div>
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={progress.total}
            aria-valuenow={progress.watched}
            aria-label={shared('progress.counts', line)}
            className="h-1.5 overflow-hidden rounded-full bg-surfaceAlt"
          >
            <div
              className="h-full bg-accent"
              style={{ width: `${(progress.watched / progress.total) * 100}%` }}
            />
          </div>
        </div>
      ) : null}

      <h2 className="mt-sm text-lg font-bold">{t('series.seasons')}</h2>
      <RefusedChange code={page.marksRefused} />
      {isLoading ? (
        <p role="status" className="text-textMeta">
          {t('series.episodesLoading')}
        </p>
      ) : sections.length === 0 ? (
        <p className="text-textMeta">{t('series.episodesMissing')}</p>
      ) : (
        <ul className="flex flex-col">
          {sections.map((season) => {
            const open =
              opened[season.seasonNumber] ??
              (!season.isSpecial && season.seasonNumber === progress?.defaultSeason);
            return (
              <SeasonSection
                key={season.seasonNumber}
                season={season}
                open={open}
                onToggleOpen={() => setOpened((was) => ({ ...was, [season.seasonNumber]: !open }))}
                page={page}
              />
            );
          })}
        </ul>
      )}
      <CascadeDialog page={page} />
    </section>
  );
}
