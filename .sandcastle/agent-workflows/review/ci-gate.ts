const MINUTE = 60_000;
const POLL_MS = 20_000;
const START_LIMIT_MS = 5 * MINUTE;
const TOTAL_LIMIT_MS = 25 * MINUTE;

const CI_WORKFLOW = '.github/workflows/ci.yml';
const AGENT_WORKFLOWS = '.github/workflows/agent-';
const PASSING = ['success', 'skipped', 'neutral'];

export interface CiRun {
  id: number;
  path: string;
  name: string;
  event: string;
  status: string;
  conclusion: string | null;
  attempt: number;
  url: string;
}

export interface CiLink {
  name: string;
  url: string;
}

export interface GitHub {
  headSha: () => Promise<string>;
  runs: (sha: string) => Promise<CiRun[]>;
  rerunFailedJobs: (run: CiRun) => Promise<void>;
  failedJobs: (run: CiRun) => Promise<CiLink[]>;
}

export type BlockedOutcome =
  | { kind: 'red'; failed: readonly CiLink[] }
  | { kind: 'timeout'; pending: readonly CiLink[] }
  | { kind: 'missing' }
  | { kind: 'moved' };

export type CiOutcome = { kind: 'green' } | BlockedOutcome;

interface Waiting {
  github: GitHub;
  now: () => number;
  sleep: (ms: number) => Promise<void>;
}

const linkTo = ({ name, url }: CiRun): CiLink => ({ name, url });

const newestPerWorkflow = (runs: CiRun[]): CiRun[] => {
  const newest = new Map<string, CiRun>();
  for (const run of runs) {
    if (run.event !== 'pull_request' || run.path.startsWith(AGENT_WORKFLOWS)) continue;
    const seen = newest.get(run.path);
    if (!seen || run.id > seen.id) newest.set(run.path, run);
  }
  return [...newest.values()];
};

export const waitForCi = async (
  sha: string,
  { github, now, sleep }: Waiting,
): Promise<CiOutcome> => {
  const start = now();
  const attemptsRerun = new Map<number, number>();
  const refusedRerun = new Set<number>();
  let ciStarted: boolean | undefined;
  let pending: CiRun[] = [];

  const isPending = (run: CiRun): boolean =>
    run.status !== 'completed' ||
    (!refusedRerun.has(run.id) && run.attempt <= (attemptsRerun.get(run.id) ?? 0));

  const rerunOnce = async (run: CiRun): Promise<void> => {
    attemptsRerun.set(run.id, run.attempt);
    try {
      await github.rerunFailedJobs(run);
      console.log(`${run.name} failed. Re-running its failed jobs once: ${run.url}`);
    } catch (error) {
      refusedRerun.add(run.id);
      console.error(`Could not re-run ${run.name}:`, error);
    }
  };

  const poll = async (): Promise<CiOutcome | undefined> => {
    if ((await github.headSha()) !== sha) return { kind: 'moved' };
    const runs = newestPerWorkflow(await github.runs(sha));
    ciStarted = runs.some((run) => run.path.startsWith(CI_WORKFLOW));

    const failed = runs.filter(
      (run) => !isPending(run) && !PASSING.includes(run.conclusion ?? 'none'),
    );
    for (const run of failed) if (!attemptsRerun.has(run.id)) await rerunOnce(run);

    pending = runs.filter(isPending);
    if (!ciStarted || pending.length > 0) return undefined;
    if (failed.length === 0) return { kind: 'green' };
    const jobs = await Promise.all(
      failed.map(async (run) => {
        const found = await github.failedJobs(run);
        return found.length > 0 ? found : [linkTo(run)];
      }),
    );
    return { kind: 'red', failed: jobs.flat() };
  };

  for (;;) {
    try {
      const outcome = await poll();
      if (outcome) return outcome;
    } catch (error) {
      console.error('Could not read the state of CI:', error);
    }
    const waited = now() - start + POLL_MS;
    if (ciStarted === false && waited > START_LIMIT_MS) return { kind: 'missing' };
    if (waited > TOTAL_LIMIT_MS) return { kind: 'timeout', pending: pending.map(linkTo) };
    await sleep(POLL_MS);
  }
};

const listed = (links: readonly CiLink[]): string =>
  links.map(({ name, url }) => `\n- [${name}](${url})`).join('');

const reason = (outcome: BlockedOutcome, commit: string): string => {
  switch (outcome.kind) {
    case 'red':
      return `CI is red on \`${commit}\`, and stayed red when its failed jobs were re-run once:\n${listed(outcome.failed)}`;
    case 'timeout':
      return `CI did not finish on \`${commit}\` in the time this run waits for it.${outcome.pending.length > 0 ? ` Still running:\n${listed(outcome.pending)}` : ''}`;
    case 'missing':
      return `CI never started on \`${commit}\`. It runs only on a pull request into \`master\` with no merge conflict.`;
    case 'moved':
      return `The branch moved while this run waited for CI, so \`${commit}\`, the commit it reviewed, is no longer the head.`;
  }
};

export const blockedNote = (outcome: BlockedOutcome, sha: string): string =>
  `## Not marked ready\n\n${reason(outcome, sha.slice(0, 7))}\n\nLabelled \`agent:blocked\`. To retry, fix or re-run what is wrong, then add \`agent:review\` again.\n`;
