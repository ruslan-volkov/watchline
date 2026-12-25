import * as fs from 'node:fs';
import * as path from 'node:path';
import { outputDir, required } from '../shared/common';
import { blockedNote, type CiRun, type GitHub, waitForCi } from './ci-gate';

const CALL_TIMEOUT_MS = 30_000;

const repo = required('GH_REPO');
const token = required('GH_TOKEN');
const prNumber = required('PR_NUMBER');
const sha = required('REVIEWED_SHA');

const call = async (route: string, method: 'GET' | 'POST' = 'GET'): Promise<Response> => {
  const response = await fetch(`https://api.github.com/repos/${repo}${route}`, {
    method,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
    },
    signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`GitHub API ${route}: ${response.status} ${await response.text()}`);
  }
  return response;
};

const read = async <T>(route: string): Promise<T> => (await call(route)).json() as Promise<T>;

interface ListedRun extends Omit<CiRun, 'attempt' | 'url'> {
  run_attempt: number;
  html_url: string;
}

interface ListedJob {
  name: string;
  conclusion: string | null;
  html_url: string;
  steps?: { name: string; conclusion: string | null }[];
}

const notFailed = ['success', 'skipped', 'neutral', null];

const github: GitHub = {
  headSha: async () => (await read<{ head: { sha: string } }>(`/pulls/${prNumber}`)).head.sha,
  runs: async (commit) => {
    const { workflow_runs: runs } = await read<{ workflow_runs: ListedRun[] }>(
      `/actions/runs?head_sha=${commit}&event=pull_request&per_page=100`,
    );
    return runs.map(({ run_attempt: attempt, html_url: url, ...run }) => ({
      ...run,
      attempt,
      url,
    }));
  },
  rerunFailedJobs: async (run) => {
    await call(`/actions/runs/${run.id}/rerun-failed-jobs`, 'POST');
  },
  failedJobs: async (run) => {
    const { jobs } = await read<{ jobs: ListedJob[] }>(`/actions/runs/${run.id}/jobs?per_page=100`);
    return jobs
      .filter((job) => !notFailed.includes(job.conclusion))
      .map((job) => {
        const step = job.steps?.find(({ conclusion }) => conclusion === 'failure');
        return {
          name: `${run.name} / ${job.name}${step ? ` (${step.name})` : ''}`,
          url: job.html_url,
        };
      });
  },
};

const outcome = await waitForCi(sha, {
  github,
  now: Date.now,
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
});

console.log(`CI on ${sha}:`, JSON.stringify(outcome));
if (outcome.kind !== 'green') {
  fs.writeFileSync(path.join(outputDir(), 'ci-note.md'), blockedNote(outcome, sha));
}
fs.appendFileSync(required('GITHUB_OUTPUT'), `ready=${outcome.kind === 'green'}\n`);
