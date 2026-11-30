import { standardSchema } from '../shared/standard-schema';

// The decompose loop's answer: one spec cut into an ordered queue of tickets.
//
// agent-implement-spec.yml reads this from queue.json and creates one issue per
// ticket. It writes `position` and `depends_on` into each body as the
// `Position: N` and `Depends on: a, b` lines its `survey` job parses on every
// run, so the rules below are what keep that parse honest: positions unique,
// and every dependency an earlier position, which also rules out cycles.

export const SHAPES = [
  'prefactor',
  'schema-change',
  'feature',
  'screen',
  'edge-function',
  'cross-cutting',
] as const;

export type Shape = (typeof SHAPES)[number];

export interface QueueTicket {
  position: number;
  title: string;
  body: string;
  shape: Shape;
  depends_on: number[];
}

export interface Queue {
  tickets: QueueTicket[];
}

export const MAX_TICKETS = 12;
export const MAX_TITLE_LENGTH = 100;
/** The heading the review workflow checks a pull request against. */
export const ACCEPTANCE_HEADING = '## Acceptance criteria';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isPositiveInt = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1;

const parseTicket = (value: unknown, index: number): QueueTicket => {
  const at = `tickets[${index}]`;
  if (!isRecord(value)) throw new Error(`${at} must be an object.`);
  const { position, title, body, shape, depends_on } = value;

  if (!isPositiveInt(position)) throw new Error(`${at}.position must be an integer, 1 or more.`);
  if (typeof title !== 'string' || title.trim() === '') {
    throw new Error(`${at}.title must be a non-empty string.`);
  }
  if (title.includes('\n') || title.length > MAX_TITLE_LENGTH) {
    throw new Error(`${at}.title must be one line of at most ${MAX_TITLE_LENGTH} characters.`);
  }
  if (typeof body !== 'string' || !body.includes(ACCEPTANCE_HEADING)) {
    throw new Error(`${at}.body must be markdown with a "${ACCEPTANCE_HEADING}" section.`);
  }
  if (typeof shape !== 'string' || !(SHAPES as readonly string[]).includes(shape)) {
    throw new Error(`${at}.shape must be one of: ${SHAPES.join(', ')}.`);
  }
  if (!Array.isArray(depends_on) || !depends_on.every(isPositiveInt)) {
    throw new Error(`${at}.depends_on must be an array of positions (integers, 1 or more).`);
  }

  return { position, title: title.trim(), body, shape: shape as Shape, depends_on };
};

/** Parses the agent's queue, throwing a message the agent can act on when it is wrong. */
export const parseQueue = (value: unknown): Queue => {
  if (!isRecord(value) || !Array.isArray(value.tickets)) {
    throw new Error('The queue must be an object with a "tickets" array.');
  }
  if (value.tickets.length === 0 || value.tickets.length > MAX_TICKETS) {
    throw new Error(`The queue must hold between 1 and ${MAX_TICKETS} tickets.`);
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
    for (const dependency of ticket.depends_on) {
      if (dependency >= ticket.position || !positions.has(dependency)) {
        throw new Error(
          `Ticket ${ticket.position} depends on ${dependency}: a dependency must be an earlier position in this queue.`,
        );
      }
    }
  }

  return { tickets: [...tickets].sort((a, b) => a.position - b.position) };
};

export const queueSchema = standardSchema(parseQueue);
