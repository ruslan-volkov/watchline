import { useTranslation } from 'react-i18next';

import { Constants, type WatchStatus } from '@watchline/domain';
import { SHARED_NAMESPACE } from '@watchline/i18n';

/** Every Status, in the order the schema declares them. */
const STATUSES = Constants.public.Enums.watch_status;

/** The row of Statuses on a Media's details page, `selected` pressed. Picking the pressed
 *  one does nothing. */
export function StatusPicker({
  legend,
  selected,
  onPick,
  disabled = false,
}: {
  legend: string;
  selected: WatchStatus | null;
  onPick: (status: WatchStatus) => void;
  disabled?: boolean;
}) {
  const { t: shared } = useTranslation(SHARED_NAMESPACE);
  return (
    <fieldset disabled={disabled}>
      <legend className="mb-xs text-sm font-semibold text-textSecondary">{legend}</legend>
      <div className="grid grid-cols-2 gap-xs rounded bg-surfaceAlt p-xs sm:grid-cols-4">
        {STATUSES.map((status) => {
          const active = selected === status;
          return (
            <button
              key={status}
              type="button"
              aria-pressed={active}
              onClick={() => {
                if (!active) onPick(status);
              }}
              className={`rounded px-sm py-sm text-sm font-semibold ${
                active ? 'bg-surface text-textPrimary shadow' : 'text-textSecondary'
              }`}
            >
              {shared(`status.${status}`)}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
