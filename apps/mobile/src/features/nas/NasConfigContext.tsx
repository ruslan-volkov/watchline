import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import {
  type ArrConfig,
  type ArrService,
  type NasConfig,
  type NasSettings,
  nasKeys,
  useAuth,
  useNasSettings,
} from '@watchline/client';
import {
  clearArrConfig,
  forgetNasOnDevice,
  loadNasSetup,
  type NasSettingsStore,
  nasConfig,
  type NasSetup,
  saveArrConfig,
} from './config';

interface NasConfigValue {
  settings: NasSettings;
  config: NasConfig;
  loaded: boolean;
  save: (service: ArrService, config: ArrConfig) => Promise<void>;
  clear: (service: ArrService) => Promise<void>;
  forget: () => Promise<void>;
}

const noSetup: NasSetup = { settings: {}, apiKeys: {} };

const NasConfigContext = createContext<NasConfigValue>({
  settings: {},
  config: {},
  loaded: false,
  save: async () => {},
  clear: async () => {},
  forget: async () => {},
});

export function NasConfigProvider({ children }: { children: React.ReactNode }) {
  const [setup, setSetup] = useState<NasSetup>(noSetup);
  const [loaded, setLoaded] = useState(false);
  const qc = useQueryClient();
  const { session } = useAuth();
  const userId = session?.user.id;
  const api = useNasSettings();

  const store = useMemo<NasSettingsStore | null>(
    () =>
      userId
        ? {
            userId,
            fetch: () => api.fetch(userId),
            save: (service, settings) => api.save(userId, service, settings),
            remove: (service) => api.remove(userId, service),
          }
        : null,
    [api, userId],
  );

  useEffect(() => {
    let current = true;
    setLoaded(false);
    setSetup(noSetup);
    if (!store) {
      setLoaded(true);
      return;
    }
    loadNasSetup(store)
      .then((next) => {
        if (current) setSetup(next);
      })
      // Keychain or storage unavailable: behave as "not configured" rather than crash. Supabase
      // being out of reach doesn't land here: loadNasSetup falls back on the last synced settings.
      .catch(() => {})
      .finally(() => {
        if (current) setLoaded(true);
      });
    return () => {
      current = false;
    };
  }, [store]);

  const save = useCallback(
    async (service: ArrService, next: ArrConfig) => {
      if (!store) throw new Error('not_signed_in');
      await saveArrConfig(store, service, next);
      const { apiKey: _apiKey, ...settings } = next;
      setSetup((s) => ({
        settings: { ...s.settings, [service]: settings },
        apiKeys: { ...s.apiKeys, [service]: next.apiKey },
      }));
      qc.removeQueries({ queryKey: nasKeys.all });
    },
    [qc, store],
  );

  const clear = useCallback(
    async (service: ArrService) => {
      if (!store) throw new Error('not_signed_in');
      await clearArrConfig(store, service);
      setSetup((s) => {
        const { [service]: _settings, ...settings } = s.settings;
        const { [service]: _apiKey, ...apiKeys } = s.apiKeys;
        return { settings, apiKeys };
      });
      qc.removeQueries({ queryKey: nasKeys.all });
    },
    [qc, store],
  );

  const forget = useCallback(async () => {
    if (userId) await forgetNasOnDevice(userId);
    setSetup(noSetup);
    qc.removeQueries({ queryKey: nasKeys.all });
  }, [qc, userId]);

  const value = useMemo(
    () => ({ settings: setup.settings, config: nasConfig(setup), loaded, save, clear, forget }),
    [setup, loaded, save, clear, forget],
  );
  return <NasConfigContext.Provider value={value}>{children}</NasConfigContext.Provider>;
}

export function useNasConfig(): NasConfigValue {
  return useContext(NasConfigContext);
}
