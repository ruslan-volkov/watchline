import { useTranslation } from 'react-i18next';

import type { CopyEpisode, CopySeason } from '@watchline/domain';
import { SHARED_NAMESPACE } from '@watchline/i18n';
import { episodeCheck, seasonCheck } from './marks';
import type { MediaPageState } from './useMediaPage';

/**
 * One Season of a Series, or its Specials under their shared title: its header, with how
 * many of its Aired Episodes are Marked and a check that Marks or Unmarks them all, and when
 * open its Episodes with their Air Dates.
 */
export function SeasonSection({
  season,
  open,
  onToggleOpen,
  page,
}: {
  season: CopySeason;
  open: boolean;
  onToggleOpen: () => void;
  page: MediaPageState;
}) {
  const { t } = useTranslation();
  const { t: shared } = useTranslation(SHARED_NAMESPACE);
  const { progress, isMarked } = page.media;
  const { aired, airedUnwatched } = progress?.season(season.seasonNumber) ?? {
    aired: [],
    airedUnwatched: [],
  };
  const watched = aired.length - airedUnwatched.length;
  const check = seasonCheck({ watched, aired: aired.length });
  const isAired = (episode: CopyEpisode) => progress?.isAired(episode) ?? false;
  const panelId = `season-${season.seasonNumber}`;
  const name = season.isSpecial ? shared('season.specials') : season.name;

  return (
    <li className="border-b border-border py-sm">
      <div className="flex items-center gap-sm">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggleOpen}
          className="flex min-w-0 flex-1 items-center gap-sm py-xs text-left"
        >
          <span aria-hidden="true" className="w-4 shrink-0 text-textMeta">
            {open ? '▾' : '▸'}
          </span>
          <span className="truncate font-bold text-textPrimary">{name}</span>
        </button>
        <span className="shrink-0 text-sm font-semibold text-textMeta">
          {shared('progress.counts', { watched, total: aired.length })}
        </span>
        {check.action ? (
          <input
            type="checkbox"
            checked={check.state === 'all'}
            ref={(box) => {
              if (box) box.indeterminate = check.state === 'some';
            }}
            onChange={() => {
              if (check.action) page.tapSeason(season.seasonNumber, check.action);
            }}
            aria-label={
              season.isSpecial
                ? t(check.action === 'mark' ? 'series.markSpecials' : 'series.unmarkSpecials')
                : t(check.action === 'mark' ? 'series.markSeason' : 'series.unmarkSeason', {
                    season: name,
                  })
            }
            className="size-5 shrink-0 accent-accent"
          />
        ) : null}
      </div>
      {open ? (
        <ul id={panelId} className="mt-xs flex flex-col">
          {season.episodes.map((episode) => {
            const box = episodeCheck({ marked: isMarked(episode), aired: isAired(episode) });
            const label = t('series.episode', {
              number: episode.episodeNumber,
              title: episode.title,
            });
            return (
              <li key={episode.episodeNumber}>
                <label
                  className={`flex items-center gap-sm rounded px-xs py-sm ${
                    box.enabled ? 'cursor-pointer hover:bg-surfaceAlt' : ''
                  }`}
                >
                  <span
                    className={`min-w-0 flex-1 break-words ${
                      box.state === 'unmarked' ? 'text-textPrimary' : 'text-textMeta'
                    }`}
                  >
                    {label}
                  </span>
                  <span className="shrink-0 text-xs text-textMeta">
                    {episode.airDate
                      ? t('series.airs', { date: episode.airDate })
                      : t('series.notDated')}
                  </span>
                  <input
                    type="checkbox"
                    checked={box.state === 'marked'}
                    disabled={!box.enabled}
                    onChange={() => page.tapEpisode(episode)}
                    className="size-5 shrink-0 accent-accent"
                  />
                </label>
              </li>
            );
          })}
        </ul>
      ) : null}
    </li>
  );
}
