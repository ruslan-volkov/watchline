import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { type Change, type DeployJob, deployPlan } from './databaseDeploy';
import { github } from './github';

const runsToSearch = 30;

const [stage, pendingFile] = process.argv.slice(2);
const { GITHUB_SHA: sha, GITHUB_EVENT_NAME: event, GITHUB_OUTPUT: output } = process.env;
if ((stage !== 'staging' && stage !== 'production') || !pendingFile || !sha || !output) {
  console.error(
    'Usage, in GitHub Actions: tsx scripts/planDatabaseDeploy.ts <staging|production> <file listing the pending migrations>',
  );
  process.exit(2);
}

async function recentJobs(): Promise<DeployJob[]> {
  const { workflow_runs: runs } = await github<{ workflow_runs: { id: number }[] }>(
    `/actions/workflows/deploy-supabase.yml/runs?branch=master&per_page=${runsToSearch}`,
  );
  const pages = await Promise.all(
    runs.map((run) =>
      github<{ jobs: DeployJob[] }>(`/actions/runs/${run.id}/jobs?filter=all&per_page=100`),
    ),
  );
  return pages.flatMap((page) => page.jobs);
}

function git(...args: string[]): string {
  return execFileSync('git', args, { encoding: 'utf8' });
}

function isInCheckout(commit: string): boolean {
  try {
    execFileSync('git', ['cat-file', '-e', `${commit}^{commit}`], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function changesUpTo(head: string): (since: string) => Change[] | undefined {
  return (since) => {
    if (!isInCheckout(since)) return undefined;
    return git('diff', '--no-renames', '--name-status', since, head, '--', 'supabase')
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        const [status, path = ''] = line.split('\t');
        return { path, added: status === 'A' };
      });
  };
}

async function main(target: 'staging' | 'production', head: string, outputFile: string) {
  const plan = deployPlan({
    jobs: await recentJobs(),
    stage: target,
    trigger: event === 'push' ? 'push' : 'by hand',
    pending: readFileSync(pendingFile, 'utf8').split('\n').filter(Boolean),
    changesSince: changesUpTo(head),
  });
  if (plan.kind === 'drift') {
    console.log(
      `::error::The ${target} project and the files have drifted since ${plan.since}, the last commit whose migrations shipped there. Added since but not pending: ${plan.missing.join(' ') || 'none'}. Pending but not added since: ${plan.unexpected.join(' ') || 'none'}. A person checks before anything ships.`,
    );
    process.exit(1);
  }
  console.log(`${target}: ${plan.functions ? 'deploying' : 'skipping'} functions, ${plan.why}.`);
  appendFileSync(outputFile, `functions=${plan.functions}\n`);
}

main(stage, sha, output).catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
