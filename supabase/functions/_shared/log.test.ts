import { createLog } from './log';

const ADDRESS = 'https://db.example.test/rest/v1/things?name=eq.zanzibar&owner=eq.ada';
const ID = '11111111-1111-4111-8111-111111111111';

function recorded() {
  const lines: unknown[][] = [];
  const write = (...line: unknown[]) => {
    lines.push(line);
  };
  return { lines, log: createLog('things', { info: write, warn: write, error: write }) };
}

function lineFor(error: unknown) {
  const { lines, log } = recorded();
  log.error('could not read', { error });
  return lines;
}

describe('the log of an Edge Function', () => {
  it('names its source, what happened and the listed facts, in one line of text', () => {
    const { lines, log } = recorded();

    log.info('scheduled run', { facts: { cadence: 'nightly', due: 12, refreshed: 11 } });

    expect(lines).toEqual([['things: scheduled run cadence=nightly due=12 refreshed=11']]);
  });

  it('gives the code of a database error and none of its text', () => {
    const error = {
      code: '23505',
      message: 'row for zanzibar exists',
      details: 'Key (owner)=(ada) already exists.',
      hint: 'ada',
    };

    expect(lineFor(error)).toEqual([['things: could not read (23505)']]);
  });

  it('never writes the details, hint or cause of an error', () => {
    const error = { code: '', message: 'fetch failed', details: ADDRESS, hint: ADDRESS };
    const thrown = new Error('fetch failed', { cause: new Error(ADDRESS) });
    thrown.stack = 'Error: fetch failed\n    at read (file:///functions/things/index.ts:4:2)';

    expect(lineFor(error)).toEqual([['things: could not read (Error: fetch failed)']]);
    expect(lineFor(thrown)).toEqual([
      ['things: could not read (Error: fetch failed at things/index.ts:4)'],
    ]);
  });

  it.each([
    ['an address', `error sending request for url (${ADDRESS}): refused`],
    ['an address passed as the error', ADDRESS],
    ['a query string', 'no answer from /search?q=zanzibar'],
    ['an email address', 'no account for ada@example.test'],
    ['a quoted value', 'invalid name: "zanzibar"'],
    ['an id', `nothing for ${ID}`],
    ['an IPv4 address', 'too many requests from 203.0.113.7'],
    ['an IPv6 address', 'too many requests from 2001:db8::7'],
    ['a full IPv6 address', 'too many requests from 2001:db8:0:0:0:0:0:7'],
  ])('masks %s in the text of an error', (_, message) => {
    const [[line]] = lineFor(message);

    expect(line).toMatch(
      /^things: could not read \(Error: .*\[(address|query|email|value|id|ip)\]/,
    );
    expect(line).not.toMatch(/zanzibar|ada|example|1111|203\.|2001|db8|:7/);
  });

  it('withholds the text of an error that may repeat what a person typed', () => {
    const { lines, log } = recorded();
    const error = new TypeError('cannot read zanzibar');
    error.stack = 'TypeError: x\n    at read (file:///functions/things/index.ts:4:2)';

    log.warn('search failed', { error, withholdMessage: true });

    expect(lines).toEqual([['things: search failed (TypeError at things/index.ts:4)']]);
  });
});
