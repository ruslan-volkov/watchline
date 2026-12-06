import { standardSchema } from '../shared/standard-schema';

// The decompose agent's answer: one spec cut into tickets, each with the
// tickets that block it, the same shape /to-tickets publishes.
//
// agent-implement-spec.yml's publish job reads this from tickets.json and creates the issues in
// position order, blockers first, as sub-issues of the spec with native
// "blocked by" links. Positions are unique and every blocker is an earlier
// position, so each blocker exists before the ticket that needs it, and the
// graph has no cycle.

export interface Ticket {
  /** Creation order, from 1. Blockers come first. */
  position: number;
  title: string;
  /** Markdown in the /to-tickets issue template. */
  body: string;
  /** Positions of the tickets that must close before this one can start. */
  blocked_by: number[];
}

export interface TicketPlan {
  tickets: Ticket[];
}

export const MAX_TICKETS = 12;
export const MAX_TITLE_LENGTH = 100;
/** The heading the review workflow checks a pull request against. */
export const ACCEPTANCE_HEADING = '## Acceptance criteria';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isPosition = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1;

const parseTicket = (value: unknown, index: number): Ticket => {
  const at = `tickets[${index}]`;
  if (!isRecord(value)) throw new Error(`${at} must be an object.`);
  const { position, title, body, blocked_by } = value;

  if (!isPosition(position)) throw new Error(`${at}.position must be an integer, 1 or more.`);
  if (typeof title !== 'string' || title.trim() === '') {
    throw new Error(`${at}.title must be a non-empty string.`);
  }
  if (title.trim().includes('\n') || title.trim().length > MAX_TITLE_LENGTH) {
    throw new Error(`${at}.title must be one line of at most ${MAX_TITLE_LENGTH} characters.`);
  }
  if (typeof body !== 'string' || !body.includes(ACCEPTANCE_HEADING)) {
    throw new Error(`${at}.body must be markdown with a "${ACCEPTANCE_HEADING}" section.`);
  }
  if (!Array.isArray(blocked_by) || !blocked_by.every(isPosition)) {
    throw new Error(`${at}.blocked_by must be an array of positions (integers, 1 or more).`);
  }

  return { position, title: title.trim(), body, blocked_by };
};

/** Parses the agent's tickets, throwing a message the agent can act on when they are wrong. */
export const parseTickets = (value: unknown): TicketPlan => {
  if (!isRecord(value) || !Array.isArray(value.tickets)) {
    throw new Error('The answer must be an object with a "tickets" array.');
  }
  if (value.tickets.length === 0 || value.tickets.length > MAX_TICKETS) {
    throw new Error(`The plan must hold between 1 and ${MAX_TICKETS} tickets.`);
  }

  const tickets = value.tickets.map(parseTicket);
  const positions = new Set<number>();
  for (const ticket of tickets) {
    if (positions.has(ticket.position)) {
      throw new Error(`Position ${ticket.position} is used by more than one ticket.`);
    }
    positions.add(ticket.position);
  }
  for (const ticket of tickets) {
    for (const blocker of ticket.blocked_by) {
      if (blocker >= ticket.position || !positions.has(blocker)) {
        throw new Error(
          `Ticket ${ticket.position} is blocked by ${blocker}: a blocker must be an earlier position in this plan.`,
        );
      }
    }
  }

  return { tickets: [...tickets].sort((a, b) => a.position - b.position) };
};

export const ticketsSchema = standardSchema(parseTickets);
