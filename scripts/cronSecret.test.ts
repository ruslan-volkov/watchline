import { cronSecretVerdict, databaseHashFrom, functionHashFrom } from './cronSecret';

const staging = { label: 'staging', ref: 'abcdefghijklmnopqrst' };
const fix = 'supabase secrets set --project-ref abcdefghijklmnopqrst "CRON_SECRET=<value>"';
const hash = '6ccc320c7f1e4b0a9d2c5e8f3a6b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b';
const other = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

function failure(verdict: ReturnType<typeof cronSecretVerdict>): string {
  if (verdict.kind !== 'fail') throw new Error(`expected a fail, got ${verdict.kind}`);
  return verdict.why;
}

describe('cronSecretVerdict', () => {
  it('matches when both sides hold the same hash, and shows at most 8 characters of it', () => {
    const verdict = cronSecretVerdict({ functionHash: hash, databaseHash: hash }, staging);
    expect(verdict).toEqual({ kind: 'match', hashPrefix: '6ccc320c' });
  });

  it('matches regardless of case and surrounding whitespace', () => {
    const verdict = cronSecretVerdict(
      { functionHash: `${hash.toUpperCase()}\n`, databaseHash: ` ${hash}` },
      staging,
    );
    expect(verdict.kind).toBe('match');
  });

  it('fails when the hashes differ, naming the project and the fix', () => {
    const why = failure(cronSecretVerdict({ functionHash: hash, databaseHash: other }, staging));
    expect(why).toContain('staging');
    expect(why).toContain('differ');
    expect(why).toContain(fix);
  });

  it('fails when the Edge Functions have no CRON_SECRET', () => {
    const why = failure(cronSecretVerdict({ databaseHash: hash }, staging));
    expect(why).toContain('staging');
    expect(why).toContain('no CRON_SECRET');
    expect(why).toContain(fix);
  });

  it('fails when Vault has no digest_cron_secret', () => {
    const why = failure(cronSecretVerdict({ functionHash: hash }, staging));
    expect(why).toContain('staging');
    expect(why).toContain('no digest_cron_secret');
    expect(why).toContain(fix);
  });

  it('fails when both sides are missing, with a message of its own', () => {
    const why = failure(cronSecretVerdict({ functionHash: ' ', databaseHash: undefined }, staging));
    expect(why).toContain('staging');
    expect(why).toContain('neither');
    expect(why).toContain(fix);
  });

  it('gives each failure its own message', () => {
    const messages = [
      cronSecretVerdict({ functionHash: hash, databaseHash: other }, staging),
      cronSecretVerdict({ databaseHash: hash }, staging),
      cronSecretVerdict({ functionHash: hash }, staging),
      cronSecretVerdict({}, staging),
    ].map(failure);
    expect(new Set(messages).size).toBe(4);
  });

  it('never puts a hash in a failure message', () => {
    const why = failure(cronSecretVerdict({ functionHash: hash, databaseHash: other }, staging));
    expect(why).not.toContain(hash.slice(0, 8));
    expect(why).not.toContain(other.slice(0, 8));
  });
});

describe('functionHashFrom', () => {
  it('reads the CRON_SECRET entry of `supabase secrets list -o json`', () => {
    const list = [
      { name: 'TMDB_ACCESS_TOKEN', value: other },
      { name: 'CRON_SECRET', value: hash },
    ];
    expect(functionHashFrom(list)).toBe(hash);
  });

  it('is missing when the list has no CRON_SECRET', () => {
    expect(functionHashFrom([{ name: 'TMDB_ACCESS_TOKEN', value: other }])).toBeUndefined();
  });

  it('rejects output that is not a list, rather than reading it as a missing CRON_SECRET', () => {
    expect(() => functionHashFrom({ message: 'Unauthorized' })).toThrow('not a list');
  });
});

describe('databaseHashFrom', () => {
  it('reads the hash from the rows of the Vault query', () => {
    expect(databaseHashFrom([{ hash }])).toBe(hash);
  });

  it('is missing when the query returns no row', () => {
    expect(databaseHashFrom([])).toBeUndefined();
  });

  it('rejects an answer that is not a list of rows, rather than reading it as a missing secret', () => {
    expect(() => databaseHashFrom({ message: 'error' })).toThrow('not a list');
  });
});

describe('cronSecretVerdict for the local stack', () => {
  it('points at supabase/functions/.env, since a local stack has no project ref', () => {
    const why = failure(
      cronSecretVerdict({ functionHash: hash, databaseHash: other }, { label: 'local stack' }),
    );
    expect(why).toContain('local stack');
    expect(why).toContain('CRON_SECRET=<value> in supabase/functions/.env');
  });
});
