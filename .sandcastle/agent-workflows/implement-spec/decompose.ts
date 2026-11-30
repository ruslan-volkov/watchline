import * as path from 'node:path';
import { Output, run } from '@ai-hero/sandcastle';
import { noSandbox } from '@ai-hero/sandcastle/sandboxes/no-sandbox';
import { claudeAgent, writeJson } from '../shared/common';
import { queueSchema } from './decomposition-schema';

// LOOP ONE of agent-implement-spec.yml. Reads the spec the workflow saved to
// /tmp/spec.md and writes the queue to $OUTPUT_DIR/queue.json. It writes
// tickets, not code, and holds no GitHub token: the workflow's next step is the
// one that creates the issues.
//
// The agent ends with one <queue> block. Sandcastle parses it and validates it
// with queueSchema; when that fails it resumes the same session, tells the
// agent what was wrong, and asks again, up to MAX_RETRIES more times.

const MAX_RETRIES = 2;

const result = await run({
  name: 'decompose',
  agent: claudeAgent(),
  sandbox: noSandbox(),
  logging: { type: 'stdout' },
  promptFile: path.join(import.meta.dirname, 'decompose-prompt.md'),
  output: Output.object({ tag: 'queue', schema: queueSchema, maxRetries: MAX_RETRIES }),
});

writeJson('queue.json', result.output);
console.log(`Queue written: ${result.output.tickets.length} ticket(s).`);
