import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { Output, run } from '@ai-hero/sandcastle';
import { noSandbox } from '@ai-hero/sandcastle/sandboxes/no-sandbox';
import { claudeAgent, required, writeJson } from '../shared/common';
import { commentableLines, renderVerdict, reviewRequest, splitComments } from './review-output';
import { reviewSchema } from './review-schema';

// The agent step of agent-review.yml. The workflow has checked the pull
// request out at its head, on its branch, and saved the ticket it closes to
// /tmp/review-spec.md. The agent reviews the diff against `origin/$BASE_REF`
// with the repo's code-review skill, fixes what it can as commits on that
// branch (through the lefthook pre-commit hook), and ends with one <review>
// block. It holds no GitHub token: the workflow pushes and posts.
//
// This script then writes what the workflow's later steps read:
//   /tmp/review-verdict.md            the verdict comment, `## Standards:` first
//   $OUTPUT_DIR/review-comments.json  the inline review, every comment on a
//                                     line the final diff touches
//
// No branch strategy is given, so `noSandbox()` uses `head`: the agent works in
// the checkout itself, on the pull request's branch.

const MAX_RETRIES = 2;
// The code-review skill runs two sub-agents, and a fix runs Jest or pgTAP;
// either can stay quiet for a while.
const IDLE_TIMEOUT_SECONDS = 20 * 60;
const VERDICT_PATH = '/tmp/review-verdict.md';

const baseRef = required('BASE_REF');
const prNumber = required('PR_NUMBER');

const git = (...args: string[]): string =>
  execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

const result = await run({
  name: 'review',
  agent: claudeAgent(),
  sandbox: noSandbox(),
  logging: { type: 'stdout' },
  promptFile: path.join(import.meta.dirname, 'prompt.md'),
  promptArgs: { BASE_REF: baseRef, PR_NUMBER: prNumber },
  idleTimeoutSeconds: IDLE_TIMEOUT_SECONDS,
  output: Output.object({ tag: 'review', schema: reviewSchema, maxRetries: MAX_RETRIES }),
});

// The diff as it stands after the review's own commits: that is what the pull
// request (or the fallback one, if the push is rejected) will show, and what
// the inline comments are posted against.
const head = git('rev-parse', 'HEAD').trim();
const diff = git('diff', '--no-color', '--no-ext-diff', '-U3', `origin/${baseRef}...HEAD`);
const { inline, outside } = splitComments(result.output.comments, commentableLines(diff));

fs.writeFileSync(VERDICT_PATH, renderVerdict(result.output, outside));
writeJson('review-comments.json', reviewRequest(inline, head));

console.log(
  `Review written: standards ${result.output.standards.verdict}, spec ${result.output.spec.verdict}, ` +
    `${result.output.fixed.length} fixed, ${inline.length} inline comment(s), ${outside.length} outside the diff.`,
);
