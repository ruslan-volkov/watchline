import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useTrack } from '@watchline/client';
import {
  EntryError,
  type EntryErrorCode,
  entryErrorCode,
  type MediaDetails,
  type WatchStatus,
} from '@watchline/domain';
import { RefusedChange } from './RefusedChange';
import { StatusPicker } from './StatusPicker';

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
      <StatusPicker
        legend={t('media.trackHint')}
        selected={picked}
        onPick={(status) => void trackAt(status)}
        disabled={picked !== null}
      />
      <RefusedChange code={refused} />
    </section>
  );
}
