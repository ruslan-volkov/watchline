import * as path from 'node:path';
import { run } from '@ai-hero/sandcastle';
import { noSandbox } from '@ai-hero/sandcastle/sandboxes/no-sandbox';
import { claudeAgent } from '../shared/common';

// The agent step of agent-implement.yml: build one standalone ticket. The
// workflow has already saved the ticket to /tmp/ticket.md, with the comments of
// people who have write access (an explore run's findings among them), and
// checked out a fresh branch. The agent edits and commits on that branch,
// through the repo's lefthook pre-commit hook, and writes its pull request
// summary to /tmp/pr-body.md. The workflow checks there are commits, pushes and
// opens the draft pull request. The agent holds no GitHub token.
//
// A ticket of a spec goes through implement-spec/build.ts instead, which also
// reads the spec.
//
// No branch strategy is given, so `noSandbox()` uses `head`: the agent works in
// the checkout itself, on the branch the workflow opened.

// Jest, `supabase test db` or a type regeneration can stay quiet for a while.
// Twenty minutes of silence is a hung agent; ten could be a slow test run.
const IDLE_TIMEOUT_SECONDS = 20 * 60;

await run({
  name: 'implement',
  agent: claudeAgent(),
  sandbox: noSandbox(),
  logging: { type: 'stdout' },
  promptFile: path.join(import.meta.dirname, 'prompt.md'),
  idleTimeoutSeconds: IDLE_TIMEOUT_SECONDS,
});
