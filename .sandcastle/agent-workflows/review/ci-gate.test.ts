import { blockedNote, type CiRun, type GitHub, waitForCi } from './ci-gate';

const SHA = 'e647608ecff7680ba5a6fa855fad9e01eae76df9';
const MINUTE = 60_000;

const ciRun = (overrides: Partial<CiRun> = {}): CiRun => ({
  id: 1,
  path: '.github/workflows/ci.yml',
  name: 'CI',
  event: 'pull_request',
  status: 'completed',
  conclusion: 'success',
  attempt: 1,
  url: 'https://github.test/runs/1',
  ...overrides,
});
const e2eRun = (overrides: Partial<CiRun> = {}) =>
  ciRun({
    id: 2,
    path: '.github/workflows/e2e-web.yml',
    name: 'E2E web',
    url: 'https://github.test/runs/2',
    ...overrides,
  });

const failedJob = { name: 'CI / check (Package exports)', url: 'https://github.test/jobs/9' };

const wait = async (polls: CiRun[][], overrides: Partial<GitHub> = {}) => {
  let elapsed = 0;
  let poll = 0;
  const reruns: number[] = [];
  const outcome = await waitForCi(SHA, {
    github: {
      headSha: async () => SHA,
      runs: async () => polls[Math.min(poll++, polls.length - 1)] ?? [],
      rerunFailedJobs: async (run) => {
        reruns.push(run.id);
      },
      failedJobs: async () => [failedJob],
      ...overrides,
    },
    now: () => elapsed,
    sleep: async (ms) => {
      elapsed += ms;
    },
  });
  return { outcome, reruns, elapsed };
};

describe('waitForCi', () => {
  it('is green once every run on the commit has passed', async () => {
    const { outcome, reruns } = await wait([
      [],
      [ciRun({ status: 'in_progress', conclusion: null }), e2eRun()],
      [ciRun(), e2eRun()],
    ]);

    expect(outcome).toEqual({ kind: 'green' });
    expect(reruns).toEqual([]);
  });

  it('counts a skipped run as fine', async () => {
    const { outcome } = await wait([[ciRun(), e2eRun({ conclusion: 'skipped' })]]);

    expect(outcome).toEqual({ kind: 'green' });
  });

  it('ignores the agent workflows, its own run among them, and runs of other events', async () => {
    const { outcome } = await wait([
      [
        ciRun(),
        ciRun({
          id: 7,
          path: '.github/workflows/agent-review.yml',
          status: 'in_progress',
          conclusion: null,
        }),
        ciRun({ id: 8, event: 'workflow_dispatch', conclusion: 'failure' }),
      ],
    ]);

    expect(outcome).toEqual({ kind: 'green' });
  });

  it('reads only the newest run of a workflow', async () => {
    const { outcome } = await wait([[ciRun({ id: 3 }), ciRun({ id: 1, conclusion: 'cancelled' })]]);

    expect(outcome).toEqual({ kind: 'green' });
  });

  it('re-runs a failure once and is green when the second attempt passes', async () => {
    const { outcome, reruns } = await wait([
      [ciRun({ conclusion: 'failure' })],
      [ciRun({ conclusion: 'failure' })],
      [ciRun({ attempt: 2, status: 'queued', conclusion: null })],
      [ciRun({ attempt: 2 })],
    ]);

    expect(outcome).toEqual({ kind: 'green' });
    expect(reruns).toEqual([1]);
  });

  it('is red, naming the job, when the re-run fails too', async () => {
    const { outcome, reruns } = await wait([
      [ciRun({ conclusion: 'failure' }), e2eRun()],
      [ciRun({ attempt: 2, conclusion: 'failure' }), e2eRun()],
    ]);

    expect(outcome).toEqual({ kind: 'red', failed: [failedJob] });
    expect(reruns).toEqual([1]);
  });

  it('is red when GitHub refuses the re-run', async () => {
    const { outcome } = await wait([[ciRun({ conclusion: 'startup_failure' })]], {
      rerunFailedJobs: async () => {
        throw new Error('403');
      },
      failedJobs: async () => [],
    });

    expect(outcome).toEqual({
      kind: 'red',
      failed: [{ name: 'CI', url: 'https://github.test/runs/1' }],
    });
  });

  it('gives up after 25 minutes and names what was still running', async () => {
    const { outcome, elapsed } = await wait([
      [ciRun(), e2eRun({ status: 'in_progress', conclusion: null })],
    ]);

    expect(outcome).toEqual({
      kind: 'timeout',
      pending: [{ name: 'E2E web', url: 'https://github.test/runs/2' }],
    });
    expect(elapsed).toBeLessThanOrEqual(25 * MINUTE);
  });

  it('gives up after 5 minutes when CI never starts, whatever else ran', async () => {
    const { outcome, elapsed } = await wait([[e2eRun()]]);

    expect(outcome).toEqual({ kind: 'missing' });
    expect(elapsed).toBeLessThanOrEqual(6 * MINUTE);
  });

  it('is not green for a commit that is no longer the head', async () => {
    const { outcome } = await wait([[ciRun()]], { headSha: async () => 'someone-elses-push' });

    expect(outcome).toEqual({ kind: 'moved' });
  });

  it('rides out a failed GitHub call', async () => {
    let calls = 0;
    const { outcome } = await wait([], {
      runs: async () => {
        calls += 1;
        if (calls === 1) throw new Error('502');
        return [ciRun()];
      },
    });

    expect(outcome).toEqual({ kind: 'green' });
  });
});

describe('waitForCi without GitHub', () => {
  it('does not say CI never started when it could not look', async () => {
    const { outcome } = await wait([], {
      runs: async () => {
        throw new Error('403');
      },
    });

    expect(outcome).toEqual({ kind: 'timeout', pending: [] });
  });
});

describe('blockedNote', () => {
  it('links the failed job and says how to retry', () => {
    const note = blockedNote({ kind: 'red', failed: [failedJob] }, SHA);

    expect(note).toContain('[CI / check (Package exports)](https://github.test/jobs/9)');
    expect(note).toContain('e647608');
    expect(note).toContain('add `agent:review` again');
  });

  it.each([
    [{ kind: 'timeout', pending: [] } as const, 'did not finish'],
    [{ kind: 'missing' } as const, 'never started'],
    [{ kind: 'moved' } as const, 'moved'],
  ])('explains %j', (outcome, text) => {
    const note = blockedNote(outcome, SHA);

    expect(note).toContain(text);
    expect(note).toContain('add `agent:review` again');
  });
});
