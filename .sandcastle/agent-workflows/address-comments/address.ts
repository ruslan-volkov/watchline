import * as fs from 'node:fs';
import * as path from 'node:path';
import { Output, run } from '@ai-hero/sandcastle';
import { noSandbox } from '@ai-hero/sandcastle/sandboxes/no-sandbox';
import {
  AGENT_IDLE_TIMEOUT_SECONDS,
  claudeAgent,
  outputDir,
  required,
  writeJson,
} from '../shared/common';
import { addressedSchema } from './address-schema';
import { type PendingThread, replyBody, withDecisions } from './threads';

const MAX_RETRIES = 2;
const THREADS_PATH = '/tmp/address-threads.json';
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
  idleTimeoutSeconds: AGENT_IDLE_TIMEOUT_SECONDS,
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
