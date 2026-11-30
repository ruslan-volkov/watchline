import * as fs from 'node:fs';
import * as path from 'node:path';
import { claudeCode } from '@ai-hero/sandcastle';

// Shared by every Sandcastle script the agent-*.yml workflows run. Each script
// runs with `npx tsx`, in a GitHub Actions job, with the repository checked out
// as the working directory.

/** Where a script leaves files for the workflow's next step: `$OUTPUT_DIR`, else /tmp. */
export const outputDir = (): string => process.env.OUTPUT_DIR || '/tmp';

export const required = (name: string): string => {
  const value = process.env[name];
  if (!value) {
    console.error(`Missing required env var: ${name}`);
    process.exit(1);
  }
  return value;
};

export const writeJson = (filename: string, value: unknown): void => {
  fs.mkdirSync(outputDir(), { recursive: true });
  fs.writeFileSync(path.join(outputDir(), filename), `${JSON.stringify(value, null, 2)}\n`);
};

/**
 * The model every factory agent runs. `AGENT_MODEL` in the workflow's env
 * overrides it without a code change.
 */
export const agentModel = (): string => process.env.AGENT_MODEL || 'claude-opus-5-5';

/**
 * The one agent every factory workflow runs: Claude Code, signed in with the
 * Claude subscription token in the CLAUDE_CODE_OAUTH_TOKEN secret. To bill the
 * API instead, pass ANTHROPIC_API_KEY here and in the workflow's env.
 *
 * `run()` starts Claude Code with its permission checks skipped, so it can use
 * any tool. The scripts pair it with `noSandbox()`: the agent runs straight on
 * the Actions runner, which is the only isolation there is. See the header of
 * each workflow for what that does and does not protect.
 */
export const claudeAgent = () =>
  claudeCode(agentModel(), {
    env: { CLAUDE_CODE_OAUTH_TOKEN: required('CLAUDE_CODE_OAUTH_TOKEN') },
  });
