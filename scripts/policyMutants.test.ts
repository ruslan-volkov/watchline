import {
  type MutantResult,
  mutantsOf,
  type Policy,
  policyReport,
  testFileFails,
} from './policyMutants';

const policy = (changes: Partial<Policy> = {}): Policy => ({
  table: 'public.push_tokens',
  name: 'push_tokens_select_own',
  permissive: true,
  using: '(user_id = auth.uid())',
  check: null,
  reachable: true,
  ...changes,
});

const sqlFor = (changes: Partial<Policy>) =>
  mutantsOf([policy({ table: 'public.t', name: 'p', ...changes })]).map(({ sql }) => sql);

describe('mutantsOf', () => {
  it('removes a permissive policy, and replaces every condition it has by true', () => {
    expect(sqlFor({})).toEqual([
      'drop policy p on public.t',
      'alter policy p on public.t using (true)',
    ]);
    expect(sqlFor({ using: null, check: 'a' })).toContain(
      'alter policy p on public.t with check (true)',
    );
    expect(sqlFor({ using: 'a', check: 'b' })).toContain(
      'alter policy p on public.t using (true) with check (true)',
    );
  });

  it('only removes a restrictive policy, since true would do the same', () => {
    expect(sqlFor({ permissive: false })).toEqual(['drop policy p on public.t']);
  });

  it('only removes a policy whose condition is already true', () => {
    expect(sqlFor({ using: 'true' })).toEqual(['drop policy p on public.t']);
  });

  it('leaves alone a policy no caller can reach', () => {
    expect(sqlFor({ reachable: false })).toEqual([]);
  });
});

describe('testFileFails', () => {
  it.each([
    ['a failed assertion', { exitCode: 0, output: 'ok 1 - a\nnot ok 2 - b' }, true],
    ['an SQL error', { exitCode: 3, output: 'ok 1 - a\nERROR: denied' }, true],
    [
      'a wrong plan',
      { exitCode: 0, output: 'ok 1\n# Looks like you planned 2 tests but ran 1' },
      true,
    ],
    ['only passing assertions', { exitCode: 0, output: '1..1\nok 1 - does not ok this' }, false],
  ])('reads %s', (_, finished, fails) => {
    expect(testFileFails(finished)).toBe(fails);
  });

  it('throws when psql itself could not run, rather than count it as noticed', () => {
    expect(() => testFileFails({ exitCode: 2, output: 'connection refused' })).toThrow(
      'connection refused',
    );
  });
});

describe('policyReport', () => {
  const noticed: MutantResult = { id: 'public.a a_own: removed', noticedBy: 'a.test.sql' };
  const unnoticed: MutantResult = { id: 'public.b b_own: removed', noticedBy: undefined };
  const report = (results: MutantResult[], allowlist = {}, policies: Policy[] = []) =>
    policyReport({ policies, results, allowlist });

  it('passes when a test notices every change', () => {
    expect(report([noticed])).toEqual({
      passed: true,
      text: 'PASS: tests notice 1 of 1 policy changes.',
    });
  });

  it('fails and names a change no test notices', () => {
    const { passed, text } = report([noticed, unnoticed]);
    expect(passed).toBe(false);
    expect(text).toContain('public.b b_own: removed');
    expect(text).not.toContain('public.a');
  });

  it('passes an allowed change, with its reason', () => {
    const { passed, text } = report([noticed, unnoticed], { [unnoticed.id]: 'b_all covers it' });
    expect(passed).toBe(true);
    expect(text).toContain('public.b b_own: removed (b_all covers it)');
  });

  it.each([
    ['a test now notices', noticed.id],
    ['no longer exists', 'public.gone gone_own: removed'],
  ])('fails on an allowed change that %s', (_, id) => {
    const { passed, text } = report([noticed], { [id]: 'overlaps' });
    expect(passed).toBe(false);
    expect(text).toContain(`remove:\n  ${id}`);
  });

  it('fails when there was nothing to try', () => {
    expect(report([]).passed).toBe(false);
  });

  it('names the policies it did not try', () => {
    expect(report([noticed], {}, [policy({ reachable: false })]).text).toContain(
      'public.push_tokens push_tokens_select_own',
    );
  });
});
