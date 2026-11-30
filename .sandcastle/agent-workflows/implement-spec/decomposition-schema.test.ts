import { parseQueue } from './decomposition-schema';

const ticket = (position: number, depends_on: number[] = []) => ({
  position,
  title: `Ticket ${position}`,
  body: '## What to build\n\nSomething.\n\n## Acceptance criteria\n\n- [ ] It works',
  shape: 'feature',
  depends_on,
});

describe('parseQueue', () => {
  it('accepts a queue and returns it in position order', () => {
    const queue = parseQueue({ tickets: [ticket(2, [1]), ticket(1)] });

    expect(queue.tickets.map((t) => t.position)).toEqual([1, 2]);
  });

  it('rejects two tickets at the same position', () => {
    expect(() => parseQueue({ tickets: [ticket(1), ticket(1)] })).toThrow(
      'Position 1 is used by more than one ticket.',
    );
  });

  it('rejects a dependency on a later position, which could form a cycle', () => {
    expect(() => parseQueue({ tickets: [ticket(1, [2]), ticket(2)] })).toThrow(
      'Ticket 1 depends on 2',
    );
  });

  it('rejects a dependency on a position the queue does not have', () => {
    expect(() => parseQueue({ tickets: [ticket(1), ticket(3, [2])] })).toThrow(
      'Ticket 3 depends on 2',
    );
  });

  it('rejects a body with no acceptance criteria for the reviewer to check', () => {
    expect(() => parseQueue({ tickets: [{ ...ticket(1), body: 'Do the thing.' }] })).toThrow(
      '## Acceptance criteria',
    );
  });

  it('rejects a shape the workflow does not know', () => {
    expect(() => parseQueue({ tickets: [{ ...ticket(1), shape: 'route-only' }] })).toThrow(
      'shape must be one of',
    );
  });

  it('rejects an empty queue and one longer than 12 tickets', () => {
    const thirteen = Array.from({ length: 13 }, (_, i) => ticket(i + 1));

    expect(() => parseQueue({ tickets: [] })).toThrow('between 1 and 12');
    expect(() => parseQueue({ tickets: thirteen })).toThrow('between 1 and 12');
  });
});
