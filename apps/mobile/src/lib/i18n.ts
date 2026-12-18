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

import { deviceLanguage } from '@/lib/deviceLanguage';
import { MOBILE_NAMESPACE, type MobileMessages, mobileResources } from '@/i18n/messages';

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: typeof MOBILE_NAMESPACE;
    resources: { [SHARED_NAMESPACE]: SharedMessages; [MOBILE_NAMESPACE]: MobileMessages };
  }
}

const resourcesIn = (language: Language) => ({
  ...sharedResources[language],
  ...mobileResources[language],
});

export const i18n = i18next.createInstance();
void i18n.init({
  lng: deviceLanguage(),
  resources: { fr: resourcesIn('fr'), en: resourcesIn('en') },
  ns: [MOBILE_NAMESPACE, SHARED_NAMESPACE],
  defaultNS: MOBILE_NAMESPACE,
  // Synchronous: the resources are bundled, and the first render needs them.
  initAsync: false,
  // React escapes what it renders.
  interpolation: { escapeValue: false },
});
addSharedFormatters(i18n);

const shared = i18n.getFixedT(null, SHARED_NAMESPACE);

export const statusLabel = (status: WatchStatus): string => shared(`status.${status}`);

export const releaseText = (line: ReleaseLine): string => shared(`release.${line.kind}`, line);

export const progressText = (line: SeriesProgressLine): string =>
  shared(`progress.${line.kind}`, line);

export const progressCounts = (line: SeriesProgressLine): string => shared('progress.counts', line);

export function entryErrorMessage(error: unknown): string {
  const code = entryErrorCode(error);
  return shared(`entryError.${code.kind}`, code);
}

export function usernameErrorMessage(error: unknown): string | undefined {
  return isUsernameTaken(error) ? shared('username.taken') : undefined;
}

const counted = (code: TimelineGroup | CountdownWhen | AirDate) =>
  'days' in code ? { count: code.days } : 'weeks' in code ? { count: code.weeks } : {};

export const timelineGroupText = (group: TimelineGroup): string =>
  shared(`timelineGroup.${group.kind}`, counted(group));

export const countdownText = ({ when, subject }: Countdown): string =>
  shared(`countdown.${subject.kind}`, { ...subject, ...counted(when), context: when.kind });

export const airDateText = (code: AirDate): string =>
  shared(`airDate.${code.kind}`, {
    ...code,
    ...counted(code),
  });

export const catchUpSubtitleText = (code: CatchUpSubtitle): string =>
  shared(`catchUp.${code.kind}`, code);

export const undatedSubtitleText = (code: UndatedSubtitle): string =>
  shared(`undated.${code.kind}`, code);

export const byMonthSubtitleText = (code: ByMonthSubtitle): string =>
  shared(`byMonth.${code.kind}`, code);

export const monthHeaderText = (header: MonthHeader): string =>
  shared(`monthHeader.${header.kind}`, header);

export const dayMonthText = (date: string): string => shared('date.dayMonth', { date });

export function watchlistSubtitleText(code: WatchlistSubtitle): string {
  if (code.kind === 'countdown') return countdownText(code);
  return code.kind === 'unannounced'
    ? shared('release.unannounced')
    : shared('watchlist.available');
}

export const nowWatchingSubtitleText = (code: NowWatchingSubtitle): string =>
  shared(`nowWatching.${code.kind}`, code);

export function downloadStateText(state: DownloadState, idle: string): string {
  switch (state.kind) {
    case 'none':
      return idle;
    case 'downloading':
      return shared('download.downloading', { percent: Math.round(state.progress * 100) });
    default:
      return shared(`download.${state.kind}`, state);
  }
}
