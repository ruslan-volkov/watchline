import { useTranslation } from 'react-i18next';

import type { WatchStatus } from '@watchline/domain';
import { SHARED_NAMESPACE } from '@watchline/i18n';
import { cn } from 'cn';
import { statusPillClasses } from '../status/StatusMenu';

export function StatusBadge({ status, quiet }: { status: WatchStatus; quiet: boolean }) {
  const { t } = useTranslation(SHARED_NAMESPACE);
  return (
    <span
      data-status={status}
      data-quiet={quiet || undefined}
      className={cn(
        'inline-flex min-h-7 items-center rounded-full border-2 px-2.5 text-[13px] font-bold whitespace-nowrap',
        quiet ? 'border-transparent px-0 text-muted-foreground' : statusPillClasses[status],
      )}
    >
      {t(`status.${status}`)}
    </span>
  );
}
