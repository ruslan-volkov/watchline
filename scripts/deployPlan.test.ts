import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import {
  type Change,
  type DeployJob,
  deployFunctionsStep,
  deployPlan,
  pushMigrationsStep,
  type Stage,
} from './databaseDeploy';

function ran(
  stage: Stage,
  sha: string,
  completedAt: string,
  steps: { migrations?: string; functions?: string; job?: string },
): DeployJob {
  return {
    name: stage,
    head_sha: sha,
    conclusion: steps.job ?? 'success',
    completed_at: completedAt,
    steps: [
      { name: pushMigrationsStep, conclusion: steps.migrations ?? 'skipped' },
      { name: deployFunctionsStep, conclusion: steps.functions ?? 'skipped' },
    ],
  };
}

const added = (path: string): Change => ({ path, added: true });
const modified = (path: string): Change => ({ path, added: false });

function changesSince(history: Record<string, Change[]>) {
  return (sha: string) => {
    const changes = history[sha];
    if (!changes) throw new Error(`Compared with ${sha}, which the test does not expect.`);
    return changes;
  };
}

describe('deployPlan on 2026-12-16, when #277, #279, #302, #303 and #295 were cancelled', () => {
  const history = {
    '48df3f4': [
      modified('supabase/functions/_shared/push.ts'),
      modified('supabase/functions/sync-media/tmdbCatalogue.ts'),
      added('supabase/migrations/0054_push_tokens_one_user.sql'),
      added('supabase/migrations/0055_username_length.sql'),
    ],
    d5a69d3: [
      modified('supabase/functions/_shared/push.ts'),
      modified('supabase/functions/sync-media/tmdbCatalogue.ts'),
      added('supabase/migrations/0055_username_length.sql'),
    ],
  };
  const jobs = [
    ran('staging', '48df3f4', '2026-12-13T08:58:45Z', { functions: 'success' }),
    ran('production', '48df3f4', '2026-12-13T09:00:24Z', { functions: 'success' }),
    ran('staging', 'd5a69d3', '2026-12-15T15:04:55Z', { migrations: 'success' }),
    ran('production', 'd5a69d3', '2026-12-18T11:39:16Z', { migrations: 'success' }),
  ];

  it.each(['staging', 'production'] as const)('answers "functions changed" on %s', (stage) => {
    const plan = deployPlan({
      jobs,
      stage,
      trigger: 'push',
      pending: ['0055_username_length.sql'],
      changesSince: changesSince(history),
    });
    expect(plan).toMatchObject({ kind: 'ship', functions: true });
  });

  it('still ships them after a run that went green without deploying them', () => {
    const plan = deployPlan({
      jobs: [
        ...jobs,
        ran('production', 'fb7c71d', '2026-12-18T13:48:53Z', { migrations: 'success' }),
      ],
      stage: 'production',
      trigger: 'push',
      pending: [],
      changesSince: changesSince({ ...history, fb7c71d: [] }),
    });
    expect(plan).toMatchObject({ kind: 'ship', functions: true });
  });
});

describe('deployPlan on 2026-12-25, when #432 with migration 0061 was cancelled', () => {
  const shipped = ran('staging', '2068077', '2026-12-25T10:22:59Z', { functions: 'success' });
  const functionChange = modified('supabase/functions/catalogue/handler.ts');
  const feedback = added('supabase/migrations/0061_feedback.sql');
  const unhandled = added('supabase/migrations/0062_database_daily_unhandled_feedback.sql');

  it("ships 0061 with #442's run instead of calling it drift", () => {
    const plan = deployPlan({
      jobs: [shipped],
      stage: 'staging',
      trigger: 'push',
      pending: ['0061_feedback.sql'],
      changesSince: changesSince({ '2068077': [functionChange, feedback] }),
    });
    expect(plan).toMatchObject({ kind: 'ship', functions: true });
  });

  it("ships 0061 and 0062 with #448's run, though #442's had failed", () => {
    const failed = ran('staging', 'a22dd1d', '2026-12-25T11:04:07Z', { job: 'failure' });
    const plan = deployPlan({
      jobs: [shipped, failed],
      stage: 'staging',
      trigger: 'push',
      pending: ['0061_feedback.sql', '0062_database_daily_unhandled_feedback.sql'],
      changesSince: changesSince({ '2068077': [functionChange, feedback, unhandled] }),
    });
    expect(plan).toMatchObject({ kind: 'ship', functions: true });
  });
});

