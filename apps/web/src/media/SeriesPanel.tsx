import { useTranslation } from 'react-i18next';

import { seasonSections } from '@watchline/domain';
import { announce } from '../announce/announcements';
import { CascadeDialog } from './CascadeDialog';
import { RefusedChange } from './RefusedChange';
import { SeasonSection } from './SeasonSection';
import { firstOpenSeason, useSeasonFolds } from './seasonFolds';
import type { MediaPageState } from './useMediaPage';

export function SeriesPanel({ page }: { page: MediaPageState }) {
  const { t } = useTranslation();
  const { copy, progress, isLoading } = page.media;
  const sections = seasonSections(copy);
  const folds = useSeasonFolds(sections, firstOpenSeason(progress, sections));

  return (
    <section className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[22px] font-extrabold text-foreground">{t('series.seasons')}</h2>
        {sections.length > 1 ? (
          <button
            type="button"
            onClick={() => {
              announce(t(folds.allOpen ? 'series.allClosed' : 'series.allOpen'));
              folds.toggleAll();
            }}
            className="min-h-10 rounded-full border border-input px-4 text-sm font-semibold text-foreground hover:bg-accent"
          >
            {t(folds.allOpen ? 'series.closeAll' : 'series.openAll')}
          </button>
        ) : null}
      </div>
      <RefusedChange code={page.marksRefused} />
      {isLoading ? (
        <p role="status" className="text-muted-foreground">
          {t('series.episodesLoading')}
        </p>
      ) : sections.length === 0 ? (
        <p className="text-muted-foreground">{t('series.episodesMissing')}</p>
      ) : (
        <ul className="flex flex-col rounded-[30px] bg-card px-5 py-2 ring-1 ring-border ring-inset">
          {sections.map((season) => (
            <SeasonSection
              key={season.seasonNumber}
              season={season}
              open={folds.isOpen(season.seasonNumber)}
              onToggleOpen={() => folds.toggle(season.seasonNumber)}
              onUse={folds.keepAsTheyAre}
              page={page}
            />
          ))}
        </ul>
      )}
      <CascadeDialog page={page} />
    </section>
  );
}
