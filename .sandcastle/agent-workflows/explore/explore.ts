import { Output, run } from '@ai-hero/sandcastle';
import { noSandbox } from '@ai-hero/sandcastle/sandboxes/no-sandbox';
import * as path from 'node:path';
import { claudeAgent, writeJson } from '../shared/common';
import { planSchema } from './plan-schema';

// The agent step of agent-explore.yml. The workflow has saved the batch, every
// open issue labelled `agent:explore` with its collaborators' comments, to
// /tmp/explore/issues.json. The agent reads the issues and the code they touch,
// and ends with one <plan> block. It edits nothing and holds no GitHub token:
// the apply job checks the plan, then posts the comments and moves the labels.
//
// This script writes the plan to $OUTPUT_DIR/plan.json for that job.

const MAX_RETRIES = 2;
// The agent explores each group of issues with a sub-agent, and may run Jest
// to check a claim; either can stay quiet for a while.
const IDLE_TIMEOUT_SECONDS = 20 * 60;

const result = await run({
  name: 'explore',
  agent: claudeAgent(),
  sandbox: noSandbox(),
  logging: { type: 'stdout' },
  promptFile: path.join(import.meta.dirname, 'prompt.md'),
  idleTimeoutSeconds: IDLE_TIMEOUT_SECONDS,
  output: Output.object({ tag: 'plan', schema: planSchema, maxRetries: MAX_RETRIES }),
});

writeJson('plan.json', result.output);
console.log(`Plan written: ${result.output.issues.length} issue(s).`);
