export type Stage = 'staging' | 'production';

type Job = { name: string; status: string; conclusion: string | null };

export type DatabaseRun = { status: string; conclusion: string | null; jobs: Job[] };

export type Verdict =
  | { kind: 'go' }
  | { kind: 'wait'; why: string }
  | { kind: 'fail'; why: string };

const deploySupabasePushPaths = [
  /^supabase\/migrations\//,
  /^supabase\/functions\//,
  /^supabase\/config\.toml$/,
];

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
