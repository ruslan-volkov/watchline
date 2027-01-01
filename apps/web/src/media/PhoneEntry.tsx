import { type Ref, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '#components/ui/dropdown-menu';
import { cn } from 'cn';
import { Icon } from '../icons/Icon';
import { CheckButton } from '../mark/CheckButton';
import type { MediaPageState } from './useMediaPage';

export function RateButton({ page }: { page: MediaPageState }) {
  const { t, i18n } = useTranslation();
  const value = page.media.entry?.rating ?? null;
  const rating = value === null ? null : new Intl.NumberFormat(i18n.language).format(value);
  return (
    <button
      type="button"
      aria-label={rating ? t('yourEntry.rated', { rating }) : undefined}
      onClick={page.openRating}
      className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border-2 border-input bg-card px-3.5 font-bold whitespace-nowrap text-foreground hover:bg-accent"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" strokeLinejoin="round">
        <path
          d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9z"
          strokeWidth="1.75"
          className={cn(rating ? 'fill-star stroke-star' : 'fill-transparent stroke-star-empty')}
        />
      </svg>
      {rating ?? t('yourEntry.rate')}
    </button>
  );
}

export function EntryMore({
  title,
  paused,
  onNotes,
  onPause,
  onRemove,
  ref,
}: {
  title: string;
  paused: boolean;
  onNotes: () => void;
  onPause: (() => void) | null;
  onRemove: () => void;
  ref: Ref<HTMLButtonElement>;
}) {
  const { t } = useTranslation();
  const picked = useRef<(() => void) | null>(null);
  const toNotes = useRef(false);
  const onceClosed = (act: () => void) => () => {
    picked.current = act;
  };
  return (
    <DropdownMenu
      onOpenChange={(open) => {
        if (open) toNotes.current = false;
      }}
      onOpenChangeComplete={(open) => {
        const act = picked.current;
        picked.current = null;
        if (!open) act?.();
      }}
    >
      <DropdownMenuTrigger
        ref={ref}
        aria-label={t('entryActions.more', { title })}
        className="grid size-10 shrink-0 place-items-center rounded-full border-2 border-input bg-card text-foreground hover:bg-accent"
      >
        <Icon name="more" />
      </DropdownMenuTrigger>
      <DropdownMenuContent finalFocus={() => !toNotes.current}>
        <DropdownMenuItem
          onClick={() => {
            toNotes.current = true;
            picked.current = onNotes;
          }}
        >
          <Icon name="notes" className="size-4" />
          {t('yourEntry.notes')}
        </DropdownMenuItem>
        {onPause ? (
          <DropdownMenuItem onClick={onceClosed(onPause)}>
            <Icon name={paused ? 'play' : 'pause'} className="size-4" />
            {paused ? t('entryActions.resume') : t('entryActions.pause')}
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem onClick={onceClosed(onRemove)}>
          <Icon name="remove" className="size-4 text-destructive" />
          {t('entryActions.remove')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function NextLine({ page }: { page: MediaPageState }) {
  const { t } = useTranslation();
  const { progress, entry } = page.media;
  if (!progress || progress.total === 0 || entry?.status === 'completed') return null;
  const next = progress.nextEpisode;
  if (!next) return <p className="font-bold text-foreground">{t('yourEntry.upToDate')}</p>;
  const { seasonNumber: season, episodeNumber: episode } = next;
  return (
    <div className="flex min-h-10 items-center gap-3">
      <p className="min-w-0 flex-1 leading-snug break-words text-muted-foreground">
        {t('yourEntry.next')}
        <b className="ml-1 text-foreground">
          {next.title
            ? t('yourEntry.episodeTitled', { season, episode, title: next.title })
            : t('yourEntry.episode', { season, episode })}
        </b>
      </p>
      {progress.isAired(next) ? (
        <CheckButton words={t('mark.episode', { season, episode })} onMark={page.markNext} />
      ) : (
        <span className="shrink-0 text-sm font-bold text-foreground">
          {next.airDate ? t('series.airs', { date: next.airDate }) : t('series.notDated')}
        </span>
      )}
    </div>
  );
}
