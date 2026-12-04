import { parseReview } from './review-schema';

const review = (overrides: Record<string, unknown> = {}) => ({
  standards: { verdict: 'pass', findings: '' },
  spec: { verdict: 'pass', findings: '' },
  fixed: [],
  comments: [],
  missingRules: [],
  ...overrides,
});

describe('parseReview', () => {
  it('accepts a review and trims its text', () => {
    const parsed = parseReview(
      review({
        spec: { verdict: 'fail', findings: '  - Missing the empty state.\n' },
        fixed: [' Renamed a mysterious variable '],
        comments: [{ path: 'src/lib/a.ts', line: 3, body: ' Throw here. ' }],
      }),
    );

    expect(parsed.spec).toEqual({ verdict: 'fail', findings: '- Missing the empty state.' });
    expect(parsed.fixed).toEqual(['Renamed a mysterious variable']);
    expect(parsed.comments).toEqual([{ path: 'src/lib/a.ts', line: 3, body: 'Throw here.' }]);
  });

  it('accepts "no spec" on the spec axis only', () => {
    expect(parseReview(review({ spec: { verdict: 'no spec', findings: '' } })).spec.verdict).toBe(
      'no spec',
    );
    expect(() => parseReview(review({ standards: { verdict: 'no spec', findings: '' } }))).toThrow(
      'standards.verdict must be one of: pass, fail.',
    );
  });

  it('rejects a failing axis that does not say what failed', () => {
    expect(() => parseReview(review({ standards: { verdict: 'fail', findings: ' ' } }))).toThrow(
      'standards.findings must say what is wrong',
    );
  });

  it('rejects a comment path GitHub would not recognise', () => {
    for (const path of ['/home/runner/work/src/a.ts', 'b/src/a.ts', '']) {
      expect(() => parseReview(review({ comments: [{ path, line: 1, body: 'x' }] }))).toThrow(
        'comments[0].path must be a repo-relative path',
      );
    }
  });

  it('rejects a comment without a line number', () => {
    expect(() =>
      parseReview(review({ comments: [{ path: 'src/a.ts', line: 0, body: 'x' }] })),
    ).toThrow('comments[0].line must be a line number');
  });

  it('rejects missing lists', () => {
    expect(() => parseReview(review({ fixed: undefined }))).toThrow('"fixed" must be an array');
    expect(() => parseReview(review({ comments: 'none' }))).toThrow('"comments" must be an array');
    expect(() => parseReview(review({ missingRules: undefined }))).toThrow(
      '"missingRules" must be an array of strings',
    );
  });

  it('keeps the rules the review wanted, trimmed', () => {
    expect(
      parseReview(review({ missingRules: [' Hooks should not fetch directly. '] })).missingRules,
    ).toEqual(['Hooks should not fetch directly.']);
  });
});
