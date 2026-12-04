import { parsePlan } from './plan-schema';

const entry = (overrides: Record<string, unknown> = {}) => ({
  number: 12,
  tag: 'easy-call',
  comment: 'Easy call: the empty state is missing.',
  ...overrides,
});

describe('parsePlan', () => {
  it('accepts a plan and trims each comment', () => {
    const plan = parsePlan({
      issues: [entry({ comment: '  Easy call.\n' }), entry({ number: 14, duplicate_of: 12 })],
    });

    expect(plan.issues).toEqual([
      { number: 12, tag: 'easy-call', comment: 'Easy call.' },
      {
        number: 14,
        tag: 'easy-call',
        duplicate_of: 12,
        comment: 'Easy call: the empty state is missing.',
      },
    ]);
  });

  it('accepts every tag the apply job branches on', () => {
    for (const tag of ['easy-call', 'needs-a-human', 'blocked']) {
      expect(parsePlan({ issues: [entry({ tag })] }).issues[0].tag).toBe(tag);
    }
  });

  it('rejects a tag the apply job does not know', () => {
    expect(() => parsePlan({ issues: [entry({ tag: 'probably-fine' })] })).toThrow(
      'issues[0].tag must be one of: easy-call, needs-a-human, blocked.',
    );
  });

  it('rejects an entry without an issue number', () => {
    expect(() => parsePlan({ issues: [entry({ number: '12' })] })).toThrow(
      'issues[0].number must be an issue number.',
    );
  });

  it('rejects an empty comment', () => {
    expect(() => parsePlan({ issues: [entry({ comment: '  ' })] })).toThrow(
      'issues[0].comment must be the Markdown to post',
    );
  });

  it('rejects a duplicate_of that is not an issue number', () => {
    expect(() => parsePlan({ issues: [entry({ duplicate_of: 'twelve' })] })).toThrow(
      'issues[0].duplicate_of must be an issue number, or left out',
    );
  });

  it('rejects an issue listed twice', () => {
    expect(() => parsePlan({ issues: [entry(), entry()] })).toThrow(
      'Issue #12 has more than one entry.',
    );
  });

  it('rejects a plan without an issues array', () => {
    expect(() => parsePlan({ plan: [] })).toThrow('"issues" must be an array');
  });
});
