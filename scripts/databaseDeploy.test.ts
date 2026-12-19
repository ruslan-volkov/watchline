import {
  type DatabaseRun,
  databaseVerdict,
  latestDatabaseRun,
  shipsDatabase,
} from './databaseDeploy';

describe('shipsDatabase', () => {
  it('is true when a push adds a migration', () => {
    expect(shipsDatabase(['apps/web/src/main.tsx', 'supabase/migrations/0050_x.sql'])).toBe(true);
  });

  it('is true when a push changes an Edge Function or supabase/config.toml', () => {
    expect(shipsDatabase(['supabase/functions/catalogue/index.ts'])).toBe(true);
    expect(shipsDatabase(['supabase/config.toml'])).toBe(true);
  });

  it('is false for a push that only touches the web, the seed or the database tests', () => {
    expect(
      shipsDatabase([
        'apps/web/src/main.tsx',
        'supabase/seed.sql',
        'supabase/tests/media.test.sql',
      ]),
    ).toBe(false);
  });
});

const job = (name: string, status: string, conclusion: string | null = null) => ({
  name,
  status,
  conclusion,
});

describe('databaseVerdict for the staging site', () => {
  it('waits while Deploy Supabase has no run for the commit yet', () => {
    expect(databaseVerdict(undefined, 'staging').kind).toBe('wait');
  });

  it('waits while the database staging job runs', () => {
    const run: DatabaseRun = {
      status: 'in_progress',
      conclusion: null,
      jobs: [job('staging', 'in_progress')],
    };
    expect(databaseVerdict(run, 'staging').kind).toBe('wait');
  });

  it('goes once the database staging job succeeded, without waiting for production', () => {
    const run: DatabaseRun = {
      status: 'waiting',
      conclusion: null,
      jobs: [job('staging', 'completed', 'success'), job('production', 'waiting')],
    };
    expect(databaseVerdict(run, 'staging')).toEqual({ kind: 'go' });
  });

  it('fails when the database staging job failed', () => {
    const run: DatabaseRun = {
      status: 'completed',
      conclusion: 'failure',
      jobs: [job('staging', 'completed', 'failure'), job('production', 'completed', 'skipped')],
    };
    expect(databaseVerdict(run, 'staging')).toEqual({
      kind: 'fail',
      why: 'The database staging job ended in failure.',
    });
  });
});

describe('databaseVerdict for production', () => {
  it('waits while the database production job waits for its approval', () => {
    const run: DatabaseRun = {
      status: 'waiting',
      conclusion: null,
      jobs: [job('staging', 'completed', 'success'), job('production', 'waiting')],
    };
    expect(databaseVerdict(run, 'production').kind).toBe('wait');
  });

  it('goes once the whole run succeeded, production skipped included (nothing left to ship)', () => {
    const run: DatabaseRun = {
      status: 'completed',
      conclusion: 'success',
      jobs: [job('staging', 'completed', 'success'), job('production', 'completed', 'skipped')],
    };
    expect(databaseVerdict(run, 'production')).toEqual({ kind: 'go' });
  });

  it('fails when the database staging job failed, though production was only skipped', () => {
    const run: DatabaseRun = {
      status: 'completed',
      conclusion: 'failure',
      jobs: [job('staging', 'completed', 'failure'), job('production', 'completed', 'skipped')],
    };
    expect(databaseVerdict(run, 'production')).toEqual({
      kind: 'fail',
      why: 'Deploy Supabase ended in failure.',
    });
  });

  it('fails when the database production approval was rejected', () => {
    const run: DatabaseRun = {
      status: 'completed',
      conclusion: 'failure',
      jobs: [job('staging', 'completed', 'success'), job('production', 'completed', 'failure')],
    };
    expect(databaseVerdict(run, 'production').kind).toBe('fail');
  });
});

describe('latestDatabaseRun, for a push that ships no database change', () => {
  const run = (id: number, status: string, conclusion: string | null = null) => ({
    id,
    status,
    conclusion,
  });

  it('is the newest run, so a later run by hand that shipped replaces a failed push', () => {
    const runs = [run(3, 'completed', 'success'), run(2, 'completed', 'failure')];
    expect(latestDatabaseRun(runs)).toEqual(run(3, 'completed', 'success'));
  });

  it('is a failed run while no newer run has shipped', () => {
    const runs = [run(2, 'completed', 'failure'), run(1, 'completed', 'success')];
    expect(latestDatabaseRun(runs)?.id).toBe(2);
  });

  it('is a run still in progress, so the web waits for it', () => {
    const runs = [run(4, 'waiting'), run(3, 'completed', 'success')];
    expect(latestDatabaseRun(runs)?.id).toBe(4);
  });

  it('skips a cancelled run: cancelling decides nothing about the database', () => {
    const runs = [run(5, 'completed', 'cancelled'), run(4, 'completed', 'failure')];
    expect(latestDatabaseRun(runs)?.id).toBe(4);
  });

  it('is undefined when Deploy Supabase never ran, or every run was cancelled', () => {
    expect(latestDatabaseRun([])).toBeUndefined();
    expect(latestDatabaseRun([run(1, 'completed', 'cancelled')])).toBeUndefined();
  });
});
