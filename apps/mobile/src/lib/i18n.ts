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

/** The phone speaks French only, until the "Mobile in English" spec. */
const LANGUAGE: Language = 'fr';

/** The app's i18next instance, holding the messages it shares with the web
 *  (@watchline/i18n). Screen copy stays in the screens for now. */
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

/** What a Status reads as. */
export const statusLabel = (status: WatchStatus): string => i18n.t(`status.${status}`);

/** Where a Media stands in its release life, from releaseLine. */
export const releaseText = (line: ReleaseLine): string => i18n.t(`release.${line.kind}`, line);

/** The Next Episode, or up to date. */
export const progressText = (line: SeriesProgressLine): string =>
  i18n.t(`progress.${line.kind}`, line);

/** The watched and total counts of Series Progress. */
export const progressCounts = (line: SeriesProgressLine): string => i18n.t('progress.counts', line);

/** What to tell the User when the database refused a change (and a Mark was rolled back). */
export function entryErrorMessage(error: unknown): string {
  const code = entryErrorCode(error);
  return i18n.t(`entryError.${code.kind}`, code);
}

/** What to show under the Username field when the database refused it, or nothing when it
 *  refused for another reason. */
export function usernameErrorMessage(error: unknown): string | undefined {
  return isUsernameTaken(error) ? i18n.t('username.taken') : undefined;
}
