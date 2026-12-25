import { execFileSync, spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { Output, run } from '@ai-hero/sandcastle';
import { noSandbox } from '@ai-hero/sandcastle/sandboxes/no-sandbox';
import { AGENT_IDLE_TIMEOUT_SECONDS, claudeAgent, required, writeJson } from '../shared/common';
import { type Check, ciChecks, touchesDatabase } from './ci-checks';
import { type FailedCheck, repairChecks } from './repair-checks';
import { commentableLines, renderVerdict, reviewRequest, splitComments } from './review-output';
import { type Review, reviewSchema } from './review-schema';

const MAX_RETRIES = 2;
const VERDICT_PATH = '/tmp/review-verdict.md';
const PREVIOUS_REVIEW_PATH = '/tmp/review-previous.json';
const FAILED_CHECKS_PATH = '/tmp/review-failed-checks.md';
const CHECKS_AND_REPAIRS_END_MS = 32 * 60_000;
const OUTPUT_TAIL = 12_000;

const baseRef = required('BASE_REF');
const prNumber = required('PR_NUMBER');
const headSha = required('HEAD_SHA');

const startedAt = Date.now();
const timeLeft = (): number => CHECKS_AND_REPAIRS_END_MS - (Date.now() - startedAt);

const git = (...args: string[]): string =>
  execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

const runAgent = async (name: string, prompt: string, signal?: AbortSignal): Promise<Review> => {
  const { output } = await run({
    name,
    agent: claudeAgent(),
    sandbox: noSandbox(),
    logging: { type: 'stdout' },
    promptFile: path.join(import.meta.dirname, prompt),
    promptArgs: { BASE_REF: baseRef, PR_NUMBER: prNumber },
    idleTimeoutSeconds: AGENT_IDLE_TIMEOUT_SECONDS,
    output: Output.object({ tag: 'review', schema: reviewSchema, maxRetries: MAX_RETRIES }),
    signal,
  });
  return output;
};

const everythingCommitted: Check = {
  name: 'Everything is committed',
  command: 'git status --short; test -z "$(git status --porcelain)"',
};

const failureOf = ({ name, command }: Check): FailedCheck[] => {
  console.log(`::group::${name}: ${command}`);
  const { CLAUDE_CODE_OAUTH_TOKEN: _, ...env } = process.env;
  const { status, stdout, stderr, error } = spawnSync('bash', ['-eo', 'pipefail', '-c', command], {
    encoding: 'utf8',
    env,
    maxBuffer: 64 * 1024 * 1024,
    timeout: Math.max(timeLeft(), 1),
  });
  const output = [stdout, stderr, error?.message].filter(Boolean).join('\n');
  console.log(`${output}\n::endgroup::`);
  if (status === 0) return [];
  console.log(`Failed: ${name}`);
  return [{ name: `${name} (\`${command}\`)`, output: output.slice(-OUTPUT_TAIL) }];
};

const runChecks = (): FailedCheck[] => {
  const changed = git('diff', '--name-only', `origin/${baseRef}...HEAD`).split('\n');
  const checks = ciChecks(fs.readFileSync('.github/workflows/ci.yml', 'utf8'), {
    database: touchesDatabase(changed),
  });
  return [everythingCommitted, ...checks].flatMap(failureOf);
};

const repair = (review: Review, failed: FailedCheck[]): Promise<Review> => {
  fs.writeFileSync(PREVIOUS_REVIEW_PATH, JSON.stringify(review, null, 2));
  fs.writeFileSync(
    FAILED_CHECKS_PATH,
    failed.map(({ name, output }) => `# ${name}\n\n${output}\n`).join('\n'),
  );
  return runAgent('repair', 'repair-prompt.md', AbortSignal.timeout(timeLeft()));
};

const firstReview = await runAgent('review', 'prompt.md');
const madeCommits = git('rev-parse', 'HEAD').trim() !== headSha;
const { review, failed } =
  madeCommits && timeLeft() > 0
    ? await repairChecks({ review: firstReview, runChecks, repair, timeLeft })
    : { review: firstReview, failed: [] };

// The diff as it stands after the review's own commits: that is what the pull
// request (or the fallback one, if the push is rejected) will show, and what
// the inline comments are posted against.
const head = git('rev-parse', 'HEAD').trim();
const diff = git('diff', '--no-color', '--no-ext-diff', '-U3', `origin/${baseRef}...HEAD`);
const { inline, outside } = splitComments(review.comments, commentableLines(diff));

fs.writeFileSync(VERDICT_PATH, renderVerdict(review, outside, failed));
writeJson('review-comments.json', reviewRequest(inline, head));

console.log(
  `Review written: standards ${review.standards.verdict}, spec ${review.spec.verdict}, ` +
    `${review.fixed.length} fixed, ${inline.length} inline comment(s), ${outside.length} outside the diff.`,
);
