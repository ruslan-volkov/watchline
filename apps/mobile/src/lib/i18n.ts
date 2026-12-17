import i18next from 'i18next';

import {
  type AirDate,
  type ByMonthSubtitle,
  type CatchUpSubtitle,
  type Countdown,
  type CountdownWhen,
  type DownloadState,
  entryErrorCode,
  isUsernameTaken,
  type MonthHeader,
  type NowWatchingSubtitle,
  type ReleaseLine,
  type SeriesProgressLine,
  type TimelineGroup,
  type UndatedSubtitle,
  type WatchlistSubtitle,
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

const counted = (code: TimelineGroup | CountdownWhen | AirDate) =>
  'days' in code ? { count: code.days } : 'weeks' in code ? { count: code.weeks } : {};

export const timelineGroupText = (group: TimelineGroup): string =>
  i18n.t(`timelineGroup.${group.kind}`, counted(group));

export const countdownText = ({ when, subject }: Countdown): string =>
  i18n.t(`countdown.${subject.kind}`, { ...subject, ...counted(when), context: when.kind });

export const airDateText = (code: AirDate): string =>
  i18n.t(`airDate.${code.kind}`, {
    ...code,
    ...counted(code),
  });

export const catchUpSubtitleText = (code: CatchUpSubtitle): string =>
  i18n.t(`catchUp.${code.kind}`, code);

export const undatedSubtitleText = (code: UndatedSubtitle): string =>
  i18n.t(`undated.${code.kind}`, code);

export const byMonthSubtitleText = (code: ByMonthSubtitle): string =>
  i18n.t(`byMonth.${code.kind}`, code);

export const monthHeaderText = (header: MonthHeader): string =>
  i18n.t(`monthHeader.${header.kind}`, header);

export const dayMonthText = (date: string): string => i18n.t('date.dayMonth', { date });

export function watchlistSubtitleText(code: WatchlistSubtitle): string {
  if (code.kind === 'countdown') return countdownText(code);
  return code.kind === 'unannounced'
    ? i18n.t('release.unannounced')
    : i18n.t('watchlist.available');
}

export const nowWatchingSubtitleText = (code: NowWatchingSubtitle): string =>
  i18n.t(`nowWatching.${code.kind}`, code);

export function downloadStateText(state: DownloadState, idle: string): string {
  switch (state.kind) {
    case 'none':
      return idle;
    case 'downloading':
      return i18n.t('download.downloading', { percent: Math.round(state.progress * 100) });
    default:
      return i18n.t(`download.${state.kind}`, state);
  }
}
