export type ArrService = 'radarr' | 'sonarr';

export const SERVICES: ArrService[] = ['radarr', 'sonarr'];

export const serviceLabels: Record<ArrService, string> = { radarr: 'Radarr', sonarr: 'Sonarr' };

export interface ArrConfig {
  url: string;
  apiKey: string;
  /** Quality profile new downloads are requested with; null until one is picked. */
  qualityProfileId: number | null;
  /** Root folder new titles are added under; null until one is picked. */
  rootFolderPath: string | null;
}

export type NasConfig = Partial<Record<ArrService, ArrConfig>>;
