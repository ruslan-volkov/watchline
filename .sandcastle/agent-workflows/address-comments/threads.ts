import { hasAgentMarker, withAgentMarker } from '../shared/agent-marker';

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
  fromAgent: boolean;
  body: string;
}

export interface PendingThread {
  id: string;
  path: string;
  line: number | null;
  outdated: boolean;
  comments: ThreadComment[];
}

const HAS_WRITE_ACCESS = new Set(['OWNER', 'MEMBER', 'COLLABORATOR']);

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
        HAS_WRITE_ACCESS.has(last.authorAssociation)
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

export const replyBody = ({ reply, commits }: { reply: string; commits: string[] }): string =>
  withAgentMarker(commits.length > 0 ? `${reply}\n\nCommits: ${commits.join(', ')}` : reply);

export const DECISIONS_HEADING = '## Decisions from review';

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
