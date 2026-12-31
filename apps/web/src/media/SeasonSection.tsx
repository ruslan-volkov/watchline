import { useTranslation } from 'react-i18next';

import type { CopyEpisode, CopySeason } from '@watchline/domain';
import { SHARED_NAMESPACE } from '@watchline/i18n';
import { Icon } from '../icons/Icon';
import { episodeCheck, seasonRow } from './marks';
import type { MediaPageState } from './useMediaPage';

export function SeasonSection({
  season,
  open,
  onToggleOpen,
  onUse,
  page,
}: {
  season: CopySeason;
  open: boolean;
  onToggleOpen: () => void;
  onUse: () => void;
  page: MediaPageState;
}) {
  const { t } = useTranslation();
  const { t: shared } = useTranslation(SHARED_NAMESPACE);
  const { progress, isMarked } = page.media;
  const isAired = (episode: CopyEpisode) => progress?.isAired(episode) ?? false;
  const { watched, total, check } = seasonRow(season.episodes, { isMarked, isAired });
  const panelId = `season-${season.seasonNumber}`;
  const name = season.isSpecial ? shared('season.specials') : season.name;

  return (
    <li className="border-b border-border py-1 last:border-b-0">
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggleOpen}
          className="flex min-h-10 min-w-0 flex-1 items-center gap-2 text-left"
        >
          <span className={`text-muted-foreground transition-transform ${open ? 'rotate-90' : ''}`}>
            <Icon name="right" className="size-4" />
          </span>
          <span className="truncate font-bold text-foreground">{name}</span>
        </button>
        <span data-season-count className="shrink-0 text-sm font-semibold text-muted-foreground">
          {shared('progress.counts', { watched, total })}
        </span>
        {check.action ? (
          <label className="flex size-10 shrink-0 cursor-pointer items-center justify-center">
            <input
              type="checkbox"
              checked={check.state === 'all'}
              ref={(box) => {
                if (box) box.indeterminate = check.state === 'some';
              }}
              onChange={() => {
                onUse();
                if (check.action) page.tapSeason(season.seasonNumber, check.action);
              }}
              aria-label={
                season.isSpecial
                  ? t(check.action === 'mark' ? 'series.markSpecials' : 'series.unmarkSpecials')
                  : t(check.action === 'mark' ? 'series.markSeason' : 'series.unmarkSeason', {
                      season: name,
                    })
              }
              className="size-5 accent-primary"
            />
          </label>
        ) : null}
      </div>
      <ul id={panelId} hidden={!open} className="mb-1 flex flex-col">
        {season.episodes.map((episode) => {
          const box = episodeCheck({ marked: isMarked(episode), aired: isAired(episode) });
          const label = t('series.episode', {
            number: episode.episodeNumber,
            title: episode.title,
          });
          return (
            <li key={episode.episodeNumber}>
              <label
                className={`flex min-h-10 items-center gap-2 rounded px-1 py-1.5 ${
                  box.enabled ? 'cursor-pointer hover:bg-accent' : ''
                }`}
              >
                <span
                  className={`min-w-0 flex-1 break-words ${
                    box.state === 'unmarked' ? 'text-foreground' : 'text-muted-foreground'
                  }`}
                >
                  {label}
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {episode.airDate
                    ? t('series.airs', { date: episode.airDate })
                    : t('series.notDated')}
                </span>
                <input
                  type="checkbox"
                  checked={box.state === 'marked'}
                  disabled={!box.enabled}
                  onChange={() => {
                    onUse();
                    page.tapEpisode(episode);
                  }}
                  className="size-5 shrink-0 accent-primary"
                />
              </label>
            </li>
          );
        })}
      </ul>
    </li>
  );
}
