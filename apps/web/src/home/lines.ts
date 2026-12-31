import {
  type ByMonthSubtitle,
  type CatchUpSubtitle,
  type Countdown,
  countdownMessage,
  type UndatedSubtitle,
} from '@watchline/domain';
import { SHARED_NAMESPACE } from '@watchline/i18n';
import { i18n } from '../i18n/i18n';

const shared = i18n.getFixedT(null, SHARED_NAMESPACE);

export const countdownText = (countdown: Countdown): string =>
  shared(...countdownMessage(countdown));

export const catchUpText = (code: CatchUpSubtitle): string => shared(`catchUp.${code.kind}`, code);

export const undatedText = (code: UndatedSubtitle): string => shared(`undated.${code.kind}`, code);

export const byMonthText = (code: ByMonthSubtitle): string => shared(`byMonth.${code.kind}`, code);
