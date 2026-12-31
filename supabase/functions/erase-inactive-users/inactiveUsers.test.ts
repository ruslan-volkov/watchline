import type { AccountErasure } from '../_shared/accountErasure';
import { memoryErasureQueue } from '../_shared/analyticsErasureFakes';
import {
  eraseInactiveUsers,
  type InactiveUsers,
  type InactivityWarning,
  MOST_PER_RUN,
  type SendWarning,
} from './inactiveUsers';

const warningFor = (userId: string, language: 'fr' | 'en' = 'en'): InactivityWarning => ({
  userId,
  email: `${userId}@test.local`,
  language,
  eraseOn: '2029-07-01',
});

function memoryInactiveUsers({ due = [], toWarn = [] }: { due?: string[]; toWarn?: string[] }) {
  const recorded: { userId: string; eraseOn: string }[] = [];
  const asked: { due: number[]; toWarn: number[] } = { due: [], toWarn: [] };
  const users: InactiveUsers & { recorded: typeof recorded; asked: typeof asked } = {
    recorded,
    asked,
    async dueErasure(limit) {
      asked.due.push(limit);
      return due.slice(0, limit);
    },
    async toWarn(limit) {
      asked.toWarn.push(limit);
      return toWarn.slice(0, limit).map((id) => warningFor(id));
    },
    async recordWarning(userId, eraseOn) {
      recorded.push({ userId, eraseOn });
    },
  };
  return users;
}

function memoryAccounts(...userIds: string[]) {
  const steps: string[] = [];
  const users = new Set(userIds);
  const erasureQueue = memoryErasureQueue();
  const account: AccountErasure & { users: Set<string>; steps: string[] } = {
    users,
    steps,
    erasureQueue: {
      ...erasureQueue,
      async queue(userId) {
        steps.push(`queue ${userId}`);
        await erasureQueue.queue(userId);
      },
    },
    async removeAvatars(userId) {
      steps.push(`avatars ${userId}`);
    },
    async deleteUser(userId) {
      steps.push(`delete ${userId}`);
      users.delete(userId);
    },
  };
  return account;
}

const accepting = (): SendWarning & { sent: InactivityWarning[] } => {
  const sent: InactivityWarning[] = [];
  return Object.assign(
    async (warning: InactivityWarning) => {
      sent.push(warning);
    },
    { sent },
  );
};

beforeEach(() => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('warning the Users inactive for 3 years', () => {
  it('emails each one and records the warning once the email service accepted it', async () => {
    const users = memoryInactiveUsers({ toWarn: ['ines', 'paul'] });
    const send = accepting();

    const tally = await eraseInactiveUsers({ users, account: memoryAccounts(), send });

    expect(send.sent.map((w) => w.userId)).toEqual(['ines', 'paul']);
    expect(users.recorded).toEqual([
      { userId: 'ines', eraseOn: '2029-07-01' },
      { userId: 'paul', eraseOn: '2029-07-01' },
    ]);
    expect(tally).toEqual({ erased: 0, warned: 2, failed: 0 });
  });

  it('records no warning the email service refused, and goes on with the others', async () => {
    const users = memoryInactiveUsers({ toWarn: ['ines', 'paul'] });
    const send: SendWarning = async (warning) => {
      if (warning.userId === 'ines') throw new Error('Scaleway answered 503');
    };

    const tally = await eraseInactiveUsers({ users, account: memoryAccounts(), send });

    expect(users.recorded.map((r) => r.userId)).toEqual(['paul']);
    expect(tally).toEqual({ erased: 0, warned: 1, failed: 1 });
  });

  it('warns no more Users in one run than its bound', async () => {
    const users = memoryInactiveUsers({});

    await eraseInactiveUsers({ users, account: memoryAccounts(), send: accepting() });

    expect(users.asked.toWarn).toEqual([MOST_PER_RUN]);
  });
});

describe('erasing the Users whose warning has run out', () => {
  it('does what Delete Account does: avatar files, then the PostHog erasure queued, then the User', async () => {
    const account = memoryAccounts('nora', 'bob');
    const users = memoryInactiveUsers({ due: ['nora'] });

    const tally = await eraseInactiveUsers({ users, account, send: accepting() });

    expect(account.steps).toEqual(['avatars nora', 'queue nora', 'delete nora']);
    expect([...account.users]).toEqual(['bob']);
    expect(tally).toEqual({ erased: 1, warned: 0, failed: 0 });
  });

  it('keeps a User whose avatar cannot be removed, and goes on with the others', async () => {
    const account = memoryAccounts('nora', 'oscar');
    const removeAvatars = account.removeAvatars;
    account.removeAvatars = async (userId) => {
      if (userId === 'nora') throw new Error('storage unavailable');
      await removeAvatars(userId);
    };
    const users = memoryInactiveUsers({ due: ['nora', 'oscar'] });

    const tally = await eraseInactiveUsers({ users, account, send: accepting() });

    expect([...account.users]).toEqual(['nora']);
    expect(tally).toEqual({ erased: 1, warned: 0, failed: 1 });
  });

  it('erases no more Users in one run than its bound', async () => {
    const users = memoryInactiveUsers({});

    await eraseInactiveUsers({ users, account: memoryAccounts(), send: accepting() });

    expect(users.asked.due).toEqual([MOST_PER_RUN]);
  });

  it('still warns when an erasure failed', async () => {
    const account = memoryAccounts('nora');
    account.deleteUser = async () => {
      throw new Error('auth unavailable');
    };
    const users = memoryInactiveUsers({ due: ['nora'], toWarn: ['ines'] });

    const tally = await eraseInactiveUsers({ users, account, send: accepting() });

    expect(tally).toEqual({ erased: 0, warned: 1, failed: 1 });
  });
});
