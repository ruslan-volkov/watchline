import { Output, run } from '@ai-hero/sandcastle';
import { noSandbox } from '@ai-hero/sandcastle/sandboxes/no-sandbox';
import * as path from 'node:path';
import { claudeAgent, writeJson } from '../shared/common';
import { ticketsSchema } from './tickets-schema';

// The agent step of agent-implement-spec.yml's decompose job. The workflow has saved the spec issue,
// with its collaborators' comments, to /tmp/spec.md. The agent cuts it into
// tickets the way the /to-tickets skill does, and ends with one <tickets>
// block. It writes no code and holds no GitHub token: the publish job creates
// the issues, and the chain then builds them.
//
// This script writes the plan to $OUTPUT_DIR/tickets.json for that job.

const MAX_RETRIES = 2;
// Reading a large area of the code can stay quiet for a while.
const IDLE_TIMEOUT_SECONDS = 20 * 60;

const result = await run({
  name: 'decompose',
  agent: claudeAgent(),
  sandbox: noSandbox(),
  logging: { type: 'stdout' },
  promptFile: path.join(import.meta.dirname, 'prompt.md'),
  idleTimeoutSeconds: IDLE_TIMEOUT_SECONDS,
  output: Output.object({ tag: 'tickets', schema: ticketsSchema, maxRetries: MAX_RETRIES }),
});

writeJson('tickets.json', result.output);
console.log(`Tickets written: ${result.output.tickets.length}.`);
