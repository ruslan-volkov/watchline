import * as fs from 'node:fs';
import * as path from 'node:path';
import { claudeCode } from '@ai-hero/sandcastle';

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

// Jest, `supabase test db` or a type regeneration can stay quiet for a while.
// Twenty minutes of silence is a hung agent; ten could be a slow test run.
export const AGENT_IDLE_TIMEOUT_SECONDS = 20 * 60;

export const agentModel = (): string => process.env.AGENT_MODEL || 'claude-opus-5-5';

export const claudeAgent = () =>
  claudeCode(agentModel(), {
    env: { CLAUDE_CODE_OAUTH_TOKEN: required('CLAUDE_CODE_OAUTH_TOKEN') },
  });
