import { AuthApiError, AuthRetryableFetchError, AuthUnknownError } from '@supabase/supabase-js';
import { sendAuthFailure } from '@watchline/client';
import { authFailureReport } from './authFailure';

const EMAIL = 'ada@example.com';

const refused = (code: string, status = 400) =>
  new AuthApiError(`raw server text for ${EMAIL}`, status, code);

describe('authFailureReport', () => {
  it.each([
    ['a known outcome', refused('invalid_credentials')],
    ['a rate limit', refused('over_request_rate_limit', 429)],
    ['offline', new AuthRetryableFetchError('Failed to fetch', 0)],
  ])('sends nothing for %s the app recognises', (_case, error) => {
    expect(authFailureReport(error, true)).toBeNull();
  });

  it('reports a code the app does not recognise, fingerprinted by that code', () => {
    const report = authFailureReport(refused('unexpected_failure', 422), false);

    expect(report?.fingerprint).toBe('auth:unexpected_failure');
    expect(report?.error.name).toBe('AuthFailure');
    expect(report?.error.message).toBe('unexpected_failure (status 422)');
  });

  it('reports a server error even when the app recognises its code', () => {
    const report = authFailureReport(refused('over_request_rate_limit', 500), true);

    expect(report?.fingerprint).toBe('auth:over_request_rate_limit');
    expect(report?.error.message).toBe('over_request_rate_limit (status 500)');
  });

  it('reports a server error that never reached Auth, without a code', () => {
    const report = authFailureReport(new AuthRetryableFetchError('Bad gateway', 502), true);

    expect(report?.fingerprint).toBe('auth:no_code');
    expect(report?.error.message).toBe('no_code (status 502)');
  });

  it.each([
    new AuthUnknownError(`unreadable answer for ${EMAIL}`, null),
    new Error(`boom for ${EMAIL}`),
    EMAIL,
  ])('reports any other failure as having no code (%p)', (error) => {
    const report = authFailureReport(error, false);

    expect(report?.fingerprint).toBe('auth:no_code');
    expect(report?.error.message).toBe('no_code');
  });

  it('carries only the Auth code and status, never the email or the raw message', () => {
    const report = authFailureReport(refused('unexpected_failure', 500), false);

    expect(JSON.stringify([report?.error.message, report?.error.stack])).not.toMatch(
      /ada|raw server text/,
    );
  });
});

describe('sendAuthFailure', () => {
  it('passes on the report for a failure worth reporting', () => {
    const sent: unknown[] = [];

    sendAuthFailure(refused('unexpected_failure', 500), false, (report) => sent.push(report));

    expect(sent).toEqual([authFailureReport(refused('unexpected_failure', 500), false)]);
  });

  it('sends nothing for a recognised outcome', () => {
    const sent: unknown[] = [];

    sendAuthFailure(refused('invalid_credentials'), true, (report) => sent.push(report));

    expect(sent).toEqual([]);
  });
});
