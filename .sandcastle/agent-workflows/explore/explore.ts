import { Output, run } from '@ai-hero/sandcastle';
import { noSandbox } from '@ai-hero/sandcastle/sandboxes/no-sandbox';
import * as path from 'node:path';
import { AGENT_IDLE_TIMEOUT_SECONDS, claudeAgent, writeJson } from '../shared/common';
import { planSchema } from './plan-schema';

const MAX_RETRIES = 2;

const result = await run({
  name: 'explore',
  agent: claudeAgent(),
  sandbox: noSandbox(),
  logging: { type: 'stdout' },
  promptFile: path.join(import.meta.dirname, 'prompt.md'),
  idleTimeoutSeconds: AGENT_IDLE_TIMEOUT_SECONDS,
  output: Output.object({ tag: 'plan', schema: planSchema, maxRetries: MAX_RETRIES }),
});

writeJson('plan.json', result.output);
console.log(`Plan written: ${result.output.issues.length} issue(s).`);
