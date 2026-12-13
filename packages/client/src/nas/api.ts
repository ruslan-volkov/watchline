import type { ArrConfig, ArrService } from './arrConfig';

export type ArrErrorKind =
  | 'unreachable'
  | 'unauthorized'
  | 'wrong-app'
  | 'http'
  | 'not-configured'
  | 'not-ready';

export class ArrError extends Error {
  constructor(
    readonly kind: ArrErrorKind,
    readonly detail?: string | number,
  ) {
    super(`Arr ${kind}${detail !== undefined ? ` ${detail}` : ''}`);
  }
}

const READ_TIMEOUT_MS = 8_000;
/** Adding a title makes Radarr/Sonarr query their metadata servers first. */
const WRITE_TIMEOUT_MS = 30_000;

export type Target = Pick<ArrConfig, 'url' | 'apiKey'>;

// Radarr v5 and Sonarr v4 both serve their API under /api/v3.
export async function arrFetch<T>(
  { url, apiKey }: Target,
  path: string,
  write?: { method: 'POST' | 'PUT'; body: unknown },
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), write ? WRITE_TIMEOUT_MS : READ_TIMEOUT_MS);
  let res: Response;
  let text: string;
  try {
    try {
      res = await fetch(`${url}/api/v3${path}`, {
        method: write?.method,
        headers: {
          'X-Api-Key': apiKey,
          accept: 'application/json',
          ...(write ? { 'Content-Type': 'application/json' } : null),
        },
        body: write ? JSON.stringify(write.body) : undefined,
        signal: controller.signal,
      });
    } catch {
      throw new ArrError('unreachable');
    }
    if (res.status === 401) throw new ArrError('unauthorized');
    if (!res.ok) throw new ArrError('http', res.status);
    try {
      text = await res.text();
    } catch {
      throw new ArrError('unreachable');
    }
  } finally {
    clearTimeout(timer);
  }
  if (!text) return undefined as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ArrError('http', res.status);
  }
}

export function resolveTargets(config: ArrConfig, profileId?: number) {
  const qualityProfileId = profileId ?? config.qualityProfileId;
  if (qualityProfileId == null || config.rootFolderPath == null) {
    throw new ArrError('not-configured');
  }
  return { qualityProfileId, rootFolderPath: config.rootFolderPath };
}

export async function testConnection(service: ArrService, target: Target): Promise<string> {
  const status = await arrFetch<{ appName?: string; version?: string }>(target, '/system/status');
  const appName = status.appName ?? '';
  if (appName.toLowerCase() !== service) throw new ArrError('wrong-app', appName || '?');
  return status.version ?? '';
}

export interface QualityProfile {
  id: number;
  name: string;
}

export async function fetchQualityProfiles(target: Target): Promise<QualityProfile[]> {
  const profiles = await arrFetch<QualityProfile[]>(target, '/qualityprofile');
  return profiles.map(({ id, name }) => ({ id, name }));
}

export interface RootFolder {
  path: string;
}

export async function fetchRootFolders(target: Target): Promise<RootFolder[]> {
  const folders = await arrFetch<RootFolder[]>(target, '/rootfolder');
  return folders.map(({ path }) => ({ path }));
}
