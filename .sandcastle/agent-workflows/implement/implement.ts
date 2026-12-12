import * as path from 'node:path';
import { run } from '@ai-hero/sandcastle';
import { noSandbox } from '@ai-hero/sandcastle/sandboxes/no-sandbox';
import { AGENT_IDLE_TIMEOUT_SECONDS, claudeAgent } from '../shared/common';

await run({
  name: 'implement',
  agent: claudeAgent(),
  sandbox: noSandbox(),
  logging: { type: 'stdout' },
  promptFile: path.join(import.meta.dirname, 'prompt.md'),
  idleTimeoutSeconds: AGENT_IDLE_TIMEOUT_SECONDS,
});
