import type { ArrService } from './arrConfig';

export type DownloadProblem =
  | { kind: 'nas'; error: unknown }
  | { kind: 'not-configured' }
  | { kind: 'no-tvdb-id' };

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
