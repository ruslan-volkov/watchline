import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { seasonSections } from '@watchline/domain';
import { CascadeDialog } from './CascadeDialog';
import { RefusedChange } from './RefusedChange';
import { SeasonSection } from './SeasonSection';
import type { MediaPageState } from './useMediaPage';

export function SeriesPanel({ page }: { page: MediaPageState }) {
  const { t } = useTranslation();
  const { copy, progress, isLoading } = page.media;
  const sections = seasonSections(copy);
  const [opened, setOpened] = useState<Record<number, boolean>>({});

  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-[22px] font-extrabold text-foreground">{t('series.seasons')}</h2>
      <RefusedChange code={page.marksRefused} />
      {isLoading ? (
        <p role="status" className="text-muted-foreground">
          {t('series.episodesLoading')}
        </p>
      ) : sections.length === 0 ? (
        <p className="text-muted-foreground">{t('series.episodesMissing')}</p>
      ) : (
        <ul className="flex flex-col rounded-[30px] bg-card px-5 py-2 ring-1 ring-border ring-inset">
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
