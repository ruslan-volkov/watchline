import { parseTickets } from './tickets-schema';

const ticket = (position: number, blocked_by: number[] = []) => ({
  position,
  title: `Ticket ${position}`,
  body: '## What to build\n\nSomething.\n\n## Acceptance criteria\n\n- [ ] It works',
  blocked_by,
});

describe('parseTickets', () => {
  it('accepts tickets and returns them blockers first, titles trimmed', () => {
    const plan = parseTickets({ tickets: [ticket(2, [1]), { ...ticket(1), title: ' First ' }] });

    expect(plan.tickets.map((t) => t.position)).toEqual([1, 2]);
    expect(plan.tickets[0].title).toBe('First');
    expect(plan.tickets[1].blocked_by).toEqual([1]);
  });

  it('rejects two tickets at the same position', () => {
    expect(() => parseTickets({ tickets: [ticket(1), ticket(1)] })).toThrow(
      'Position 1 is used by more than one ticket.',
    );
  });

  it('rejects a blocker at a later position, which could form a cycle', () => {
    expect(() => parseTickets({ tickets: [ticket(1, [2]), ticket(2)] })).toThrow(
      'Ticket 1 is blocked by 2',
    );
  });

  it('rejects a blocker the plan does not have', () => {
    expect(() => parseTickets({ tickets: [ticket(1), ticket(3, [2])] })).toThrow(
      'Ticket 3 is blocked by 2',
    );
  });

  it('rejects a body with no acceptance criteria for the reviewer to check', () => {
    expect(() => parseTickets({ tickets: [{ ...ticket(1), body: 'Do the thing.' }] })).toThrow(
      '## Acceptance criteria',
    );
  });

  it('rejects a title over one line or 100 characters', () => {
    expect(() => parseTickets({ tickets: [{ ...ticket(1), title: 'a\nb' }] })).toThrow(
      'one line of at most 100 characters',
    );
    expect(() => parseTickets({ tickets: [{ ...ticket(1), title: 'x'.repeat(101) }] })).toThrow(
      'one line of at most 100 characters',
    );
  });

  it('rejects blockers that are not a list of positions', () => {
    expect(() => parseTickets({ tickets: [{ ...ticket(1), blocked_by: '2' }] })).toThrow(
      'tickets[0].blocked_by must be an array of positions',
    );
  });

  it('rejects an empty plan and one longer than 12 tickets', () => {
    const thirteen = Array.from({ length: 13 }, (_, i) => ticket(i + 1));

    expect(() => parseTickets({ tickets: [] })).toThrow('between 1 and 12');
    expect(() => parseTickets({ tickets: thirteen })).toThrow('between 1 and 12');
  });
});
