import { eraseQueued, posthogPersons } from './analyticsErasure';
import { memoryErasureQueue } from './analyticsErasureFakes';

type Answer = (userIds: string[]) => number;

function postHog(answer: Answer) {
  const requests: string[][] = [];
  const fetch = (async (_url: string, init?: RequestInit) => {
    const userIds: string[] = JSON.parse(String(init?.body)).distinct_ids;
    requests.push(userIds);
    return new Response('{}', { status: answer(userIds) });
  }) as unknown as typeof globalThis.fetch;
  return { erase: posthogPersons({ apiKey: 'phx_personal', projectId: '12345', fetch }), requests };
}

const rejecting =
  (...bad: string[]): Answer =>
  (userIds) =>
    userIds.some((id) => bad.includes(id)) ? 400 : 202;

const users = (count: number, prefix = 'user') =>
  Array.from({ length: count }, (_, i) => `${prefix}-${i}`);

afterEach(() => {
  jest.restoreAllMocks();
});

describe('a batch of erasures PostHog rejects', () => {
  it('is retried one by one: the accepted Users leave the queue, the rejected one stays, and the run fails', async () => {
    const queue = memoryErasureQueue('ada', 'bad', 'bob');
    const { erase, requests } = postHog(rejecting('bad'));

    await expect(eraseQueued(queue, erase)).rejects.toThrow(/400/);

    expect(requests).toEqual([['ada', 'bad', 'bob'], ['ada'], ['bad'], ['bob']]);
    expect([...queue.queued]).toEqual(['bad']);
  });

  it('names no User in the failure it reports', async () => {
    const queue = memoryErasureQueue('ada', 'bad');

    await expect(eraseQueued(queue, postHog(rejecting('bad')).erase)).rejects.toThrow(
      expect.objectContaining({ message: expect.not.stringMatching(/ada|bad/) }),
    );
  });

  it('succeeds when PostHog accepts every User on their own', async () => {
    const queue = memoryErasureQueue('ada', 'bob');
    const { erase } = postHog((userIds) => (userIds.length > 1 ? 400 : 202));

    expect(await eraseQueued(queue, erase)).toEqual({ erased: 2 });
    expect(queue.queued.size).toBe(0);
  });

  it.each([401, 403, 404, 429, 500, 503])(
    'is not retried one by one on a %i, which no User caused',
    async (status) => {
      const queue = memoryErasureQueue('ada', 'bob');
      const { erase, requests } = postHog(() => status);

      await expect(eraseQueued(queue, erase)).rejects.toThrow(String(status));

      expect(requests).toHaveLength(1);
      expect([...queue.queued]).toEqual(['ada', 'bob']);
      expect(queue.rejected.size).toBe(0);
    },
  );

  it('is not retried one by one when PostHog cannot be reached', async () => {
    const queue = memoryErasureQueue('ada', 'bob');
    const erase = jest.fn().mockRejectedValue(new DOMException('timed out', 'TimeoutError'));

    await expect(eraseQueued(queue, erase)).rejects.toThrow('timed out');

    expect(erase).toHaveBeenCalledTimes(1);
  });

  it('stops retrying once PostHog limits the rate, keeping what it already answered', async () => {
    const queue = memoryErasureQueue('ada', 'bad', 'bob', 'cleo');
    const { erase, requests } = postHog((userIds) =>
      userIds[0] === 'bob' ? 429 : rejecting('bad')(userIds),
    );

    await expect(eraseQueued(queue, erase)).rejects.toThrow(/429/);

    expect(requests.slice(1)).toEqual([['ada'], ['bad'], ['bob']]);
    expect([...queue.queued]).toEqual(['bad', 'bob', 'cleo']);
    expect([...queue.rejected]).toEqual(['bad']);
  });
});

describe('the retries of one run', () => {
  it('stop at 100 requests, and the run fails while Users are left', async () => {
    const queue = memoryErasureQueue(...users(150));
    const { erase, requests } = postHog((userIds) => (userIds.length > 1 ? 400 : 202));

    await expect(eraseQueued(queue, erase)).rejects.toThrow(/50/);

    expect(requests).toHaveLength(1 + 100);
    expect(queue.queued.size).toBe(50);
  });

  it('start no request after a minute, so a slow PostHog cannot outlast the function', async () => {
    let clock = 0;
    jest.spyOn(Date, 'now').mockImplementation(() => clock);
    const queue = memoryErasureQueue(...users(20));
    const { erase, requests } = postHog((userIds) => {
      clock += 9000;
      return userIds.length > 1 ? 400 : 202;
    });

    await expect(eraseQueued(queue, erase)).rejects.toThrow();

    expect(requests).toHaveLength(7);
    expect(queue.queued.size).toBe(14);
  });
});

describe('Users PostHog rejected on an earlier run', () => {
  it('are kept out of the batch, so newer Users are erased in one request', async () => {
    const queue = memoryErasureQueue('bad', 'ada', 'bob');
    await queue.reject(['bad']);
    const { erase, requests } = postHog(rejecting('bad'));

    await expect(eraseQueued(queue, erase)).rejects.toThrow(/400/);

    expect(requests).toEqual([['ada', 'bob'], ['bad']]);
    expect([...queue.queued]).toEqual(['bad']);
  });

  it('never starve newer ones, even when they fill every retry', async () => {
    const bad = users(150, 'bad');
    const queue = memoryErasureQueue(...bad);
    const { erase } = postHog(rejecting(...bad));
    await expect(eraseQueued(queue, erase)).rejects.toThrow();
    await expect(eraseQueued(queue, erase)).rejects.toThrow();
    await queue.queue('ada');

    await expect(eraseQueued(queue, erase)).rejects.toThrow();

    expect(queue.queued.has('ada')).toBe(false);
    expect(queue.queued.size).toBe(150);
  });

  it('take turns: those rejected longest ago are retried first', async () => {
    const queue = memoryErasureQueue(...users(150));
    await queue.reject(users(150));
    const { erase, requests } = postHog(() => 400);

    await expect(eraseQueued(queue, erase)).rejects.toThrow();
    await expect(eraseQueued(queue, erase)).rejects.toThrow();

    expect(requests[100]).toEqual(['user-100']);
    expect(new Set(requests.flat()).size).toBe(150);
  });

  it('leave the queue once PostHog accepts them', async () => {
    const queue = memoryErasureQueue('bad');
    await queue.reject(['bad']);

    expect(await eraseQueued(queue, postHog(() => 202).erase)).toEqual({ erased: 1 });
    expect(queue.queued.size).toBe(0);
  });
});
