import { standardSchema } from '../shared/standard-schema';

export const OUTCOMES = ['done', 'open'] as const;

export type Outcome = (typeof OUTCOMES)[number];

export interface AddressedThread {
  id: string;
  outcome: Outcome;
  reply: string;
  commits: string[];
  decision: string | null;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim() !== '';

const SHA = /^[0-9a-f]{7,40}$/;

const parseThread = (value: unknown, index: number): AddressedThread => {
  const at = `threads[${index}]`;
  if (!isRecord(value)) throw new Error(`${at} must be an object.`);
  const { id, outcome, reply, commits, decision } = value;
  if (!isNonEmptyString(id)) throw new Error(`${at}.id must be the thread's id.`);
  if (typeof outcome !== 'string' || !(OUTCOMES as readonly string[]).includes(outcome)) {
    throw new Error(`${at}.outcome must be one of: ${OUTCOMES.join(', ')}.`);
  }
  if (!isNonEmptyString(reply)) throw new Error(`${at}.reply must be a non-empty string.`);
  if (
    !Array.isArray(commits) ||
    !commits.every((sha) => typeof sha === 'string' && SHA.test(sha))
  ) {
    throw new Error(`${at}.commits must be an array of commit SHAs (empty when you made none).`);
  }
  if (decision !== null && !isNonEmptyString(decision)) {
    throw new Error(`${at}.decision must be a sentence or null.`);
  }
  if (outcome === 'open' && decision !== null) {
    throw new Error(`${at} is "open", so its decision must be null: nothing was decided yet.`);
  }
  return {
    id,
    outcome: outcome as Outcome,
    reply: reply.trim(),
    commits,
    decision: decision === null ? null : decision.trim(),
  };
};

export const parseAddressed =
  (ids: string[]) =>
  (value: unknown): AddressedThread[] => {
    if (!isRecord(value) || !Array.isArray(value.threads)) {
      throw new Error('The answer must be a JSON object with a "threads" array.');
    }
    const threads = value.threads.map(parseThread);
    const seen = new Set<string>();
    for (const { id } of threads) {
      if (!ids.includes(id))
        throw new Error(`Thread ${id} is not one of the threads you were given.`);
      if (seen.has(id)) throw new Error(`Thread ${id} is answered more than once.`);
      seen.add(id);
    }
    const missing = ids.filter((id) => !seen.has(id));
    if (missing.length > 0) throw new Error(`These threads have no answer: ${missing.join(', ')}.`);
    return threads;
  };

export const addressedSchema = (ids: string[]) => standardSchema(parseAddressed(ids));
