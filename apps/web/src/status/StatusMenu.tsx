import { Select as SelectPrimitive } from '@base-ui/react/select';
import { cn } from 'cn';
import type { Ref } from 'react';
import { useTranslation } from 'react-i18next';

import { Constants, type WatchStatus } from '@watchline/domain';
import { SHARED_NAMESPACE } from '@watchline/i18n';

import { panelClasses, panelLineClasses } from '#components/ui/panel';

const EVERY_STATUS = Constants.public.Enums.watch_status;
const TRACKED_AT: readonly WatchStatus[] = ['plan_to_watch', 'watching', 'completed'];

export type Unavailable = Partial<Record<WatchStatus, string>>;

export const statusPillClasses: Record<WatchStatus, string> = {
  plan_to_watch:
    'border-status-plan_to_watch-edge bg-status-plan_to_watch-bg text-status-plan_to_watch-fg',
  watching: 'border-status-watching-edge bg-status-watching-bg text-status-watching-fg',
  completed: 'border-status-completed-edge bg-status-completed-bg text-status-completed-fg',
  dropped: 'border-status-dropped-edge bg-status-dropped-bg text-status-dropped-fg',
};

const dotClasses: Record<WatchStatus, string> = {
  plan_to_watch: 'border-status-plan_to_watch-edge bg-status-plan_to_watch-bg',
  watching: 'border-status-watching-edge bg-status-watching-bg',
  completed: 'border-status-completed-edge bg-status-completed-bg',
  dropped: 'border-status-dropped-edge bg-status-dropped-bg',
};

function StatusDot({ status }: { status: WatchStatus }) {
  return (
    <span
      aria-hidden="true"
      className={`size-3 shrink-0 rounded-full border-[1.5px] ${dotClasses[status]}`}
    />
  );
}

export function StatusMenu({
  title,
  status,
  unavailable,
  busy,
  onPick,
  addLabel,
  wide = false,
  quiet = false,
  compact = false,
  triggerRef,
}: {
  title: string;
  status: WatchStatus | null;
  unavailable: Unavailable;
  busy: boolean;
  onPick: (status: WatchStatus) => void;
  addLabel?: string;
  wide?: boolean;
  quiet?: boolean;
  compact?: boolean;
  triggerRef?: Ref<HTMLButtonElement>;
}) {
  const { t } = useTranslation();
  const { t: shared } = useTranslation(SHARED_NAMESPACE);
  const choices = status ? EVERY_STATUS : TRACKED_AT;

  return (
    <SelectPrimitive.Root<WatchStatus>
      value={status}
      onValueChange={(picked) => {
        if (picked && picked !== status && !unavailable[picked]) onPick(picked);
      }}
      onOpenChange={(open, details) => {
        if (open && busy) details.cancel();
      }}
    >
      <SelectPrimitive.Trigger
        ref={triggerRef}
        aria-label={
          status
            ? t('search.statusOf', { title })
            : addLabel
              ? `${addLabel} ${title}`
              : t('search.trackAs', { title })
        }
        aria-disabled={busy}
        data-status={status ?? 'add'}
        data-quiet={(quiet && status !== null) || undefined}
        className={cn(
          'inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border-2 px-4 font-bold whitespace-nowrap select-none aria-disabled:opacity-50',
          !status
            ? 'border-input bg-card text-link hover:bg-accent'
            : quiet
              ? 'border-input bg-card text-foreground hover:bg-accent'
              : statusPillClasses[status],
          wide ? 'w-full justify-center' : compact ? 'w-full px-3.5' : 'min-[600px]:w-38',
        )}
      >
        {quiet && status && !compact ? <StatusDot status={status} /> : null}
        <span className="min-w-0 flex-1 truncate text-left">
          {status ? shared(`status.${status}`) : (addLabel ?? t('search.track'))}
        </span>
        <span aria-hidden="true" className="before:content-['▾']" />
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Positioner
          side="bottom"
          align="end"
          sideOffset={6}
          alignItemWithTrigger={false}
          className="isolate z-50"
        >
          <SelectPrimitive.Popup
            className={cn(
              panelClasses,
              'max-h-(--available-height) min-w-52 overflow-y-auto overscroll-contain',
            )}
          >
            <SelectPrimitive.List>
              {choices.map((choice) => (
                <SelectPrimitive.Item
                  key={choice}
                  value={choice}
                  disabled={!!unavailable[choice]}
                  className={cn(
                    panelLineClasses,
                    'cursor-default py-1 outline-hidden select-none data-disabled:cursor-not-allowed data-highlighted:bg-accent data-selected:font-extrabold',
                  )}
                >
                  <StatusDot status={choice} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <SelectPrimitive.ItemText className="in-data-disabled:opacity-60">
                      {shared(`status.${choice}`)}
                    </SelectPrimitive.ItemText>
                    {unavailable[choice] ? (
                      <small className="text-xs font-medium text-muted-foreground">
                        {unavailable[choice]}
                      </small>
                    ) : null}
                  </span>
                  <SelectPrimitive.ItemIndicator>
                    <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4" fill="none">
                      <path
                        d="M3 8.5l3.5 3.5L13 4.5"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </SelectPrimitive.ItemIndicator>
                </SelectPrimitive.Item>
              ))}
            </SelectPrimitive.List>
          </SelectPrimitive.Popup>
        </SelectPrimitive.Positioner>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
