import { useSyncExternalStore } from 'react';

import { browserPreferences } from './browserPreferences';

export function useKeyboardShortcuts(): boolean {
  return useSyncExternalStore(
    browserPreferences.subscribe,
    browserPreferences.shortcuts,
    browserPreferences.shortcuts,
  );
}
