import { parseAddressed } from './address-schema';

const parse = parseAddressed(['T1', 'T2']);

const done = {
  id: 'T1',
  outcome: 'done',
  reply: ' Warned on sign-in. ',
  commits: ['abc1234'],
  decision: ' A Guest is warned before signing in. ',
};
const open = { id: 'T2', outcome: 'open', reply: 'Which page?', commits: [], decision: null };

describe('parseAddressed', () => {
  it('accepts one answer per thread and trims the text', () => {
    expect(parse({ threads: [done, open] })).toEqual([
      {
        id: 'T1',
        outcome: 'done',
        reply: 'Warned on sign-in.',
        commits: ['abc1234'],
        decision: 'A Guest is warned before signing in.',
      },
      { id: 'T2', outcome: 'open', reply: 'Which page?', commits: [], decision: null },
    ]);
  });

  it('refuses a missing, unknown or repeated thread', () => {
    expect(() => parse({ threads: [done] })).toThrow('T2');
    expect(() => parse({ threads: [done, open, { ...open, id: 'T9' }] })).toThrow('T9');
    expect(() => parse({ threads: [done, done, open] })).toThrow('more than once');
  });

  it('refuses a decision on a thread left open', () => {
    expect(() => parse({ threads: [done, { ...open, decision: 'Warn.' }] })).toThrow('decision');
  });

  it('refuses a commit that is not a SHA', () => {
    expect(() => parse({ threads: [{ ...done, commits: ['HEAD'] }, open] })).toThrow('commits');
  });

  it('refuses an empty reply', () => {
    expect(() => parse({ threads: [done, { ...open, reply: ' ' }] })).toThrow('reply');
  });
});
