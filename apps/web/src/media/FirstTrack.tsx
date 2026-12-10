import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useTrack } from '@watchline/client';
import {
  Constants,
  EntryError,
  type EntryErrorCode,
  entryErrorCode,
  type MediaDetails,
  type WatchStatus,
} from '@watchline/domain';
import { SHARED_NAMESPACE } from '@watchline/i18n';
import { RefusedChange } from './RefusedChange';

/** Every Status, in the order the schema declares them. */
const STATUSES = Constants.public.Enums.watch_status;

/**
 * The Statuses of a Media's details page for someone with no session. Picking one Tracks
 * the Media, which first makes them a Guest (ADR 0007): the page then shows their Watch
 * Entry as it does for anyone signed in. `onTracking` says when a Track starts and settles.
 */
export function FirstTrack({
  details,
  onTracking,
}: {
  details: MediaDetails;
  onTracking: (tracking: boolean) => void;
}) {
  const { t } = useTranslation();
  const { t: shared } = useTranslation(SHARED_NAMESPACE);
  const { add } = useTrack('media_detail');
  const [picked, setPicked] = useState<WatchStatus | null>(null);
  const [refused, setRefused] = useState<EntryErrorCode | null>(null);

  const trackAt = async (status: WatchStatus) => {
    setPicked(status);
    setRefused(null);
    onTracking(true);
    try {
      await add({ summary: details, status });
    } catch (error) {
      // Any other failure, the Guest's creation included, shows in the query cache's toast.
      if (error instanceof EntryError) setRefused(entryErrorCode(error));
      setPicked(null);
    }
    onTracking(false);
  };

  return (
    <section className="flex flex-col gap-md">
      <fieldset disabled={picked !== null}>
        <legend className="mb-xs text-sm font-semibold text-textSecondary">
          {t('media.trackHint')}
        </legend>
        <div className="grid grid-cols-2 gap-xs rounded bg-surfaceAlt p-xs sm:grid-cols-4">
          {STATUSES.map((status) => (
            <button
              key={status}
              type="button"
              aria-pressed={picked === status}
              onClick={() => void trackAt(status)}
              className={`rounded px-sm py-sm text-sm font-semibold ${
                picked === status ? 'bg-surface text-textPrimary shadow' : 'text-textSecondary'
              }`}
            >
              {shared(`status.${status}`)}
            </button>
          ))}
        </div>
      </fieldset>
      <RefusedChange code={refused} />
    </section>
  );
}
