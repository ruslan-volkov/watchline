import { hasAgentMarker, withAgentMarker } from '../shared/agent-marker';

// Pure functions for agent-address-comments.yml: which review threads the
// agent should act on, the reply it posts in each, and the ticket's record of
// the decisions. No Sandcastle and no git here, so Jest can load them.

/** A thread as the workflow's GraphQL query returns it (`reviewThreads.nodes`). */
export interface RawThread {
  id: string;
  isResolved: boolean;
  isOutdated: boolean;
  path: string;
  line: number | null;
  originalLine: number | null;
  comments: {
    nodes: { body: string; authorAssociation: string; author: { login: string } | null }[];
  };
}

export interface ThreadComment {
  author: string;
  /** Posted by a factory agent: its body carried the agent marker. */
  fromAgent: boolean;
  body: string;
}

/** A thread the agent should act on: what it reads from /tmp/address-threads.json. */
export interface PendingThread {
  id: string;
  path: string;
  /** The line now, or where it was when the thread was opened, if the code moved. */
  line: number | null;
  outdated: boolean;
  comments: ThreadComment[];
}

/**
 * People who can push to the repository. Their replies reach the agent's
 * prompt, so a reply from anyone else does not start any work.
 */
const TRUSTED = new Set(['OWNER', 'MEMBER', 'COLLABORATOR']);

/**
 * The threads a person has answered: open, with a reply after the comment that
 * opened them, and a last comment that is neither the agent's own nor from
 * someone without write access. A thread nobody has replied to is still
 * waiting for its decision.
 */
export const pendingThreads = (threads: RawThread[]): PendingThread[] =>
  threads
    .filter((thread) => {
      const comments = thread.comments.nodes;
      const last = comments.at(-1);
      return (
        !thread.isResolved &&
        comments.length >= 2 &&
        last !== undefined &&
        !hasAgentMarker(last.body) &&
        TRUSTED.has(last.authorAssociation)
      );
    })
    .map((thread) => ({
      id: thread.id,
      path: thread.path,
      line: thread.line ?? thread.originalLine,
      outdated: thread.isOutdated,
      comments: thread.comments.nodes.map((comment) => ({
        author: comment.author?.login ?? 'ghost',
        fromAgent: hasAgentMarker(comment.body),
        body: comment.body.replace(/<!-- factory:agent -->/g, '').trim(),
      })),
    }));

/** The agent's reply in a thread, with its commits, marked as the agent's. */
export const replyBody = ({ reply, commits }: { reply: string; commits: string[] }): string =>
  withAgentMarker(commits.length > 0 ? `${reply}\n\nCommits: ${commits.join(', ')}` : reply);

export const DECISIONS_HEADING = '## Decisions from review';

/**
 * The ticket's body with the decisions added under `## Decisions from review`,
 * each one linked to the pull request it was made on. The review workflow reads
 * the ticket as its spec, so a decision recorded here is not asked again.
 */
export const withDecisions = (body: string, decisions: string[], prNumber: number): string => {
  if (decisions.length === 0) return body;
  const items = decisions.map((decision) => `- ${decision} (#${prNumber})`).join('\n');

  const start = body.indexOf(DECISIONS_HEADING);
  if (start === -1) return `${body.trimEnd()}\n\n${DECISIONS_HEADING}\n\n${items}\n`;

  const afterHeading = start + DECISIONS_HEADING.length;
  const next = body.slice(afterHeading).search(/\n## /);
  const end = next === -1 ? body.length : afterHeading + next;
  const section = body.slice(0, end).trimEnd();
  return `${section}\n${items}\n${next === -1 ? '' : body.slice(end)}`;
};
