import type { Client } from '../createClient';
import type { ArrService, ArrSettings, NasSettings } from './arrConfig';

export async function fetchNasSettings(client: Client, userId: string): Promise<NasSettings> {
  // biome-ignore lint/plugin/no-unpaged-read: one row per service, so two at most
  const { data, error } = await client
    .from('nas_settings')
    .select('service, url, quality_profile_id, root_folder_path')
    .eq('user_id', userId);
  if (error) throw error;
  const settings: NasSettings = {};
  for (const row of data) {
    settings[row.service] = {
      url: row.url,
      qualityProfileId: row.quality_profile_id,
      rootFolderPath: row.root_folder_path,
    };
  }
  return settings;
}

/** Saves one service's settings for the User. Only the fields named here are sent, so an
 *  `ArrConfig` passed in keeps its API key to itself. */
export async function saveArrSettings(
  client: Client,
  userId: string,
  service: ArrService,
  settings: ArrSettings,
): Promise<void> {
  const { error } = await client.from('nas_settings').upsert(
    {
      user_id: userId,
      service,
      url: settings.url,
      quality_profile_id: settings.qualityProfileId,
      root_folder_path: settings.rootFolderPath,
    },
    { onConflict: 'user_id,service' },
  );
  if (error) throw error;
}

export async function deleteArrSettings(
  client: Client,
  userId: string,
  service: ArrService,
): Promise<void> {
  const { error } = await client
    .from('nas_settings')
    .delete()
    .eq('user_id', userId)
    .eq('service', service);
  if (error) throw error;
}
