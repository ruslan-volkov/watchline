import * as v from 'valibot';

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
export async function arrFetch<S extends v.GenericSchema>(
  { url, apiKey }: Target,
  path: string,
  schema: S,
  write?: { method: 'POST' | 'PUT'; body: unknown },
): Promise<v.InferOutput<S>> {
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
  let body: unknown;
  try {
    body = text ? JSON.parse(text) : undefined;
  } catch {
    throw new ArrError('http', res.status);
  }
  const decoded = v.safeParse(schema, body);
  if (!decoded.success) throw new ArrError('http', res.status);
  return decoded.output;
}

export function resolveTargets(config: ArrConfig, profileId?: number) {
  const qualityProfileId = profileId ?? config.qualityProfileId;
  if (qualityProfileId == null || config.rootFolderPath == null) {
    throw new ArrError('not-configured');
  }
  return { qualityProfileId, rootFolderPath: config.rootFolderPath };
}

const SystemStatus = v.object({ appName: v.optional(v.string()), version: v.optional(v.string()) });

export async function testConnection(service: ArrService, target: Target): Promise<string> {
  const status = await arrFetch(target, '/system/status', SystemStatus);
  const appName = status.appName ?? '';
  if (appName.toLowerCase() !== service) throw new ArrError('wrong-app', appName || '?');
  return status.version ?? '';
}

const QualityProfiles = v.array(v.object({ id: v.number(), name: v.string() }));

export type QualityProfile = v.InferOutput<typeof QualityProfiles>[number];

export function fetchQualityProfiles(target: Target): Promise<QualityProfile[]> {
  return arrFetch(target, '/qualityprofile', QualityProfiles);
}

const RootFolders = v.array(v.object({ path: v.string() }));

export type RootFolder = v.InferOutput<typeof RootFolders>[number];

export function fetchRootFolders(target: Target): Promise<RootFolder[]> {
  return arrFetch(target, '/rootfolder', RootFolders);
}
