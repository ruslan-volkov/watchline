import { execFileSync } from 'node:child_process';
import {
  type DatabaseRun,
  databaseVerdict,
  type ListedRun,
  latestDatabaseRun,
  type Stage,
  shipsDatabase,
} from './databaseDeploy';
import { github } from './github';

const pollSeconds = 20;

const stage = process.argv[2];
if (stage !== 'staging' && stage !== 'production') {
  console.error('Usage: tsx scripts/waitForDatabaseDeploy.ts <staging|production>');
  process.exit(2);
}

const { GITHUB_SHA: sha, BEFORE: before } = process.env;

type Found = DatabaseRun & { url: string };

async function withJobs(run: ListedRun & { html_url: string }): Promise<Found> {
  const { jobs } = await github<{ jobs: DatabaseRun['jobs'] }>(`/actions/runs/${run.id}/jobs`);
  return { status: run.status, conclusion: run.conclusion, jobs, url: run.html_url };
}

async function listRuns(query: string): Promise<(ListedRun & { html_url: string })[]> {
  const { workflow_runs: runs } = await github<{
    workflow_runs: (ListedRun & { html_url: string })[];
  }>(`/actions/workflows/deploy-supabase.yml/runs?${query}`);
  return runs;
}

async function thisPushRun(): Promise<Found | undefined> {
  const run = (await listRuns(`event=push&head_sha=${sha}`))[0];
  return run && withJobs(run);
}

async function latestMasterRun(): Promise<Found | undefined> {
  const run = latestDatabaseRun(await listRuns('branch=master&per_page=20'));
  return run && withJobs(run);
}

async function wait(stage: Stage): Promise<void> {
  const isManualRun = !before || /^0+$/.test(before);
  if (isManualRun) {
    console.log('Not a push: nothing to wait for.');
    return;
  }
  const changed = execFileSync('git', ['diff', '--name-only', before, sha ?? 'HEAD'], {
    encoding: 'utf8',
  })
    .split('\n')
    .filter(Boolean);
  const ownRun = shipsDatabase(changed);
  for (;;) {
    const run = ownRun ? await thisPushRun() : await latestMasterRun();
    if (!ownRun && !run) {
      console.log('Deploy Supabase has never run on master: nothing to wait for.');
      return;
    }
    const verdict = databaseVerdict(run, stage);
    if (verdict.kind === 'go') {
      console.log(`The ${stage} database is deployed${run ? ` (${run.url})` : ''}.`);
      return;
    }
    if (verdict.kind === 'fail') {
      const which = ownRun ? 'This push' : 'The latest Deploy Supabase run on master';
      console.log(
        `::error::${which} did not ship: ${verdict.why} ${run?.url ?? ''} The web doesn't deploy ahead of its database: fix that run and re-run it, then re-run this job. To ship a web-only fix anyway, run Deploy web by hand.`,
      );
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
