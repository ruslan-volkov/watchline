import {
  type ErasureQueue,
  eraseNow,
  eraseQueued,
  POSTHOG_PERSONS_HOST,
  posthogPersons,
  posthogPersonsFromEnv,
} from './analyticsErasure';

function memoryQueue(...userIds: string[]) {
  const queued = new Set(userIds);
  const queue: ErasureQueue & { queued: Set<string> } = {
    queued,
    async queue(userId) {
      queued.add(userId);
    },
    async pending(limit) {
      return [...queued].slice(0, limit);
    },
    async complete(ids) {
      for (const id of ids) queued.delete(id);
    },
  };
  return queue;
}

function postHogAnswering(...statuses: number[]) {
  const requests: { url: string; init: RequestInit }[] = [];
  const fetch = jest.fn(async (url: string | URL | Request, init?: RequestInit) => {
    requests.push({ url: String(url), init: init ?? {} });
    const status = statuses.length > 1 ? (statuses.shift() as number) : statuses[0];
    return new Response(JSON.stringify({ persons_queued_for_deletion: 1 }), { status });
  });
  return { fetch: fetch as unknown as typeof globalThis.fetch, requests };
}

const erasing = (fetch: typeof globalThis.fetch, timeoutMs?: number) =>
  posthogPersons({ apiKey: 'phx_personal', projectId: '12345', fetch, timeoutMs });

beforeEach(() => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('erasing persons in PostHog', () => {
  it("asks PostHog's private API to delete the persons and their events, by user id", async () => {
    const posthog = postHogAnswering(202);

    await erasing(posthog.fetch)(['ada', 'bob']);

    expect(posthog.requests).toHaveLength(1);
    const [{ url, init }] = posthog.requests;
    expect(url).toBe('https://eu.posthog.com/api/projects/12345/persons/bulk_delete/');
    expect(init.method).toBe('POST');
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer phx_personal');
    expect(JSON.parse(String(init.body))).toEqual({
      distinct_ids: ['ada', 'bob'],
      delete_events: true,
    });
  });

  it('uses the private host, not the ingestion host', () => {
    expect(POSTHOG_PERSONS_HOST).toBe('https://eu.posthog.com');
  });

  it('fails when PostHog refuses', async () => {
    const posthog = postHogAnswering(503);

    await expect(erasing(posthog.fetch)(['ada'])).rejects.toThrow(/503/);
  });

  it('gives up on a PostHog that never answers', async () => {
    const stalled = ((_url: string, init?: RequestInit) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
      })) as unknown as typeof globalThis.fetch;

    await expect(erasing(stalled, 10)(['ada'])).rejects.toThrow();
  });

  it('is not configured without the personal API key or the project id', () => {
    const env = (values: Record<string, string>) => (name: string) => values[name];

    expect(posthogPersonsFromEnv(env({ POSTHOG_PROJECT_ID: '12345' }))).toBeNull();
    expect(posthogPersonsFromEnv(env({ POSTHOG_PERSONAL_API_KEY: 'phx_personal' }))).toBeNull();
    expect(
      posthogPersonsFromEnv(
        env({ POSTHOG_PERSONAL_API_KEY: 'phx_personal', POSTHOG_PROJECT_ID: '12345' }),
      ),
    ).toEqual(expect.any(Function));
  });
});

describe('erasing a deleted User right away', () => {
  it('leaves the queue once PostHog accepts', async () => {
    const queue = memoryQueue('ada');

    await eraseNow('ada', queue, erasing(postHogAnswering(202).fetch));

    expect(queue.queued.size).toBe(0);
  });

  it('stays queued for the retry when PostHog fails, without throwing', async () => {
    const queue = memoryQueue('ada');

    await eraseNow('ada', queue, erasing(postHogAnswering(500).fetch));

    expect([...queue.queued]).toEqual(['ada']);
  });

  it('stays queued, sending nothing, when PostHog is not configured', async () => {
    const queue = memoryQueue('ada');

    await eraseNow('ada', queue, null);

    expect([...queue.queued]).toEqual(['ada']);
  });
});

describe('retrying the queued erasures', () => {
  it('erases every queued User in one request and empties the queue', async () => {
    const queue = memoryQueue('ada', 'bob');
    const posthog = postHogAnswering(202);

    expect(await eraseQueued(queue, erasing(posthog.fetch))).toEqual({ erased: 2 });

    expect(JSON.parse(String(posthog.requests[0].init.body)).distinct_ids).toEqual(['ada', 'bob']);
    expect(queue.queued.size).toBe(0);
  });

  it('keeps the queue when PostHog fails, and empties it on the next run once PostHog is back', async () => {
    const queue = memoryQueue('ada');
    const erase = erasing(postHogAnswering(502, 202).fetch);

    await expect(eraseQueued(queue, erase)).rejects.toThrow(/502/);
    expect([...queue.queued]).toEqual(['ada']);

    expect(await eraseQueued(queue, erase)).toEqual({ erased: 1 });
    expect(queue.queued.size).toBe(0);
  });

  it('sends nothing when the queue is empty', async () => {
    const posthog = postHogAnswering(202);

    expect(await eraseQueued(memoryQueue(), erasing(posthog.fetch))).toEqual({ erased: 0 });
    expect(posthog.requests).toHaveLength(0);
  });

  it('takes at most 1000 Users a run, the most PostHog accepts in one request', async () => {
    const ids = Array.from({ length: 1001 }, (_, i) => `user-${i}`);
    const queue = memoryQueue(...ids);
    const posthog = postHogAnswering(202);

    expect(await eraseQueued(queue, erasing(posthog.fetch))).toEqual({ erased: 1000 });
    expect([...queue.queued]).toEqual(['user-1000']);
  });

  it('fails, keeping the queue, when PostHog is not configured', async () => {
    const queue = memoryQueue('ada');

    await expect(eraseQueued(queue, null)).rejects.toThrow(/POSTHOG_PERSONAL_API_KEY/);
    expect([...queue.queued]).toEqual(['ada']);
  });
});
