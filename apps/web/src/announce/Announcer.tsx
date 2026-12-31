import { useSyncExternalStore } from 'react';

import { announcements } from './announcements';

export function Announcer() {
  const latest = useSyncExternalStore(announcements.subscribe, announcements.getState);
  return (
    <div role="status" aria-live="polite" className="sr-only">
      {latest ? <span key={latest.id}>{latest.text}</span> : null}
    </div>
  );
}
