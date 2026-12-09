// Tells whether a project's CRON_SECRET matches its digest_cron_secret, by SHA-256 hash only
// (docs/deployment.md, Scheduled digest). Exits 1 with an `::error::` line when they don't.
//   npx tsx scripts/compareCronSecret.ts hosted <project-ref> <label>   (reads SUPABASE_ACCESS_TOKEN)
//   npx tsx scripts/compareCronSecret.ts local
// It never prints a secret, nor any raw output of the CLI or the API, which could hold one.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import {
  type CronSecretHashes,
  cronSecretVerdict,
  databaseHashFrom,
  databaseHashQuery,
  functionHashFrom,
  NotAListError,
  type Project,
} from './cronSecret';

/** A failure whose message is ours alone, so it is safe to print. */
class CheckError extends Error {}

function supabaseJson(args: string[], what: string): unknown {
  let stdout: string;
  try {
    stdout = execFileSync('supabase', [...args, '--agent', 'no', '-o', 'json'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (error) {
    const status = (error as { status?: number | null }).status;
    throw new CheckError(`${what} failed (exit code ${status ?? 'unknown'}).`);
  }
  try {
    return JSON.parse(stdout);
  } catch {
    throw new CheckError(`${what} printed something that isn't JSON.`);
  }
}

async function hostedDatabaseHash(ref: string, token: string): Promise<string | undefined> {
  let response: Response;
  try {
    response = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: databaseHashQuery }),
    });
  } catch {
    throw new CheckError('The Management API query endpoint could not be reached.');
  }
  if (!response.ok) {
    throw new CheckError(`The Management API query endpoint answered ${response.status}.`);
  }
  let rows: unknown;
  try {
    rows = await response.json();
  } catch {
    throw new CheckError(
      "The Management API query endpoint answered with something that isn't JSON.",
    );
  }
  return databaseHashFrom(rows);
}

async function hostedHashes(ref: string): Promise<CronSecretHashes> {
  const token = process.env.SUPABASE_ACCESS_TOKEN;
  if (!token) throw new CheckError('SUPABASE_ACCESS_TOKEN is not set.');
  const secrets = supabaseJson(['secrets', 'list', '--project-ref', ref], 'supabase secrets list');
  return {
    functionHash: functionHashFrom(secrets),
    databaseHash: await hostedDatabaseHash(ref, token),
  };
}

function localCronSecret(): string | undefined {
  let env: string;
  try {
    env = readFileSync('supabase/functions/.env', 'utf8');
  } catch {
    return undefined;
  }
  const line = env.split('\n').find((entry) => /^\s*CRON_SECRET\s*=/.test(entry));
  const value = line
    ?.slice(line.indexOf('=') + 1)
    .trim()
    .replace(/^(["'])(.*)\1$/, '$2');
  return value || undefined;
}

function localHashes(): CronSecretHashes {
  const secret = localCronSecret();
  const rows = supabaseJson(['db', 'query', '--local', databaseHashQuery], 'supabase db query');
  return {
    functionHash: secret && createHash('sha256').update(secret, 'utf8').digest('hex'),
    databaseHash: databaseHashFrom(rows),
  };
}

async function main(): Promise<void> {
  const [mode, ref, label] = process.argv.slice(2);
  let project: Project;
  let hashes: CronSecretHashes;
  if (mode === 'hosted' && ref && label) {
    project = { label, ref };
    hashes = await hostedHashes(ref);
  } else if (mode === 'local') {
    project = { label: 'local stack' };
    hashes = localHashes();
  } else {
    console.error('Usage: tsx scripts/compareCronSecret.ts <hosted <project-ref> <label> | local>');
    process.exit(2);
  }
  const verdict = cronSecretVerdict(hashes, project);
  if (verdict.kind === 'fail') {
    console.log(`::error::${verdict.why}`);
    process.exit(1);
  }
  console.log(
    `${project.label}: CRON_SECRET and digest_cron_secret hashes match (${verdict.hashPrefix}…).`,
  );
}

main().catch((error: unknown) => {
  const message =
    error instanceof CheckError || error instanceof NotAListError
      ? error.message
      : 'The check failed unexpectedly.';
  console.log(`::error::Comparing CRON_SECRET with digest_cron_secret: ${message}`);
  process.exit(1);
});
