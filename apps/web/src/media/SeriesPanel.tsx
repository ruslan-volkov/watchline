import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { seasonSections, seriesProgressLine } from '@watchline/domain';
import { SHARED_NAMESPACE } from '@watchline/i18n';
import { CascadeDialog } from './CascadeDialog';
import { RefusedChange } from './RefusedChange';
import { SeasonSection } from './SeasonSection';
import type { MediaPageState } from './useMediaPage';

export function SeriesPanel({ page }: { page: MediaPageState }) {
  const { t } = useTranslation();
  const { t: shared } = useTranslation(SHARED_NAMESPACE);
  const { copy, progress, entry, isLoading } = page.media;
  const sections = seasonSections(copy);
  const [opened, setOpened] = useState<Record<number, boolean>>({});

  const line = progress && progress.total > 0 ? seriesProgressLine(progress) : null;

  return (
    <section className="flex flex-col gap-2">
      {entry && progress && line ? (
        <div className="flex flex-col gap-1">
          <div className="flex justify-between gap-3 text-sm font-semibold">
            <span className="text-muted-foreground">{shared(`progress.${line.kind}`, line)}</span>
            <span className="text-muted-foreground">{shared('progress.counts', line)}</span>
          </div>
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={progress.total}
            aria-valuenow={progress.watched}
            aria-label={shared('progress.counts', line)}
            className="h-1.5 overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full bg-primary"
              style={{ width: `${(progress.watched / progress.total) * 100}%` }}
            />
          </div>
        </div>
      ) : null}

      <h2 className="mt-2 text-lg font-bold">{t('series.seasons')}</h2>
      <RefusedChange code={page.marksRefused} />
      {isLoading ? (
        <p role="status" className="text-muted-foreground">
          {t('series.episodesLoading')}
        </p>
      ) : sections.length === 0 ? (
        <p className="text-muted-foreground">{t('series.episodesMissing')}</p>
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
