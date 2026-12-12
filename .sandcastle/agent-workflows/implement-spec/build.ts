import * as path from 'node:path';
import { run } from '@ai-hero/sandcastle';
import { noSandbox } from '@ai-hero/sandcastle/sandboxes/no-sandbox';
import { AGENT_IDLE_TIMEOUT_SECONDS, claudeAgent } from '../shared/common';

await run({
  name: 'build-ticket',
  agent: claudeAgent(),
  sandbox: noSandbox(),
  logging: { type: 'stdout' },
  promptFile: path.join(import.meta.dirname, 'build-prompt.md'),
  idleTimeoutSeconds: AGENT_IDLE_TIMEOUT_SECONDS,
});
