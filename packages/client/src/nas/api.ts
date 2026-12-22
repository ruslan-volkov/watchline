import * as v from 'valibot';

import type { ArrConfig, ArrService } from './arrConfig';
import { ArrError } from './arrError';
import { arrFetch, type Target } from './arrRequest';

export function resolveTargets(config: ArrConfig, profileId?: number) {
  const qualityProfileId = profileId ?? config.qualityProfileId;
  if (qualityProfileId == null || config.rootFolderPath == null) {
    throw new ArrError('not-configured');
  }
  return { qualityProfileId, rootFolderPath: config.rootFolderPath };
}

const SystemStatus = v.object({
  appName: v.nullish(v.string()),
  version: v.nullish(v.string()),
});

export async function testConnection(service: ArrService, target: Target): Promise<string> {
  const status = await arrFetch(target, '/system/status', SystemStatus);
  const appName = status.appName ?? '';
  if (appName.toLowerCase() !== service) throw new ArrError('wrong-app', appName || '?');
  return status.version ?? '';
}

export interface QualityProfile {
  id: number;
  name: string;
}

const QualityProfiles = v.array(
  v.object({ id: v.number(), name: v.string() } satisfies Record<
    keyof QualityProfile,
    v.GenericSchema
  >),
);

export async function fetchQualityProfiles(target: Target): Promise<QualityProfile[]> {
  return arrFetch(target, '/qualityprofile', QualityProfiles);
}

export interface RootFolder {
  path: string;
}

const RootFolders = v.array(
  v.object({ path: v.string() } satisfies Record<keyof RootFolder, v.GenericSchema>),
);

export async function fetchRootFolders(target: Target): Promise<RootFolder[]> {
  return arrFetch(target, '/rootfolder', RootFolders);
}
