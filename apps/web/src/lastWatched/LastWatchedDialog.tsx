import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '#components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '#components/ui/dialog';
import { type EntryChange, type MarkResult, useMarkFlow, useMedia } from '@watchline/client';
import {
  type CopyEpisode,
  type CopySeason,
  EntryError,
  type EntryErrorCode,
  entryErrorCode,
  isUpTo,
  justCompleted,
  numberedSeasons,
} from '@watchline/domain';
import { RatingDialog } from '../media/RatingDialog';
import { RefusedChange } from '../media/RefusedChange';
import { toasts } from '../toast/appToasts';
import type { LastWatchedQuestion } from './lastWatched';

const sameEpisode = (a: CopyEpisode | null, b: CopyEpisode) =>
  a?.seasonNumber === b.seasonNumber && a.episodeNumber === b.episodeNumber;

const SHEET =
  'max-w-[640px] gap-4 max-[899px]:top-auto max-[899px]:bottom-0 max-[899px]:left-0 max-[899px]:max-h-[88dvh] max-[899px]:w-full max-[899px]:max-w-none max-[899px]:translate-x-0 max-[899px]:translate-y-0 max-[899px]:rounded-b-none max-[899px]:border-b-0';

export function LastWatchedDialog({
  question,
  onClose,
}: {
  question: LastWatchedQuestion;
  onClose: () => void;
}) {
  const media = useMedia({ mediaType: 'tv', tmdbId: question.tmdbId });
  const marking = useMarkFlow(media);
  const [completed, setCompleted] = useState<{ change: EntryChange; toast: () => void } | null>(
    null,
  );
  const lastAired = media.progress?.lastAired ?? null;
  const nothingToAsk = !media.isLoading && lastAired === null;

  useEffect(() => {
    if (nothingToAsk && !completed) onClose();
  }, [nothingToAsk, completed, onClose]);

  const marked = (result: MarkResult) => {
    const toast = () =>
      toasts.cascaded(result.episodes.length, () => {
        result.undo().catch(toasts.undoFailed);
      });
    if (justCompleted(result.change)) setCompleted({ change: result.change, toast });
    else {
      onClose();
      toast();
    }
  };

  if (completed) {
    const finish = () => {
      onClose();
      completed.toast();
    };
    return (
      <RatingDialog
        open
        title={question.title}
        initialRating={media.entry?.rating ?? completed.change.entry.rating}
        initialNotes={media.entry?.notes ?? null}
        onSave={(rating, notes) => media.rate(rating, notes).then(finish, () => undefined)}
        onClose={finish}
      />
    );
  }

  if (!media.progress || !lastAired) return null;

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className={SHEET}>
        <Picker
          title={question.title}
          seasons={numberedSeasons(media.copy).filter((s) => s.episodes.length > 0)}
          isAired={media.progress.isAired}
          lastAired={lastAired}
          mark={(episode) => marking.mark(episode, { withEarlier: true })}
          onMarked={marked}
        />
      </DialogContent>
    </Dialog>
  );
}

