import * as fs from 'node:fs';
import * as path from 'node:path';
import { Output, run } from '@ai-hero/sandcastle';
import { noSandbox } from '@ai-hero/sandcastle/sandboxes/no-sandbox';
import { claudeAgent, outputDir, required, writeJson } from '../shared/common';
import { addressedSchema } from './address-schema';
import { type PendingThread, replyBody, withDecisions } from './threads';

// The agent step of agent-address-comments.yml. The workflow has checked the
// pull request out at its head, on its branch, and saved the threads a person
// has answered to /tmp/address-threads.json and the ticket the pull request
// closes to /tmp/address-spec.md. The agent carries out each answer as commits
// on that branch, or replies asking again, and ends with one <addressed> block.
// It holds no GitHub token: the workflow pushes, replies and resolves.
//
// This script then writes what the workflow's later steps read:
//   $OUTPUT_DIR/address-replies.json    [{ threadId, body, resolve }], one per thread
//   $OUTPUT_DIR/address-ticket-body.md  the ticket's body with the new decisions,
//                                       only when there are some and a ticket

const MAX_RETRIES = 2;
const IDLE_TIMEOUT_SECONDS = 20 * 60;
const THREADS_PATH = '/tmp/address-threads.json';
/** The ticket's raw body, saved by the workflow when the pull request closes one. */
const TICKET_BODY_PATH = '/tmp/address-ticket-body.md';

const baseRef = required('BASE_REF');
const prNumber = required('PR_NUMBER');

const threads: PendingThread[] = JSON.parse(fs.readFileSync(THREADS_PATH, 'utf8'));

const result = await run({
  name: 'address-comments',
  agent: claudeAgent(),
  sandbox: noSandbox(),
  logging: { type: 'stdout' },
  promptFile: path.join(import.meta.dirname, 'prompt.md'),
  promptArgs: { BASE_REF: baseRef, PR_NUMBER: prNumber },
  idleTimeoutSeconds: IDLE_TIMEOUT_SECONDS,
  output: Output.object({
    tag: 'addressed',
    schema: addressedSchema(threads.map((thread) => thread.id)),
    maxRetries: MAX_RETRIES,
  }),
});

writeJson(
  'address-replies.json',
  result.output.map((thread) => ({
    threadId: thread.id,
    body: replyBody(thread),
    resolve: thread.outcome === 'done',
  })),
);

const decisions = result.output.flatMap((thread) =>
  thread.decision === null ? [] : [thread.decision],
);
if (decisions.length > 0 && fs.existsSync(TICKET_BODY_PATH)) {
  const body = fs.readFileSync(TICKET_BODY_PATH, 'utf8');
  fs.writeFileSync(
    path.join(outputDir(), 'address-ticket-body.md'),
    withDecisions(body, decisions, Number(prNumber)),
  );
}

const done = result.output.filter((thread) => thread.outcome === 'done').length;
console.log(
  `Addressed ${result.output.length} thread(s): ${done} done, ${result.output.length - done} left open, ` +
    `${decisions.length} decision(s) for the ticket.`,
);
