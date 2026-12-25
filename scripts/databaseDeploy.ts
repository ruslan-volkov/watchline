export type Stage = 'staging' | 'production';

type Job = { name: string; status: string; conclusion: string | null };

export type DatabaseRun = { status: string; conclusion: string | null; jobs: Job[] };

export type Verdict =
  | { kind: 'go' }
  | { kind: 'wait'; why: string }
  | { kind: 'fail'; why: string };

const migrationPath = /^supabase\/migrations\//;
const functionPaths = [/^supabase\/functions\//, /^supabase\/config\.toml$/];
const deploySupabasePushPaths = [migrationPath, ...functionPaths];

export function shipsDatabase(changedPaths: string[]): boolean {
  return changedPaths.some((path) => deploySupabasePushPaths.some((pattern) => pattern.test(path)));
}

export function databaseVerdict(run: DatabaseRun | undefined, stage: Stage): Verdict {
  if (!run) return { kind: 'wait', why: 'Deploy Supabase has no run for this commit yet.' };

  if (stage === 'staging') {
    const staging = run.jobs.find((job) => job.name === 'staging');
    if (staging?.status !== 'completed') {
      return { kind: 'wait', why: 'The database staging job has not finished.' };
    }
    return staging.conclusion === 'success'
      ? { kind: 'go' }
      : { kind: 'fail', why: `The database staging job ended in ${staging.conclusion}.` };
  }

  if (run.status !== 'completed') return { kind: 'wait', why: 'Deploy Supabase has not finished.' };
  return run.conclusion === 'success'
    ? { kind: 'go' }
    : { kind: 'fail', why: `Deploy Supabase ended in ${run.conclusion}.` };
}

export type ListedRun = { id: number; status: string; conclusion: string | null };

export function latestDatabaseRun<Run extends ListedRun>(newestFirst: Run[]): Run | undefined {
  return newestFirst.find((run) => run.conclusion !== 'cancelled');
}

export const pushMigrationsStep = 'Push migrations';
export const deployFunctionsStep = 'Deploy functions';

export type DeployJob = {
  name: string;
  head_sha: string;
  conclusion: string | null;
  completed_at: string | null;
  steps: { name: string; conclusion: string | null }[];
};

export type Change = { path: string; added: boolean };

export type DeployPlan =
  | { kind: 'ship'; functions: boolean; why: string }
  | { kind: 'drift'; since: string; missing: string[]; unexpected: string[] };

export function deployPlan({
  jobs,
  stage,
  trigger,
  pending,
  changesSince,
}: {
  jobs: DeployJob[];
  stage: Stage;
  trigger: 'push' | 'by hand';
  pending: string[];
  changesSince: (sha: string) => Change[] | undefined;
}): DeployPlan {
  const newestFirst = jobs
    .flatMap((job) =>
      job.name === stage && job.completed_at
        ? [{ ...job, completedAt: Date.parse(job.completed_at) }]
        : [],
    )
    .sort((a, b) => b.completedAt - a.completedAt);

  const migrated = newestFirst.find(
    (job) => job.conclusion === 'success' || stepConclusion(job, pushMigrationsStep) === 'success',
  );
  const sinceMigrated = migrated && changesSince(migrated.head_sha);
  const isCatchingStagingUp = stage === 'staging' && trigger === 'by hand';
  if (migrated && sinceMigrated && !isCatchingStagingUp) {
    const added = sinceMigrated
      .filter((change) => change.added && migrationPath.test(change.path))
      .map((change) => change.path.replace(migrationPath, ''));
    const missing = added.filter((file) => !pending.includes(file));
    const unexpected = pending.filter((file) => !added.includes(file));
    if (missing.length > 0 || unexpected.length > 0) {
      return { kind: 'drift', since: migrated.head_sha, missing, unexpected };
    }
  }

  if (trigger === 'by hand') {
    return { kind: 'ship', functions: true, why: 'a run by hand deploys every function' };
  }
  const attempted = newestFirst.find((job) => {
    const conclusion = stepConclusion(job, deployFunctionsStep);
    return conclusion !== null && conclusion !== 'skipped';
  });
  if (!attempted) {
    return { kind: 'ship', functions: true, why: 'no earlier functions deploy was found' };
  }
  const { head_sha: sha, conclusion } = attempted;
  if (conclusion !== 'success') {
    return { kind: 'ship', functions: true, why: `the last deploy, of ${sha}, did not finish` };
  }
  const sinceDeployed = changesSince(sha);
  if (!sinceDeployed) {
    return { kind: 'ship', functions: true, why: `${sha}, deployed last, is not in the checkout` };
  }
  const functions = sinceDeployed.some(({ path }) =>
    functionPaths.some((pattern) => pattern.test(path)),
  );
  return {
    kind: 'ship',
    functions,
    why: `functions ${functions ? 'changed' : 'unchanged'} since ${sha}, deployed last`,
  };
}

function stepConclusion(job: DeployJob, name: string): string | null {
  return job.steps.find((step) => step.name === name)?.conclusion ?? null;
}
