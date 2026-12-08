// Waits until the web may deploy to <staging|production>: until the Deploy Supabase run of the
// same push has shipped that project's database, or at once when the push starts no such run.
// Exits 1 when the database deploy failed. The deploy-web workflow runs it before each deploy:
//   npx tsx scripts/waitForDatabaseDeploy.ts staging
// It reads GITHUB_REPOSITORY, GITHUB_SHA, BEFORE (the push's `before`) and GH_TOKEN (actions: read).
// The step's `timeout-minutes` bounds the wait.

import { execFileSync } from 'node:child_process';
import { type DatabaseRun, databaseVerdict, type Stage, shipsDatabase } from './databaseDeploy';

const pollSeconds = 20;

const stage = process.argv[2];
if (stage !== 'staging' && stage !== 'production') {
  console.error('Usage: tsx scripts/waitForDatabaseDeploy.ts <staging|production>');
  process.exit(2);
}

const { GITHUB_REPOSITORY: repo, GITHUB_SHA: sha, BEFORE: before, GH_TOKEN: token } = process.env;

async function github<T>(path: string): Promise<T> {
  const response = await fetch(`https://api.github.com/repos/${repo}${path}`, {
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
    },
  });
  if (!response.ok)
    throw new Error(`GitHub API ${path}: ${response.status} ${await response.text()}`);
  return (await response.json()) as T;
}

async function databaseRun(): Promise<DatabaseRun | undefined> {
  const { workflow_runs: runs } = await github<{
    workflow_runs: { id: number; status: string; conclusion: string | null }[];
  }>(`/actions/workflows/deploy-supabase.yml/runs?event=push&head_sha=${sha}`);
  const run = runs[0];
  if (!run) return undefined;
  const { jobs } = await github<{ jobs: DatabaseRun['jobs'] }>(`/actions/runs/${run.id}/jobs`);
  return { status: run.status, conclusion: run.conclusion, jobs };
}

async function wait(stage: Stage): Promise<void> {
  // A run by hand has no `before`: it deploys what master is, with no push to wait on.
  if (!before || /^0+$/.test(before)) {
    console.log('Not a push: nothing to wait for.');
    return;
  }
  const changed = execFileSync('git', ['diff', '--name-only', before, sha ?? 'HEAD'], {
    encoding: 'utf8',
  })
    .split('\n')
    .filter(Boolean);
  if (!shipsDatabase(changed)) {
    console.log('This push ships no database change: nothing to wait for.');
    return;
  }
  for (;;) {
    const verdict = databaseVerdict(await databaseRun(), stage);
    if (verdict.kind === 'go') {
      console.log(`The ${stage} database is deployed.`);
      return;
    }
    if (verdict.kind === 'fail') {
      console.log(`::error::${verdict.why} The web doesn't deploy ahead of its database.`);
      process.exit(1);
    }
    console.log(`${verdict.why} Checking again in ${pollSeconds} s.`);
    await new Promise((resolve) => setTimeout(resolve, pollSeconds * 1000));
  }
}

wait(stage).catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
