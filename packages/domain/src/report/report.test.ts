import {
  isReportExplanationTooLong,
  MAX_REPORT_EXPLANATION_LENGTH,
  REPORT_REASONS,
  reportExplanationLength,
  storedReportExplanation,
} from '@watchline/domain';

describe('storedReportExplanation', () => {
  it('trims spaces, tabs and line breaks at both ends, as the database does', () => {
    expect(storedReportExplanation(' \t\r\nIl m’insulte\n ')).toBe('Il m’insulte');
  });

  it('is none when nothing but spaces was typed, as the database stores it', () => {
    expect(storedReportExplanation('  \n ')).toBeNull();
    expect(storedReportExplanation('')).toBeNull();
  });
});

describe('isReportExplanationTooLong', () => {
  it('allows 500 characters, counted as Postgres does, and refuses 501', () => {
    expect(MAX_REPORT_EXPLANATION_LENGTH).toBe(500);
    expect(isReportExplanationTooLong('🎬'.repeat(500))).toBe(false);
    expect(isReportExplanationTooLong('é'.repeat(501))).toBe(true);
  });
});

describe('reportExplanationLength', () => {
  it('counts the characters that will be stored, without the spaces at either end', () => {
    expect(reportExplanationLength(' \n🎬é \t')).toBe(2);
    expect(reportExplanationLength('   ')).toBe(0);
  });
});

describe('REPORT_REASONS', () => {
  it('lists the six reasons in the order the sheet shows them', () => {
    expect(REPORT_REASONS).toEqual([
      'harassment',
      'hateful_or_sexual',
      'offensive_profile',
      'impersonation',
      'spam',
      'other',
    ]);
  });
});
