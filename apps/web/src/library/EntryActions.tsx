import { useRef } from 'react';
import { useTranslation } from 'react-i18next';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '#components/ui/dropdown-menu';
import { Constants, type EntryWithMedia, type WatchStatus } from '@watchline/domain';
import { SHARED_NAMESPACE } from '@watchline/i18n';
import { Icon } from '../icons/Icon';
import { useNarrow } from '../lib/useNarrow';
import { StatusMenu } from '../status/StatusMenu';
import type { EntryActions } from './useEntryActions';

const EVERY_STATUS = Constants.public.Enums.watch_status;
const PAUSABLE: readonly WatchStatus[] = ['watching', 'plan_to_watch'];

interface ActionsProps {
  entry: EntryWithMedia;
  actions: EntryActions;
}

export function EntryStatus({
  entry,
  actions,
  quiet,
  compact = false,
}: ActionsProps & { quiet: boolean; compact?: boolean }) {
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <StatusMenu
      title={entry.media.title}
      status={actions.status}
      unavailable={actions.unavailable}
      busy={actions.busy}
      quiet={quiet}
      compact={compact}
      onPick={(next) => actions.pick(next, trigger.current)}
      triggerRef={trigger}
    />
  );
}

function Reason({ text }: { text: string | undefined }) {
  return text ? <small className="text-xs font-medium text-muted-foreground">{text}</small> : null;
}

export function MoreMenu({ entry, actions, moves = false }: ActionsProps & { moves?: boolean }) {
  const { t } = useTranslation();
  const { t: shared } = useTranslation(SHARED_NAMESPACE);
  const narrow = useNarrow();
  const trigger = useRef<HTMLButtonElement>(null);
  const from = () => trigger.current;
  const after = useRef<(() => void) | null>(null);
  const once = (act: () => void) => () => {
    after.current = act;
  };
  const { status, unavailable, busy } = actions;
  const canPause = entry.paused || PAUSABLE.includes(entry.status);

  return (
    <DropdownMenu
      onOpenChangeComplete={(open) => {
        const act = after.current;
        after.current = null;
        if (!open && act) act();
      }}
    >
      <DropdownMenuTrigger
        ref={trigger}
        aria-label={t('entryActions.more', { title: entry.media.title })}
        className="grid size-10 shrink-0 place-items-center rounded-full border-2 border-input bg-card text-foreground hover:bg-accent"
      >
        <Icon name="more" />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        {moves && narrow
          ? EVERY_STATUS.filter((one) => one !== status).map((one) => (
              <DropdownMenuItem
                key={one}
                disabled={busy || !!unavailable[one]}
                onClick={once(() => actions.pick(one, from()))}
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  {t('entryActions.moveTo', { status: shared(`status.${one}`) })}
                  <Reason text={unavailable[one]} />
                </span>
              </DropdownMenuItem>
            ))
          : null}
        {canPause ? (
          <DropdownMenuItem onClick={once(() => actions.pause(from()))}>
            <Icon name={entry.paused ? 'play' : 'pause'} className="size-4" />
            {entry.paused ? t('entryActions.resume') : t('entryActions.pause')}
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem onClick={once(() => actions.remove(from()))}>
          <Icon name="remove" className="size-4 text-destructive" />
          {t('entryActions.remove')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
