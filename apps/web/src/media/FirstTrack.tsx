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
import { lastWatched } from '../lastWatched/lastWatched';
import { StatusMenu } from '../status/StatusMenu';
import { RefusedChange } from './RefusedChange';
import { EntryHeading, NotTrackedHint } from './YourEntry';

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
      lastWatched.ask(await add({ summary: details, status }), details);
    } catch (error) {
      // Any other failure, the Guest's creation included, shows in the query cache's toast.
      if (error instanceof EntryError) setRefused(entryErrorCode(error));
      setPicked(null);
    }
    onTracking(false);
  };

  return (
    <div className="flex flex-col gap-4">
      <EntryHeading tracked={false} />
      <StatusMenu
        title={details.title}
        status={picked}
        unavailable={{}}
        busy={picked !== null}
        onPick={(status) => void trackAt(status)}
        addLabel={t('yourEntry.add')}
        wide
      />
      <RefusedChange code={refused} />
      <NotTrackedHint />
    </div>
  );
}
