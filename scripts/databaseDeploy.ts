// When the web may deploy, given the database deploy of the same commit, so the web never runs
// ahead of the database it calls (docs/deployment.md). The deploy-web workflow runs it through
// `npx tsx scripts/waitForDatabaseDeploy.ts <staging|production>`.

/** Which web site is about to deploy: each waits for its own database project. */
export type Stage = 'staging' | 'production';

type Job = { name: string; status: string; conclusion: string | null };

/** A run of `deploy-supabase.yml`, as the GitHub API reports it, with its jobs. */
export type DatabaseRun = { status: string; conclusion: string | null; jobs: Job[] };

export type Verdict =
  | { kind: 'go' }
  | { kind: 'wait'; why: string }
  | { kind: 'fail'; why: string };

// The `on.push.paths` of deploy-supabase.yml: a push touching one of them starts a run.
const databasePaths = [
  /^supabase\/migrations\//,
  /^supabase\/functions\//,
  /^supabase\/config\.toml$/,
];

/** Whether a push changing these files starts a Deploy Supabase run the web must wait for. */
export function shipsDatabase(changedPaths: string[]): boolean {
  return changedPaths.some((path) => databasePaths.some((pattern) => pattern.test(path)));
}

/**
 * Staging waits for the database `staging` job only: its `production` job waits for an approval.
 * Production waits for the whole run, since a failed `staging` job only skips `production`.
 */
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
