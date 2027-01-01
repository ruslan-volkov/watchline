import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { WatchStatus } from '@watchline/domain';
import { Icon } from '../icons/Icon';
import { StatusMenu } from '../status/StatusMenu';
import { EntryNext, EntryProgress } from './EntryProgress';
import { EntryNotes } from './EntryNotes';
import { RatingStars } from './RatingStars';
import { RefusedChange } from './RefusedChange';
import type { MediaPageState } from './useMediaPage';

const PAUSABLE: readonly WatchStatus[] = ['watching', 'plan_to_watch'];

const actionClass =
  'inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-full border-2 border-input bg-card px-3 text-sm font-bold whitespace-nowrap text-foreground hover:bg-accent aria-expanded:bg-accent';

export function NotTrackedHeading() {
  const { t } = useTranslation();
  return (
    <h2 className="font-accent text-[23px] leading-tight text-foreground italic">
      {t('yourEntry.notTracked')}
    </h2>
  );
}

export function NotTrackedHint() {
  const { t } = useTranslation();
  return <p className="text-sm text-muted-foreground">{t('yourEntry.addHint')}</p>;
}

export function YourEntry({ page, title }: { page: MediaPageState; title: string }) {
  const { t } = useTranslation();
  const { entry } = page.media;
  const trigger = useRef<HTMLButtonElement>(null);
  const notesButton = useRef<HTMLButtonElement>(null);
  const refocus = useRef(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const tracked = entry !== null;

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

  return (
    <div className="flex flex-col gap-4">
      {tracked ? null : <NotTrackedHeading />}
      <StatusMenu
        title={title}
        status={page.status}
        unavailable={{}}
        busy={page.busy}
        onPick={(status) => void page.pickStatus(status)}
        addLabel={t('yourEntry.add')}
        wide
        triggerRef={trigger}
      />
      {entry?.paused ? (
        <p className="self-start rounded-full bg-muted px-2.5 py-1 text-sm font-bold text-muted-foreground">
          {t('entryActions.paused')}
        </p>
      ) : null}
      <RefusedChange code={page.statusRefused} />
      {entry ? (
        <>
          <EntryProgress page={page} />
          <EntryNext page={page} />
          <RatingStars rating={entry.rating} onRate={(rating) => page.media.edit({ rating })} />
          <EntryNotes
            key={entry.id}
            title={title}
            notes={entry.notes}
            open={notesOpen}
            onClose={closeNotes}
            onSave={(notes) => page.media.edit({ notes })}
          />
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
            {entry.paused || PAUSABLE.includes(entry.status) ? (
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
      ) : (
        <NotTrackedHint />
      )}
    </div>
  );
}
