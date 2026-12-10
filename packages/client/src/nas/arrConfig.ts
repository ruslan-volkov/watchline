import type { Enums } from '@watchline/domain';

export type ArrService = Enums<'arr_service'>;

export const SERVICES: ArrService[] = ['radarr', 'sonarr'];

/** What one service's setup syncs with the User: everything but the API key (ADR 0001). */
export interface ArrSettings {
  url: string;
  /** Quality profile new downloads are requested with; null until one is picked. */
  qualityProfileId: number | null;
  /** Root folder new titles are added under; null until one is picked. */
  rootFolderPath: string | null;
}

/** One service's settings with this device's API key: enough to call it. */
export interface ArrConfig extends ArrSettings {
  apiKey: string;
}

export type NasSettings = Partial<Record<ArrService, ArrSettings>>;

export type NasConfig = Partial<Record<ArrService, ArrConfig>>;