function Picker({
  title,
  seasons,
  isAired,
  lastAired,
  mark,
  onMarked,
}: {
  title: string;
  seasons: CopySeason[];
  isAired: (episode: CopyEpisode) => boolean;
  lastAired: CopyEpisode;
  mark: (episode: CopyEpisode) => Promise<MarkResult>;
  onMarked: (result: MarkResult) => void;
}) {
  const { t } = useTranslation();
  const [openSeason, setOpenSeason] = useState<number | null>(null);
  const [picked, setPicked] = useState<CopyEpisode | null>(null);
  const [saving, setSaving] = useState(false);
  const [refused, setRefused] = useState<EntryErrorCode | null>(null);
  const sending = useRef(false);
  const season = seasons.find((s) => s.seasonNumber === openSeason) ?? seasons[0];

  const markUpTo = async (episode: CopyEpisode) => {
    if (sending.current) return;
    sending.current = true;
    setSaving(true);
    setRefused(null);
    try {
      onMarked(await mark(episode));
    } catch (error) {
      if (error instanceof EntryError) setRefused(entryErrorCode(error));
    }
    sending.current = false;
    setSaving(false);
  };

  return (
    <>
      <div className="flex items-start gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <DialogTitle>{t('lastWatched.question')}</DialogTitle>
          <DialogDescription className="truncate">{title}</DialogDescription>
        </div>
        <DialogClose
          aria-label={t('lastWatched.close')}
          className="-mt-2 -mr-2 flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4" fill="none">
            <path
              d="M4 4l8 8M12 4l-8 8"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </DialogClose>
      </div>
      <div className="flex min-h-0 gap-4 max-[899px]:flex-col">
        {seasons.length > 1 ? (
          <fieldset
            aria-label={t('lastWatched.seasons')}
            className="m-0 flex min-w-0 shrink-0 border-0 p-0 gap-1 min-[900px]:max-h-[420px] min-[900px]:w-36 min-[900px]:flex-col min-[900px]:overflow-y-auto max-[899px]:-mx-1 max-[899px]:overflow-x-auto max-[899px]:px-1 max-[899px]:pb-1"
          >
            {seasons.map((s) => {
              const selected = s === season;
              return (
                <button
                  key={s.seasonNumber}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setOpenSeason(s.seasonNumber)}
                  className={`flex min-h-10 shrink-0 items-center rounded-full px-4 text-left text-sm font-bold whitespace-nowrap ${
                    selected
                      ? 'bg-foreground text-background'
                      : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                  }`}
                >
                  {s.name}
                </button>
              );
            })}
          </fieldset>
        ) : null}
        <ul
          aria-label={season?.name}
          className="flex min-h-0 min-w-0 flex-1 flex-col gap-1 overflow-y-auto min-[900px]:max-h-[420px] max-[899px]:max-h-[42dvh]"
        >
          {season?.episodes.map((episode) => {
            const aired = isAired(episode);
            const included = aired && picked !== null && isUpTo(episode, picked);
            return (
              <li key={episode.episodeNumber}>
                <EpisodeChoice
                  episode={episode}
                  aired={aired}
                  included={included}
                  picked={sameEpisode(picked, episode)}
                  disabled={!aired || saving}
                  onPick={() => setPicked(episode)}
                />
              </li>
            );
          })}
        </ul>
      </div>
      <RefusedChange code={refused} />
      <div className="flex items-center gap-2 max-[899px]:flex-col-reverse max-[899px]:items-stretch">
        <DialogClose
          render={<Button variant="ghost" />}
          className="text-muted-foreground min-[900px]:mr-auto"
        >
          {t('lastWatched.later')}
        </DialogClose>
        <Button variant="outline" disabled={saving} onClick={() => void markUpTo(lastAired)}>
          {t('lastWatched.caughtUp')}
        </Button>
        <Button disabled={!picked || saving} onClick={() => picked && void markUpTo(picked)}>
          {picked
            ? t('lastWatched.markUpTo', {
                season: picked.seasonNumber,
                episode: picked.episodeNumber,
              })
            : t('lastWatched.choose')}
        </Button>
      </div>
    </>
  );
}

function EpisodeChoice({
  episode,
  aired,
  included,
  picked,
  disabled,
  onPick,
}: {
  episode: CopyEpisode;
  aired: boolean;
  included: boolean;
  picked: boolean;
  disabled: boolean;
  onPick: () => void;
}) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      aria-pressed={picked}
      disabled={disabled}
      onClick={onPick}
      className={`flex min-h-10 w-full items-center gap-3 rounded-2xl px-3 py-2 text-left ${
        picked ? 'bg-accent' : aired ? 'hover:bg-accent' : ''
      } ${aired ? 'text-foreground' : 'text-muted-foreground opacity-60'}`}
    >
      <span className="w-9 shrink-0 text-sm font-bold">
        {t('lastWatched.episode', { episode: episode.episodeNumber })}
      </span>
      <span className="min-w-0 flex-1 break-words">{episode.title}</span>
      {aired ? null : (
        <span className="shrink-0 text-xs">
          {episode.airDate ? t('series.airs', { date: episode.airDate }) : t('series.notDated')}
        </span>
      )}
      <span
        aria-hidden="true"
        className={`size-4 shrink-0 rounded-full border-2 ${
          included ? 'border-primary-edge bg-primary' : 'border-input'
        }`}
      />
      {included ? <span className="sr-only">{t('lastWatched.included')}</span> : null}
    </button>
  );
}
