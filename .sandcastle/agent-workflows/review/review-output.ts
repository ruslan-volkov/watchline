import { withAgentMarker } from '../shared/agent-marker';
import type { InlineComment, Review } from './review-schema';

// Pure functions that turn the agent's review into what agent-review.yml posts.
// No Sandcastle and no git here, so Jest can load them.

/** File path → the lines a pull request review may comment on (the diff's new side). */
export type CommentableLines = Map<string, Set<number>>;

const HUNK_HEADER = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/;

/**
 * The lines GitHub accepts a review comment on, read from `git diff` output:
 * every added or context line inside a hunk, on the new side. GitHub rejects
 * a whole review when one comment falls outside these, so they are checked
 * before posting. Deleted files and quoted (unusual) paths are skipped.
 */
export const commentableLines = (diff: string): CommentableLines => {
  const lines: CommentableLines = new Map();
  let current: Set<number> | undefined;
  let next = 0;
  let inHunk = false;

  for (const text of diff.split('\n')) {
    if (text.startsWith('diff --git ')) {
      current = undefined;
      inHunk = false;
      continue;
    }
    if (!inHunk && text.startsWith('+++ ')) {
      const target = text.slice(4);
      if (target.startsWith('b/')) {
        current = new Set();
        lines.set(target.slice(2), current);
      }
      continue;
    }
    const hunk = HUNK_HEADER.exec(text);
    if (hunk) {
      next = Number(hunk[1]);
      inHunk = true;
      continue;
    }
    if (!inHunk || current === undefined) continue;
    if (text.startsWith('+') || text.startsWith(' ')) {
      current.add(next);
      next += 1;
    }
    // '-' lines are old-side only, and '\ No newline at end of file' is neither.
  }
  return lines;
};

/** Splits the agent's comments into those GitHub will take inline and the rest. */
export const splitComments = (
  comments: InlineComment[],
  lines: CommentableLines,
): { inline: InlineComment[]; outside: InlineComment[] } => {
  const inline: InlineComment[] = [];
  const outside: InlineComment[] = [];
  for (const comment of comments) {
    (lines.get(comment.path)?.has(comment.line) ? inline : outside).push(comment);
  }
  return { inline, outside };
};

/**
 * The verdict comment. Starts with `## Standards: <verdict>`: the workflow marks
 * the pull request ready only when that heading is there. Comments that could
 * not go inline are listed here, so no finding is lost.
 */
export const renderVerdict = (review: Review, outside: InlineComment[]): string => {
  const section = (heading: string, findings: string) =>
    `${heading}\n\n${findings === '' ? 'No findings.' : findings}\n`;

  const parts = [
    section(`## Standards: ${review.standards.verdict}`, review.standards.findings),
    section(`## Spec: ${review.spec.verdict}`, review.spec.findings),
  ];
  if (review.fixed.length > 0) {
    parts.push(`## Fixed in this run\n\n${review.fixed.map((line) => `- ${line}`).join('\n')}\n`);
  }
  if (outside.length > 0) {
    const items = outside.map(
      (comment) => `- \`${comment.path}:${comment.line}\`: ${comment.body.replace(/\n+/g, ' ')}`,
    );
    parts.push(
      `## Comments outside the diff\n\nGitHub only takes inline comments on lines the pull request changed, so these are here instead.\n\n${items.join('\n')}\n`,
    );
  }
  if (review.missingRules.length > 0) {
    parts.push(
      `## Rules this review wanted and could not find\n\nNo standard covers these yet. Each one is a candidate for CODING_STANDARDS.md.\n\n${review.missingRules.map((rule) => `- ${rule}`).join('\n')}\n`,
    );
  }
  return parts.join('\n');
};

/** The body for `POST /repos/{owner}/{repo}/pulls/{number}/reviews`. */
export const reviewRequest = (inline: InlineComment[], commitId: string) => ({
  commit_id: commitId,
  event: 'COMMENT' as const,
  body: 'Findings the review could not fix. The verdict is in the conversation.',
  comments: inline.map(({ path, line, body }) => ({
    path,
    line,
    side: 'RIGHT' as const,
    // So agent-address-comments.yml can tell the finding from the replies to it.
    body: withAgentMarker(body),
  })),
});
