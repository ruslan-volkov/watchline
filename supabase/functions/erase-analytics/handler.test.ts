import type { ErasePersons, ErasureQueue } from '../_shared/analyticsErasure';
import { handleEraseAnalytics } from './handler';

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

function scheduledRun(secret = 'cron-secret'): Request {
  return new Request('http://localhost/erase-analytics', {
    method: 'POST',
    headers: { 'x-cron-secret': secret },
  });
}

const accepting: ErasePersons = async () => {};
const failing: ErasePersons = async () => {
  throw new Error('PostHog answered 503');
};

beforeEach(() => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('the scheduled retry of PostHog erasures', () => {
  it('refuses a caller without the cron secret, erasing nothing', async () => {
    const queue = memoryQueue('ada');
    const erase = jest.fn(accepting);

    const res = await handleEraseAnalytics(scheduledRun('guess'), {
      cronSecret: 'cron-secret',
      queue,
      erase,
    });

    expect(res.status).toBe(401);
    expect(erase).not.toHaveBeenCalled();
    expect([...queue.queued]).toEqual(['ada']);
  });

  it('erases the queued Users and empties the queue when PostHog accepts', async () => {
    const queue = memoryQueue('ada', 'bob');

    const res = await handleEraseAnalytics(scheduledRun(), {
      cronSecret: 'cron-secret',
      queue,
      erase: accepting,
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ erased: 2 });
    expect(queue.queued.size).toBe(0);
  });

  it('fails and reports, keeping the queue, while PostHog fails, then empties it once PostHog is back', async () => {
    const queue = memoryQueue('ada');
    const report = jest.fn();

    const failed = await handleEraseAnalytics(scheduledRun(), {
      cronSecret: 'cron-secret',
      queue,
      erase: failing,
      report,
    });
    expect(failed.status).toBe(500);
    expect(report).toHaveBeenCalledWith(expect.any(Error), { status: 500 });
    expect([...queue.queued]).toEqual(['ada']);

    const retried = await handleEraseAnalytics(scheduledRun(), {
      cronSecret: 'cron-secret',
      queue,
      erase: accepting,
      report,
    });
    expect(retried.status).toBe(200);
    expect(queue.queued.size).toBe(0);
  });

  it('fails, keeping the queue, when no PostHog key is set', async () => {
    const queue = memoryQueue('ada');

    const res = await handleEraseAnalytics(scheduledRun(), {
      cronSecret: 'cron-secret',
      queue,
      erase: null,
    });

    expect(res.status).toBe(500);
    expect([...queue.queued]).toEqual(['ada']);
  });
});