describe('deployPlan', () => {
  const migration = added('supabase/migrations/0070_x.sql');
  const functionChange = modified('supabase/functions/catalogue/index.ts');
  const all = { migrations: 'success', functions: 'success' };

  it('gives production its own base when it was refused after staging shipped', () => {
    const jobs = [
      ran('staging', 'a', '2026-01-01T10:00:00Z', all),
      ran('production', 'a', '2026-01-01T11:00:00Z', all),
      ran('staging', 'b', '2026-01-02T10:00:00Z', all),
      { ...ran('production', 'b', '2026-01-02T11:00:00Z', { job: 'failure' }), steps: [] },
    ];
    const history = changesSince({ a: [functionChange, migration], b: [] });
    expect(
      deployPlan({ jobs, stage: 'staging', trigger: 'push', pending: [], changesSince: history }),
    ).toMatchObject({ kind: 'ship', functions: false });
    expect(
      deployPlan({
        jobs,
        stage: 'production',
        trigger: 'push',
        pending: ['0070_x.sql'],
        changesSince: history,
      }),
    ).toMatchObject({ kind: 'ship', functions: true });
  });

  it('does not count a job that was skipped in a green run', () => {
    const skipped: DeployJob = {
      ...ran('production', 'b', '2026-01-02T10:00:00Z', { job: 'skipped' }),
      steps: [],
    };
    const plan = deployPlan({
      jobs: [ran('production', 'a', '2026-01-01T10:00:00Z', all), skipped],
      stage: 'production',
      trigger: 'push',
      pending: [],
      changesSince: changesSince({ a: [functionChange] }),
    });
    expect(plan).toMatchObject({ kind: 'ship', functions: true });
  });

  it('counts the job that finished last, so re-running an old run moves the base back', () => {
    const plan = deployPlan({
      jobs: [
        ran('staging', 'old', '2026-01-03T10:00:00Z', all),
        ran('staging', 'new', '2026-01-02T10:00:00Z', all),
      ],
      stage: 'staging',
      trigger: 'push',
      pending: [],
      changesSince: changesSince({ old: [functionChange], new: [] }),
    });
    expect(plan).toMatchObject({ kind: 'ship', functions: true });
  });

  it('deploys functions after a failed functions deploy, even when a revert undid the change', () => {
    const plan = deployPlan({
      jobs: [
        ran('staging', 'a', '2026-01-01T10:00:00Z', all),
        ran('staging', 'b', '2026-01-02T10:00:00Z', { functions: 'success', job: 'failure' }),
      ],
      stage: 'staging',
      trigger: 'push',
      pending: [],
      changesSince: changesSince({ a: [], b: [] }),
    });
    expect(plan).toMatchObject({ kind: 'ship', functions: true });
  });

  it('does not expect again a migration pushed by a job that failed later', () => {
    const plan = deployPlan({
      jobs: [
        ran('staging', 'a', '2026-01-01T10:00:00Z', all),
        ran('staging', 'b', '2026-01-02T10:00:00Z', {
          migrations: 'success',
          functions: 'failure',
          job: 'failure',
        }),
      ],
      stage: 'staging',
      trigger: 'push',
      pending: [],
      changesSince: changesSince({ a: [migration], b: [] }),
    });
    expect(plan).toMatchObject({ kind: 'ship', functions: true });
  });

  it('skips functions when none changed, and counts config.toml as a change', () => {
    const plan = (change: Change) =>
      deployPlan({
        jobs: [ran('staging', 'a', '2026-01-01T10:00:00Z', all)],
        stage: 'staging',
        trigger: 'push',
        pending: [],
        changesSince: changesSince({ a: [change] }),
      });
    expect(plan(modified('supabase/seed.sql'))).toMatchObject({ kind: 'ship', functions: false });
    expect(plan(modified('supabase/config.toml'))).toMatchObject({ kind: 'ship', functions: true });
  });

  it('deploys everything when no earlier deploy can be used', () => {
    const push = { stage: 'staging', trigger: 'push', pending: ['0070_x.sql'] } satisfies Partial<
      Parameters<typeof deployPlan>[0]
    >;
    expect(deployPlan({ ...push, jobs: [], changesSince: () => [] })).toMatchObject({
      kind: 'ship',
      functions: true,
    });
    expect(
      deployPlan({
        ...push,
        jobs: [ran('staging', 'gone', '2026-01-01T10:00:00Z', all)],
        changesSince: () => undefined,
      }),
    ).toMatchObject({ kind: 'ship', functions: true });
  });

  it('stops on real drift, naming the files on each side', () => {
    const plan = deployPlan({
      jobs: [ran('staging', 'a', '2026-01-01T10:00:00Z', all)],
      stage: 'staging',
      trigger: 'push',
      pending: ['0069_unknown.sql'],
      changesSince: changesSince({ a: [migration] }),
    });
    expect(plan).toEqual({
      kind: 'drift',
      since: 'a',
      missing: ['0070_x.sql'],
      unexpected: ['0069_unknown.sql'],
    });
  });

  it('deploys every function in a run by hand, and checks drift on production only', () => {
    const byHand = (stage: Stage) =>
      deployPlan({
        jobs: [ran(stage, 'a', '2026-01-01T10:00:00Z', all)],
        stage,
        trigger: 'by hand',
        pending: ['0069_unknown.sql'],
        changesSince: changesSince({ a: [] }),
      });
    expect(byHand('staging')).toMatchObject({ kind: 'ship', functions: true });
    expect(byHand('production').kind).toBe('drift');
  });
});

describe('deploy-supabase.yml', () => {
  const workflow = parse(
    readFileSync(join(__dirname, '../.github/workflows/deploy-supabase.yml'), 'utf8'),
  ) as { jobs: Record<string, { steps: { name?: string; run?: string }[] }> };

  it.each(['staging', 'production'])('names in %s the job and steps deployPlan reads', (stage) => {
    const steps = workflow.jobs[stage]?.steps ?? [];
    const run = (name: string) => steps.find((step) => step.name === name)?.run;
    expect(run(pushMigrationsStep)).toBe('supabase db push');
    expect(run(deployFunctionsStep)).toBe('supabase functions deploy --use-api');
  });
});
