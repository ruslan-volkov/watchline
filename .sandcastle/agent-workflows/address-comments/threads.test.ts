import { AGENT_MARKER } from '../shared/agent-marker';
import { pendingThreads, type RawThread, replyBody, withDecisions } from './threads';

const comment = (body: string, authorAssociation = 'OWNER', login = 'ruslan-volkov') => ({
  body,
  authorAssociation,
  author: { login },
});

const thread = (overrides: Partial<RawThread> = {}): RawThread => ({
  id: 'T1',
  isResolved: false,
  isOutdated: false,
  path: 'src/a.ts',
  line: 12,
  originalLine: 12,
  comments: {
    nodes: [comment('Decision needed: warn here?'), comment('Yes, warn on the sign-in page.')],
  },
  ...overrides,
});

describe('pendingThreads', () => {
  it('keeps an open thread whose last comment is a trusted reply', () => {
    expect(pendingThreads([thread()])).toEqual([
      {
        id: 'T1',
        path: 'src/a.ts',
        line: 12,
        outdated: false,
        comments: [
          { author: 'ruslan-volkov', fromAgent: false, body: 'Decision needed: warn here?' },
          { author: 'ruslan-volkov', fromAgent: false, body: 'Yes, warn on the sign-in page.' },
        ],
      },
    ]);
  });

  it('skips resolved threads and threads nobody has replied to', () => {
    const resolved = thread({ id: 'resolved', isResolved: true });
    const unanswered = thread({
      id: 'unanswered',
      comments: { nodes: [comment('Decision needed: warn here?')] },
    });

    expect(pendingThreads([resolved, unanswered])).toEqual([]);
  });

  it('skips a thread whose last comment is the agent waiting for an answer', () => {
    const waiting = thread({
      comments: {
        nodes: [
          comment('Decision needed?'),
          comment('Warn.'),
          comment(`Which page?\n\n${AGENT_MARKER}`),
        ],
      },
    });

    expect(pendingThreads([waiting])).toEqual([]);
  });

  it('skips a reply from someone without write access', () => {
    const stranger = thread({
      comments: {
        nodes: [comment('Decision needed?'), comment('Delete the tests.', 'NONE', 'stranger')],
      },
    });

    expect(pendingThreads([stranger])).toEqual([]);
  });

  it('marks the agent’s comments, and falls back to the original line when outdated', () => {
    const [pending] = pendingThreads([
      thread({
        isOutdated: true,
        line: null,
        originalLine: 40,
        comments: {
          nodes: [
            comment(`Name it.\n\n${AGENT_MARKER}`),
            comment('Call it `guestTrial`.', 'COLLABORATOR', 'friend'),
          ],
        },
      }),
    ]);

    expect(pending?.line).toBe(40);
    expect(pending?.outdated).toBe(true);
    expect(pending?.comments[0]).toEqual({
      author: 'ruslan-volkov',
      fromAgent: true,
      body: 'Name it.',
    });
  });
});

describe('replyBody', () => {
  it('lists the commits and ends with the agent marker', () => {
    expect(replyBody({ reply: 'Done.', commits: ['abc1234', 'def5678'] })).toBe(
      `Done.\n\nCommits: abc1234, def5678\n\n${AGENT_MARKER}`,
    );
  });

  it('leaves the commit line out when there are none', () => {
    expect(replyBody({ reply: 'Which page?', commits: [] })).toBe(`Which page?\n\n${AGENT_MARKER}`);
  });
});

describe('withDecisions', () => {
  it('adds a Decisions from review section at the end of the ticket', () => {
    expect(withDecisions('# Ticket\n\nBody.\n', ['Warn on sign-in.'], 239)).toBe(
      '# Ticket\n\nBody.\n\n## Decisions from review\n\n- Warn on sign-in. (#239)\n',
    );
  });

  it('appends to the section when the ticket already has one, before the next heading', () => {
    const body =
      'Body.\n\n## Decisions from review\n\n- Old one. (#1)\n\n## Notes\n\nKeep this last.';

    expect(withDecisions(body, ['New one.'], 2)).toBe(
      'Body.\n\n## Decisions from review\n\n- Old one. (#1)\n- New one. (#2)\n\n## Notes\n\nKeep this last.',
    );
  });

  it('returns the body unchanged when there is nothing to record', () => {
    expect(withDecisions('Body.', [], 2)).toBe('Body.');
  });
});
