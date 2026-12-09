// Whether a Supabase project's CRON_SECRET (which the Edge Functions check the x-cron-secret
// header against) matches the digest_cron_secret Vault secret the pg_cron jobs send. It sees
// SHA-256 hashes only, never a secret. `scripts/compareCronSecret.ts` collects the two hashes.

/** The project the hashes come from. A local stack has no ref. */
export type Project = { label: string; ref?: string };

/** Each side's SHA-256, in hex, or undefined when that side has no secret. */
export type CronSecretHashes = { functionHash?: string; databaseHash?: string };

export type CronSecretVerdict =
  | { kind: 'match'; hashPrefix: string }
  | { kind: 'fail'; why: string };

const shownHashLength = 8;

function normalised(hash: string | undefined): string | undefined {
  const trimmed = hash?.trim().toLowerCase();
  return trimmed ? trimmed : undefined;
}

function fix(project: Project): string {
  const setSecret = project.ref
    ? `with supabase secrets set --project-ref ${project.ref} "CRON_SECRET=<value>"`
    : 'as CRON_SECRET=<value> in supabase/functions/.env, restart `supabase functions serve`';
  return `Fix: copy the digest_cron_secret value from Vault into CRON_SECRET ${setSecret}, then compare the hashes again.`;
}

function problem(functionHash?: string, databaseHash?: string): string {
  const consequence = 'so every scheduled sync-media and daily-digest run gets a 401';
  if (!functionHash && !databaseHash) {
    return `neither the Edge Functions' CRON_SECRET nor Vault's digest_cron_secret is set, ${consequence}. Create digest_cron_secret with vault.create_secret first (docs/deployment.md).`;
  }
  if (!functionHash) return `the Edge Functions have no CRON_SECRET, ${consequence}.`;
  if (!databaseHash) {
    return `Vault has no digest_cron_secret, ${consequence}. Create it with vault.create_secret first (docs/deployment.md).`;
  }
  return `the Edge Functions' CRON_SECRET and Vault's digest_cron_secret differ, ${consequence} while cron.job_run_details reports success.`;
}

export function cronSecretVerdict(hashes: CronSecretHashes, project: Project): CronSecretVerdict {
  const functionHash = normalised(hashes.functionHash);
  const databaseHash = normalised(hashes.databaseHash);
  if (functionHash && functionHash === databaseHash) {
    return { kind: 'match', hashPrefix: functionHash.slice(0, shownHashLength) };
  }
  return {
    kind: 'fail',
    why: `${project.label}: ${problem(functionHash, databaseHash)} ${fix(project)}`,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** Output that is not a list. Its message holds none of that output, so it is safe to print. */
export class NotAListError extends Error {}

function asList(value: unknown, what: string): unknown[] {
  if (!Array.isArray(value)) throw new NotAListError(`${what} is not a list.`);
  return value;
}

/** The CRON_SECRET entry of `supabase secrets list -o json`, whose value is already a SHA-256. */
export function functionHashFrom(secretsList: unknown): string | undefined {
  const entry = asList(secretsList, 'The output of supabase secrets list').find(
    (secret) => isRecord(secret) && secret.name === 'CRON_SECRET',
  );
  return isRecord(entry) && typeof entry.value === 'string' ? entry.value : undefined;
}

/** The query that hashes digest_cron_secret inside the database, so the secret never leaves it. */
export const databaseHashQuery =
  "select encode(sha256(convert_to(decrypted_secret, 'UTF8')), 'hex') as hash from vault.decrypted_secrets where name = 'digest_cron_secret'";

/** The hash from the rows `databaseHashQuery` returns. */
export function databaseHashFrom(rows: unknown): string | undefined {
  const [row] = asList(rows, 'The answer to the Vault query');
  return isRecord(row) && typeof row.hash === 'string' ? row.hash : undefined;
}
