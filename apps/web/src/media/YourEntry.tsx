import { cn } from 'cn';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { WatchStatus } from '@watchline/domain';
import { Icon } from '../icons/Icon';
import { useNarrow } from '../lib/useNarrow';
import { StatusMenu } from '../status/StatusMenu';
import { EntryNext, EntryProgress } from './EntryProgress';
import { EntryNotes } from './EntryNotes';
import { EntryMore, NextLine, RateButton } from './PhoneEntry';
import { RatingStars } from './RatingStars';
import { RefusedChange } from './RefusedChange';
import type { MediaPageState } from './useMediaPage';

const PAUSABLE: readonly WatchStatus[] = ['watching', 'plan_to_watch'];

const actionClass =
  'inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-full border-2 border-input bg-card px-3 text-sm font-bold whitespace-nowrap text-foreground hover:bg-accent aria-expanded:bg-accent';

export function YourEntry({ page, title }: { page: MediaPageState; title: string }) {
  const { t } = useTranslation();
  const { entry } = page.media;
  const trigger = useRef<HTMLButtonElement>(null);
  const notesButton = useRef<HTMLButtonElement>(null);
  const refocus = useRef(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const tracked = entry !== null;
  const phone = useNarrow(900);

  useEffect(() => {
    if (!tracked) setNotesOpen(false);
    if (!refocus.current) return;
    refocus.current = false;
    trigger.current?.focus();
  }, [tracked]);

  const closeNotes = () => {
    setNotesOpen(false);
    notesButton.current?.focus();
  };
  const remove = () => {
    refocus.current = true;
    page.remove(() => {
      refocus.current = true;
    });
  };

  const canPause = entry !== null && (entry.paused || PAUSABLE.includes(entry.status));
  const statusMenu = (
    <StatusMenu
      title={title}
      status={page.status}
      unavailable={{}}
      busy={page.busy}
      onPick={(status) => void page.pickStatus(status)}
      wide
      triggerRef={trigger}
    />
  );
  const pausedMark = entry?.paused ? (
    <p className="self-start rounded-full bg-muted px-2.5 py-1 text-sm font-bold text-muted-foreground">
      {t('entryActions.paused')}
    </p>
  ) : null;
  const notesField = entry ? (
    <EntryNotes
      key={entry.id}
      title={title}
      notes={entry.notes}
      open={notesOpen}
      onClose={closeNotes}
      onSave={(notes) => page.media.edit({ notes })}
    />
  ) : null;

  if (phone) {
    return (
      <div className={cn('flex flex-col gap-3', entry && 'border-b border-border pb-4')}>
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">{statusMenu}</div>
          {entry ? (
            <>
              <RateButton page={page} />
              <EntryMore
                ref={notesButton}
                title={title}
                paused={entry.paused}
                onNotes={() => setNotesOpen(true)}
                onPause={canPause ? page.pause : null}
                onRemove={remove}
              />
            </>
          ) : null}
        </div>
        {pausedMark}
        <RefusedChange code={page.statusRefused} />
        <NextLine page={page} />
        {notesField}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {statusMenu}
      {pausedMark}
      <RefusedChange code={page.statusRefused} />
      {entry ? (
        <>
          <EntryProgress page={page} />
          <EntryNext page={page} />
          <RatingStars rating={entry.rating} onRate={(rating) => page.media.edit({ rating })} />
          {notesField}
          <div className="flex flex-wrap gap-2">
            <button
              ref={notesButton}
              type="button"
              aria-expanded={notesOpen}
              onClick={() => (notesOpen ? closeNotes() : setNotesOpen(true))}
              className={actionClass}
            >
              <Icon name="notes" className="size-4" />
              {t('yourEntry.notes')}
            </button>
            {canPause ? (
              <button type="button" onClick={page.pause} className={actionClass}>
                <Icon name={entry.paused ? 'play' : 'pause'} className="size-4" />
                {entry.paused ? t('entryActions.resume') : t('entryActions.pause')}
              </button>
            ) : null}
            <button type="button" onClick={remove} className={actionClass}>
              <Icon name="remove" className="size-4" />
              {t('entryActions.remove')}
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}
