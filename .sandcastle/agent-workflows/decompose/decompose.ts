import { Output, run } from '@ai-hero/sandcastle';
import { noSandbox } from '@ai-hero/sandcastle/sandboxes/no-sandbox';
import * as path from 'node:path';
import { AGENT_IDLE_TIMEOUT_SECONDS, claudeAgent, writeJson } from '../shared/common';
import { ticketsSchema } from './tickets-schema';

const MAX_RETRIES = 2;

const result = await run({
  name: 'decompose',
  agent: claudeAgent(),
  sandbox: noSandbox(),
  logging: { type: 'stdout' },
  promptFile: path.join(import.meta.dirname, 'prompt.md'),
  idleTimeoutSeconds: AGENT_IDLE_TIMEOUT_SECONDS,
  output: Output.object({ tag: 'tickets', schema: ticketsSchema, maxRetries: MAX_RETRIES }),
});

writeJson('tickets.json', result.output);
console.log(`Tickets written: ${result.output.tickets.length}.`);
