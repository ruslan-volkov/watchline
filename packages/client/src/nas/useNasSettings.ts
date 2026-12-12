import { useMemo } from 'react';

import { useClient } from '../clientContext';
import type { ArrService, ArrSettings } from './arrConfig';
import { deleteArrSettings, fetchNasSettings, saveArrSettings } from './settingsApi';

export function useNasSettings() {
  const client = useClient();
  return useMemo(
    () => ({
      fetch: (userId: string) => fetchNasSettings(client, userId),
      save: (userId: string, service: ArrService, settings: ArrSettings) =>
        saveArrSettings(client, userId, service, settings),
      remove: (userId: string, service: ArrService) => deleteArrSettings(client, userId, service),
    }),
    [client],
  );
}
