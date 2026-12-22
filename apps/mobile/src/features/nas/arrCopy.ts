import {
  ArrError,
  type ArrErrorKind,
  type ArrService,
  DownloadError,
  type RequestResult,
} from '@watchline/client';

import { i18n } from '@/lib/i18n';

export const serviceLabels: Record<ArrService, string> = { radarr: 'Radarr', sonarr: 'Sonarr' };

const arrErrorKeys = {
  unreachable: 'nasError.unreachable',
  unauthorized: 'nasError.unauthorized',
  'wrong-app': 'nasError.wrongApp',
  http: 'nasError.http',
  'unexpected-reply': 'nasError.unexpectedReply',
  'not-configured': 'nasError.notConfigured',
  'not-ready': 'nasError.notReady',
} as const satisfies Record<ArrErrorKind, string>;

export function describeArrError(error: unknown, service: ArrService): string {
  const keychainOrStorageRefused = !(error instanceof ArrError);
  if (keychainOrStorageRefused) return i18n.t('nasError.storage');
  return i18n.t(arrErrorKeys[error.kind], {
    service: serviceLabels[service],
    app: error.detail,
    status: error.detail,
  });
}

export function describeDownloadError(error: unknown): { title: string; message: string } {
  if (!(error instanceof DownloadError)) {
    return { title: i18n.t('nasDownload.failed'), message: i18n.t('nasError.unknown') };
  }
  const title = i18n.t(
    error.reason === 'profiles' ? 'nasDownload.profilesUnavailable' : 'nasDownload.failed',
  );
  switch (error.problem.kind) {
    case 'nas':
      return { title, message: describeArrError(error.problem.error, error.service) };
    case 'not-configured':
      return { title, message: i18n.t('nasError.nasNotConfigured') };
    case 'no-tvdb-id':
      return { title, message: i18n.t('nasError.noTvdbId') };
  }
}

export function downloadOutcomeMessage(result: RequestResult): string {
  return i18n.t(result === 'requested' ? 'nasDownload.requested' : 'nasDownload.alreadyDownloaded');
}
