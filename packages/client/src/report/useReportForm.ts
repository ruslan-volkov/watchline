import { useRef, useState } from 'react';

import {
  isReportExplanationTooLong,
  MAX_REPORT_EXPLANATION_LENGTH,
  type ReportReason,
  reportExplanationLength,
  storedReportExplanation,
} from '@watchline/domain';
import { useClient } from '../clientContext';
import { ReportLimitReached, sendReport } from './api';

export interface ReportDraft {
  reason: ReportReason | null;
  explanation: string;
}

export interface ReportErrors {
  reason?: 'missing';
  explanation?: 'tooLong';
}

export type ReportStatus = 'idle' | 'sending' | 'sent';

export type ReportFailure = 'limitReached' | 'sendingFailed';

export interface ReportForm {
  draft: ReportDraft;
  update: (patch: Partial<ReportDraft>) => void;
  explanationLength: number;
  explanationLimit: number;
  errors: ReportErrors;
  status: ReportStatus;
  failure: ReportFailure | null;
  send: () => Promise<boolean>;
}

const EMPTY_DRAFT: ReportDraft = { reason: null, explanation: '' };

function errorsIn(draft: ReportDraft): ReportErrors {
  const errors: ReportErrors = {};
  if (!draft.reason) errors.reason = 'missing';
  const explanation = storedReportExplanation(draft.explanation);
  if (explanation && isReportExplanationTooLong(explanation)) errors.explanation = 'tooLong';
  return errors;
}

export function useReportForm(reportedId: string): ReportForm {
  const client = useClient();
  const [draft, setDraft] = useState<ReportDraft>(EMPTY_DRAFT);
  const [errors, setErrors] = useState<ReportErrors>({});
  const [status, setStatus] = useState<ReportStatus>('idle');
  const [failure, setFailure] = useState<ReportFailure | null>(null);
  const sending = useRef(false);

  const update = (patch: Partial<ReportDraft>) => setDraft((current) => ({ ...current, ...patch }));

  const send = async (): Promise<boolean> => {
    if (sending.current) return false;
    const found = errorsIn(draft);
    setErrors(found);
    setFailure(null);
    if (!draft.reason || Object.keys(found).length > 0) return false;
    sending.current = true;
    setStatus('sending');
    try {
      await sendReport(client, {
        reportedId,
        reason: draft.reason,
        explanation: storedReportExplanation(draft.explanation),
      });
      setStatus('sent');
      return true;
    } catch (error) {
      setFailure(error instanceof ReportLimitReached ? 'limitReached' : 'sendingFailed');
      setStatus('idle');
      return false;
    } finally {
      sending.current = false;
    }
  };

  return {
    draft,
    update,
    explanationLength: reportExplanationLength(draft.explanation),
    explanationLimit: MAX_REPORT_EXPLANATION_LENGTH,
    errors,
    status,
    failure,
    send,
  };
}
