import { Constants, type Enums } from '../db';
import { feedbackMessageLength, storedFeedbackMessage } from '../feedback/feedback';

export type ReportReason = Enums<'report_reason'>;

export const REPORT_REASONS: readonly ReportReason[] = Constants.public.Enums.report_reason;

export const MAX_REPORT_EXPLANATION_LENGTH = 500;

export function storedReportExplanation(typed: string): string | null {
  return storedFeedbackMessage(typed) || null;
}

export function reportExplanationLength(typed: string): number {
  return feedbackMessageLength(storedFeedbackMessage(typed));
}

export function isReportExplanationTooLong(stored: string): boolean {
  return reportExplanationLength(stored) > MAX_REPORT_EXPLANATION_LENGTH;
}
