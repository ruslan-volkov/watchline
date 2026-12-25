import { Constants, type Enums } from '@watchline/domain';

export type ArrService = Enums<'arr_service'>;

export const SERVICES: readonly ArrService[] = Constants.public.Enums.arr_service;

export interface ArrSettings {
  url: string;
  qualityProfileId: number | null;
  rootFolderPath: string | null;
}

export interface ArrConfig extends ArrSettings {
  apiKey: string;
}

export type NasSettings = Partial<Record<ArrService, ArrSettings>>;

export type NasConfig = Partial<Record<ArrService, ArrConfig>>;
