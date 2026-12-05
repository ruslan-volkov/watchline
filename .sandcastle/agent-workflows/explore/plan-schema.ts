import { standardSchema } from '../shared/standard-schema';

// The plan the explore run hands back. explore.ts writes it to plan.json, and
// the apply job in agent-explore.yml checks the whole plan against the batch,
// then does what it says, branching on `tag`.

/** The calls the apply job branches on. Anything else is refused there too. */
export const TAGS = ['easy-call', 'needs-a-human', 'blocked'] as const;

export type Tag = (typeof TAGS)[number];

export interface PlanEntry {
  /** The issue this entry is for. */
  number: number;
  /** The call. A duplicate takes the tag of the issue it duplicates. */
  tag: Tag;
  /** Only on a duplicate: the oldest issue in the batch it duplicates, which survives. */
  duplicate_of?: number;
  /** The Markdown comment to post on the issue, as-is. */
  comment: string;
}

export interface Plan {
  /** One entry per issue in the batch, every issue exactly once. */
  issues: PlanEntry[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isIssueNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value > 0;

const parseEntry = (value: unknown, index: number): PlanEntry => {
  const at = `issues[${index}]`;
  if (!isRecord(value)) throw new Error(`${at} must be an object.`);
  const { number, tag, duplicate_of, comment } = value;
  if (!isIssueNumber(number)) throw new Error(`${at}.number must be an issue number.`);
  if (typeof tag !== 'string' || !(TAGS as readonly string[]).includes(tag)) {
    throw new Error(`${at}.tag must be one of: ${TAGS.join(', ')}.`);
  }
  if (duplicate_of !== undefined && !isIssueNumber(duplicate_of)) {
    throw new Error(
      `${at}.duplicate_of must be an issue number, or left out when this issue survives.`,
    );
  }
  if (typeof comment !== 'string' || comment.trim() === '') {
    throw new Error(`${at}.comment must be the Markdown to post on the issue, not empty.`);
  }
  return {
    number,
    tag: tag as Tag,
    ...(duplicate_of === undefined ? {} : { duplicate_of }),
    comment: comment.trim(),
  };
};

/** Parses the explore plan, throwing a message the agent can act on when it is wrong. */
export const parsePlan = (value: unknown): Plan => {
  if (!isRecord(value) || !Array.isArray(value.issues)) {
    throw new Error('"issues" must be an array, with one entry per issue in the batch.');
  }
  const issues = value.issues.map(parseEntry);
  const seen = new Set<number>();
  for (const { number } of issues) {
    if (seen.has(number)) throw new Error(`Issue #${number} has more than one entry.`);
    seen.add(number);
  }
  return { issues };
};

export const planSchema = standardSchema(parsePlan);
