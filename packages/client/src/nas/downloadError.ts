import type { ArrService } from './arrConfig';

/** What stood in the way of a Download Request. */
export type DownloadProblem =
  /** Talking to Radarr or Sonarr failed: `error` is an ArrError, or whatever else was thrown. */
  | { kind: 'nas'; error: unknown }
  /** The service the title needs has no settings on this device. */
  | { kind: 'not-configured' }
  /** TMDB maps the Series to no TVDB id, so Sonarr cannot find it. */
  | { kind: 'no-tvdb-id' };

/**
 * Why a Download Request failed: the NAS could not list its Quality Profiles (`profiles`),
 * or the request itself did not go through (`request`). Carries no copy: each app words it.
 */
export class DownloadError extends Error {
  constructor(
    readonly reason: 'profiles' | 'request',
    readonly service: ArrService,
    readonly problem: DownloadProblem,
  ) {
    super(`download ${reason} failed on ${service}: ${problem.kind}`);
    this.name = 'DownloadError';
  }
}
