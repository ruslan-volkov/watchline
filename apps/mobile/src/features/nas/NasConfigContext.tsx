import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { type ArrConfig, type ArrService, type NasConfig, nasKeys } from '@watchline/client';
import { clearArrConfig, clearNasConfig, loadNasConfig, saveArrConfig } from './config';

// Read once at the root so every screen sees the same config. Deliberately not
// React Query: its cache is persisted in clear, and this holds the API keys.
interface NasConfigValue {
  config: NasConfig;
  /** False until the stored config has been read. */
  loaded: boolean;
  save: (service: ArrService, config: ArrConfig) => Promise<void>;
  clear: (service: ArrService) => Promise<void>;
  /** Forgets every service on this device, as after a Delete Account. */
  forget: () => Promise<void>;
}

const NasConfigContext = createContext<NasConfigValue>({
  config: {},
  loaded: false,
  save: async () => {},
  clear: async () => {},
  forget: async () => {},
});

export function NasConfigProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<NasConfig>({});
  const [loaded, setLoaded] = useState(false);
  const qc = useQueryClient();

  useEffect(() => {
    loadNasConfig()
      .then(setConfig)
      // Keychain unavailable: behave as "not configured" rather than crash.
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  const save = useCallback(
    async (service: ArrService, next: ArrConfig) => {
      await saveArrConfig(service, next);
      setConfig((c) => ({ ...c, [service]: next }));
      // States read from the old address no longer apply.
      qc.removeQueries({ queryKey: nasKeys.all });
    },
    [qc],
  );

  const clear = useCallback(
    async (service: ArrService) => {
      await clearArrConfig(service);
      setConfig((c) => {
        const { [service]: _removed, ...rest } = c;
        return rest;
      });
      qc.removeQueries({ queryKey: nasKeys.all });
    },
    [qc],
  );

  const forget = useCallback(async () => {
    await clearNasConfig();
    setConfig({});
    qc.removeQueries({ queryKey: nasKeys.all });
  }, [qc]);

  const value = useMemo(
    () => ({ config, loaded, save, clear, forget }),
    [config, loaded, save, clear, forget],
  );
  return <NasConfigContext.Provider value={value}>{children}</NasConfigContext.Provider>;
}

export function useNasConfig(): NasConfigValue {
  return useContext(NasConfigContext);
}
