import i18next from 'i18next';

import {
  entryErrorCode,
  isUsernameTaken,
  type ReleaseLine,
  type SeriesProgressLine,
  type WatchStatus,
} from '@watchline/domain';
import {
  addSharedFormatters,
  type Language,
  SHARED_NAMESPACE,
  type SharedMessages,
  sharedResources,
} from '@watchline/i18n';

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: typeof SHARED_NAMESPACE;
    resources: { [SHARED_NAMESPACE]: SharedMessages };
  }
}

const LANGUAGE: Language = 'fr';

export const i18n = i18next.createInstance();
void i18n.init({
  lng: LANGUAGE,
  resources: { [LANGUAGE]: sharedResources[LANGUAGE] },
  ns: [SHARED_NAMESPACE],
  defaultNS: SHARED_NAMESPACE,
  // Synchronous: the resources are bundled, and the first render needs them.
  initAsync: false,
  // React escapes what it renders.
  interpolation: { escapeValue: false },
});
addSharedFormatters(i18n);

export const statusLabel = (status: WatchStatus): string => i18n.t(`status.${status}`);

export const releaseText = (line: ReleaseLine): string => i18n.t(`release.${line.kind}`, line);

export const progressText = (line: SeriesProgressLine): string =>
  i18n.t(`progress.${line.kind}`, line);

export const progressCounts = (line: SeriesProgressLine): string => i18n.t('progress.counts', line);

export function entryErrorMessage(error: unknown): string {
  const code = entryErrorCode(error);
  return i18n.t(`entryError.${code.kind}`, code);
}

export function usernameErrorMessage(error: unknown): string | undefined {
  return isUsernameTaken(error) ? i18n.t('username.taken') : undefined;
}
