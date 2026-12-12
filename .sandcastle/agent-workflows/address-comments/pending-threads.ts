import * as fs from 'node:fs';
import { type RawThread, pendingThreads } from './threads';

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
