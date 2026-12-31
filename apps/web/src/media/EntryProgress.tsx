import { cn } from 'cn';
import { useTranslation } from 'react-i18next';

import { Button } from '#components/ui/button';
import type { MediaPageState } from './useMediaPage';

const MOST_DOTS = 60;

export function EntryProgress({ page }: { page: MediaPageState }) {
  const { t } = useTranslation();
  const { progress } = page.media;
  if (!progress || progress.total === 0) return null;
  const { watched, total } = progress;
  return (
    <div className="flex flex-col items-start gap-2">
      <p className="font-semibold text-muted-foreground">
        <b className="mr-1 font-heading text-[34px] leading-[0.9] font-black tracking-tight text-foreground">
          {watched}
        </b>
        {t('yourEntry.ofEpisodes', { count: total })}
      </p>
      <span
        role="img"
        aria-label={t('home.seriesProgress', { watched, total })}
        className="flex w-full flex-wrap gap-1"
      >
        {total <= MOST_DOTS ? (
          Array.from({ length: total }, (_, index) => index).map((index) => (
            <i
              key={index}
              className={cn(
                'block size-2 rounded-full',
                index < watched ? 'bg-fade-out' : 'ring-[1.5px] ring-input ring-inset',
              )}
            />
          ))
        ) : (
          <span className="block h-2 w-full overflow-hidden rounded-full ring-[1.5px] ring-input ring-inset">
            <span
              className="block h-full rounded-full bg-fade-out"
              style={{ width: `${(watched / total) * 100}%` }}
            />
          </span>
        )}
      </span>
    </div>
  );
}

export function EntryNext({ page }: { page: MediaPageState }) {
  const { t } = useTranslation();
  const { progress, entry } = page.media;
  if (!progress || progress.total === 0 || entry?.status === 'completed') return null;
  const next = progress.nextEpisode;
  if (!next) {
    return (
      <p className="rounded-3xl bg-accent px-4 py-3 font-bold text-foreground">
        {t('yourEntry.upToDate')}
      </p>
    );
  }
  const { seasonNumber: season, episodeNumber: episode } = next;
  return (
    <div className="flex flex-col gap-1 rounded-3xl bg-accent px-4 pt-3.5 pb-4">
      <p className="flex justify-between gap-3 text-sm font-semibold text-muted-foreground">
        {t('yourEntry.nextEpisode')}
        <span className="font-extrabold text-foreground">
          {next.airDate ? t('series.airs', { date: next.airDate }) : t('series.notDated')}
        </span>
      </p>
      <p className="font-heading text-lg leading-tight font-extrabold break-words text-foreground">
        {next.title
          ? t('yourEntry.episodeTitled', { season, episode, title: next.title })
          : t('yourEntry.episode', { season, episode })}
      </p>
      {progress.isAired(next) ? (
        <Button className="mt-2.5 w-full" onClick={page.markNext}>
          {t('mark.episode', { season, episode })}
        </Button>
      ) : null}
    </div>
  );
}
