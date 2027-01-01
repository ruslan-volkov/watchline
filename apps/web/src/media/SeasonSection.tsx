import { useTranslation } from 'react-i18next';

import type { CopyEpisode, CopySeason } from '@watchline/domain';
import { SHARED_NAMESPACE } from '@watchline/i18n';
import { RoundCheck } from '#components/ui/controls';
import { Icon } from '../icons/Icon';
import { episodeCheck, namedByNumber, seasonRow } from './marks';
import { Dot } from '../home/ProgressDots';
import type { MediaPageState } from './useMediaPage';

const MOST_DOTS = 30;

function EpisodeName({ episode }: { episode: CopyEpisode }) {
  return (
    <>
      {namedByNumber(episode) ? null : (
        <span className="w-7 shrink-0 font-bold text-muted-foreground tabular-nums">
          {episode.episodeNumber}
        </span>
      )}
      <span className="min-w-0 flex-1 break-words">{episode.title}</span>
    </>
  );
}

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
          <span className="flex min-w-0 flex-col gap-1.5 py-1.5">
            <span className="truncate font-bold text-foreground">{name}</span>
            {open && total <= MOST_DOTS ? (
              <span aria-hidden="true" className="flex flex-wrap gap-1">
                {season.episodes.map((episode) => (
                  <Dot key={episode.episodeNumber} on={isMarked(episode)} />
                ))}
              </span>
            ) : null}
          </span>
        </button>
        <span data-season-count className="shrink-0 text-sm font-semibold text-muted-foreground">
          {shared('progress.counts', { watched, total })}
        </span>
        {check.action ? (
          <RoundCheck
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
          />
        ) : (
          <span className="size-10 shrink-0" />
        )}
      </div>
      <ul
        id={panelId}
        hidden={!open}
        className={open ? 'mt-1 mb-1 flex flex-col border-t border-border pt-1' : ''}
      >
        {season.episodes.map((episode) => {
          const box = episodeCheck({ marked: isMarked(episode), aired: isAired(episode) });
          const date = episode.airDate
            ? t('series.airs', { date: episode.airDate })
            : t('series.notDated');
          const label = namedByNumber(episode)
            ? episode.title
            : t('series.episode', { number: episode.episodeNumber, title: episode.title });
          return (
            <li key={episode.episodeNumber}>
              {box.enabled ? (
                <label
                  htmlFor={`${panelId}-${episode.episodeNumber}`}
                  className="flex min-h-13 cursor-pointer items-center gap-2 rounded-2xl py-1 pl-2 hover:bg-accent"
                >
                  <span
                    className={`flex min-w-0 flex-1 flex-col ${
                      box.state === 'marked' ? 'text-muted-foreground' : 'text-foreground'
                    }`}
                  >
                    <span className="flex font-semibold">
                      <EpisodeName episode={episode} />
                    </span>
                    <span
                      className={`text-xs text-muted-foreground ${namedByNumber(episode) ? '' : 'pl-7'}`}
                    >
                      {date}
                    </span>
                  </span>
                  <RoundCheck
                    id={`${panelId}-${episode.episodeNumber}`}
                    checked={box.state === 'marked'}
                    onChange={() => {
                      onUse();
                      page.tapEpisode(episode);
                    }}
                    aria-label={`${label}, ${date}`}
                  />
                </label>
              ) : (
                <div className="flex min-h-10 items-center gap-2 py-1 pr-1.5 pl-2 text-muted-foreground">
                  <span className="flex min-w-0 flex-1">
                    <EpisodeName episode={episode} />
                  </span>
                  <span className="shrink-0 text-xs">{date}</span>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </li>
  );
}
