import { standardSchema } from '../shared/standard-schema';

// The review agent's answer, after it has fixed what it could.
//
// review.ts turns it into the two files agent-review.yml reads: the verdict
// comment (/tmp/review-verdict.md, whose `## Standards:` heading is what marks
// the pull request ready) and the inline review (review-comments.json).

export const STANDARDS_VERDICTS = ['pass', 'fail'] as const;
/** `no spec` when the pull request does not say which ticket it closes. */
export const SPEC_VERDICTS = ['pass', 'fail', 'no spec'] as const;

export type StandardsVerdict = (typeof STANDARDS_VERDICTS)[number];
export type SpecVerdict = (typeof SPEC_VERDICTS)[number];

export interface Axis<V> {
  verdict: V;
  /** Markdown: what is still wrong on this axis, each finding with its source. */
  findings: string;
}

export interface InlineComment {
  /** Repo-relative path, as `git diff` prints it. */
  path: string;
  /** Line in the file as it is at the review's last commit. */
  line: number;
  body: string;
}

export interface Review {
  standards: Axis<StandardsVerdict>;
  spec: Axis<SpecVerdict>;
  /** One line per finding the review fixed in a commit of its own. */
  fixed: string[];
  comments: InlineComment[];
  /**
   * Rules the review wanted to fail the change for that no standard covers,
   * one line each. Candidates for CODING_STANDARDS.md.
   */
  missingRules: string[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim() !== '';

const parseAxis = <V extends string>(
  value: unknown,
  name: string,
  verdicts: readonly V[],
): Axis<V> => {
  if (!isRecord(value)) throw new Error(`"${name}" must be an object.`);
  const { verdict, findings } = value;
  if (typeof verdict !== 'string' || !(verdicts as readonly string[]).includes(verdict)) {
    throw new Error(`${name}.verdict must be one of: ${verdicts.join(', ')}.`);
  }
  if (typeof findings !== 'string') {
    throw new Error(`${name}.findings must be a markdown string (empty when there are none).`);
  }
  if (verdict === 'fail' && findings.trim() === '') {
    throw new Error(`${name}.verdict is "fail", so ${name}.findings must say what is wrong.`);
  }
  return { verdict: verdict as V, findings: findings.trim() };
};

const parseComment = (value: unknown, index: number): InlineComment => {
  const at = `comments[${index}]`;
  if (!isRecord(value)) throw new Error(`${at} must be an object.`);
  const { path, line, body } = value;
  if (
    !isNonEmptyString(path) ||
    path.startsWith('/') ||
    path.startsWith('a/') ||
    path.startsWith('b/')
  ) {
    throw new Error(
      `${at}.path must be a repo-relative path such as "apps/mobile/src/lib/foo.ts".`,
    );
  }
  if (typeof line !== 'number' || !Number.isInteger(line) || line < 1) {
    throw new Error(`${at}.line must be a line number, 1 or more.`);
  }
  if (!isNonEmptyString(body)) throw new Error(`${at}.body must be a non-empty string.`);
  return { path, line, body: body.trim() };
};

/** Parses the agent's review, throwing a message the agent can act on when it is wrong. */
export const parseReview = (value: unknown): Review => {
  if (!isRecord(value)) throw new Error('The review must be a JSON object.');
  const { standards, spec, fixed, comments, missingRules } = value;
  if (!Array.isArray(fixed) || !fixed.every(isNonEmptyString)) {
    throw new Error('"fixed" must be an array of strings (empty when you fixed nothing).');
  }
  if (!Array.isArray(missingRules) || !missingRules.every(isNonEmptyString)) {
    throw new Error(
      '"missingRules" must be an array of strings (empty when every finding had a standard).',
    );
  }
  if (!Array.isArray(comments)) {
    throw new Error('"comments" must be an array (empty when nothing is left to comment on).');
  }
  return {
    standards: parseAxis(standards, 'standards', STANDARDS_VERDICTS),
    spec: parseAxis(spec, 'spec', SPEC_VERDICTS),
    fixed: fixed.map((line) => line.trim()),
    comments: comments.map(parseComment),
    missingRules: missingRules.map((rule) => rule.trim()),
  };
};

export const reviewSchema = standardSchema(parseReview);
