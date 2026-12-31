import { useTranslation } from 'react-i18next';

import type { WatchStatus } from '@watchline/domain';
import { SHARED_NAMESPACE } from '@watchline/i18n';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '#components/ui/dropdown-menu';

const STATUSES: WatchStatus[] = ['plan_to_watch', 'watching', 'completed'];

export function TrackMenu({
  title,
  busy,
  onTrack,
}: {
  title: string;
  busy: boolean;
  onTrack: (status: WatchStatus) => void;
}) {
  const { t } = useTranslation();
  const { t: shared } = useTranslation(SHARED_NAMESPACE);

  return (
    <DropdownMenu
      onOpenChange={(open, details) => {
        if (open && busy) details.cancel();
      }}
    >
      <DropdownMenuTrigger
        aria-label={t('search.trackAs', { title })}
        aria-disabled={busy}
        className="min-h-10 shrink-0 rounded-full border-2 border-input px-4 font-semibold text-link aria-disabled:opacity-50"
      >
        {t('search.track')}
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        {STATUSES.map((status) => (
          <DropdownMenuItem key={status} onClick={() => onTrack(status)}>
            {shared(`status.${status}`)}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
