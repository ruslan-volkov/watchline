import * as fs from 'node:fs';
import { type RawThread, pendingThreads } from './threads';

// The step of agent-address-comments.yml before any setup: from the pull
// request's review threads, as the workflow's GraphQL query saved them to
// /tmp/address-threads-raw.json, it keeps the ones a person has answered and
// writes them to /tmp/address-threads.json, the agent's input. It sets the
// step output `count`, so the workflow can stop when there are none.

const RAW_PATH = '/tmp/address-threads-raw.json';
const PENDING_PATH = '/tmp/address-threads.json';

const raw = JSON.parse(fs.readFileSync(RAW_PATH, 'utf8'));
const threads: RawThread[] = raw.data.repository.pullRequest.reviewThreads.nodes;
const pending = pendingThreads(threads);

fs.writeFileSync(PENDING_PATH, `${JSON.stringify(pending, null, 2)}\n`);
if (process.env.GITHUB_OUTPUT)
  fs.appendFileSync(process.env.GITHUB_OUTPUT, `count=${pending.length}\n`);

console.log(
  `${threads.length} review thread(s), ${pending.length} answered and waiting for the agent.`,
);
