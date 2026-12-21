import { isAuthError } from '@supabase/supabase-js';

export interface AuthFailureReport {
  error: Error;
  fingerprint: string;
}

export type ReportAuthFailure = (report: AuthFailureReport) => void;

const NO_CODE = 'no_code';

const isServerError = (status: number | undefined) => status !== undefined && status >= 500;

export function authFailureReport(error: unknown, recognised: boolean): AuthFailureReport | null {
  const auth = isAuthError(error) ? error : null;
  const status = auth?.status || undefined;
  if (recognised && !isServerError(status)) return null;
  const code = auth?.code || NO_CODE;
  const reported = new Error(status ? `${code} (status ${status})` : code);
  reported.name = 'AuthFailure';
  return { error: reported, fingerprint: `auth:${code}` };
}

export function sendAuthFailure(error: unknown, recognised: boolean, report: ReportAuthFailure) {
  const failure = authFailureReport(error, recognised);
  if (failure) report(failure);
}
