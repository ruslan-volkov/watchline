import { useSyncExternalStore } from 'react';

import { LastWatchedDialog } from './LastWatchedDialog';
import { lastWatched } from './lastWatched';

export function LastWatchedHost() {
  const question = useSyncExternalStore(lastWatched.subscribe, lastWatched.getState);
  if (!question) return null;
  return <LastWatchedDialog key={question.id} question={question} onClose={lastWatched.close} />;
}
