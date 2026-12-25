import type { ErasureQueue } from '../_shared/analyticsErasure';
import { type Accounts, handleDeleteAccount } from './handler';

function memoryAccounts(seed: {
  tokens: Record<string, string>;
  avatars: Record<string, string[]>;
}) {
  const users = new Set(Object.values(seed.tokens));
  const avatars = new Map(Object.entries(seed.avatars));
  const erasures = new Set<string>();
  const erasureQueue: ErasureQueue = {
    async queue(userId) {
      erasures.add(userId);
    },
    async pending(limit) {
      return [...erasures].slice(0, limit);
    },
    async complete(userIds) {
      for (const id of userIds) erasures.delete(id);
    },
  };
  const accounts: Accounts & {
    users: Set<string>;
    avatars: Map<string, string[]>;
    erasures: Set<string>;
    erased: string[][];
  } = {
    users,
    avatars,
    erasures,
    erased: [],
    erasureQueue,
    erasePersons: async (userIds) => {
      accounts.erased.push(userIds);
    },
    async callerOf(authorization) {
      const userId = seed.tokens[authorization.replace(/^Bearer /, '')];
      return userId && users.has(userId) ? userId : null;
    },
    async removeAvatars(userId) {
      avatars.delete(userId);
    },
    async deleteUser(userId) {
      users.delete(userId);
    },
  };
  return accounts;
}

function backgroundWork() {
  const tasks: Promise<unknown>[] = [];
  return {
    run: (task: Promise<unknown>) => {
      tasks.push(task);
    },
    finished: () => Promise.all(tasks),
    count: () => tasks.length,
  };
}

function deleteRequest(token?: string, method = 'POST'): Request {
  const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
  return new Request('http://localhost/delete-account', { method, headers });
}

const seed = () => ({
  tokens: { 'token-ada': 'ada', 'token-bob': 'bob' },
  avatars: { ada: ['ada/avatar.jpg'], bob: ['bob/avatar.jpg'] },
});

describe('Delete Account', () => {
  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('deletes the caller and their avatar, and no one else', async () => {
    const accounts = memoryAccounts(seed());

    const res = await handleDeleteAccount(deleteRequest('token-ada'), accounts);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ deleted: true });
    expect([...accounts.users]).toEqual(['bob']);
    expect([...accounts.avatars.keys()]).toEqual(['bob']);
  });

  it('refuses a request without a session, deleting nothing', async () => {
    const accounts = memoryAccounts(seed());

    const res = await handleDeleteAccount(deleteRequest(), accounts);

    expect(res.status).toBe(401);
    expect(accounts.users.size).toBe(2);
    expect(accounts.avatars.size).toBe(2);
  });

  it('refuses a token that belongs to no one', async () => {
    const accounts = memoryAccounts(seed());

    const res = await handleDeleteAccount(deleteRequest('token-eve'), accounts);

    expect(res.status).toBe(401);
    expect(accounts.users.size).toBe(2);
  });

  it('only answers POST', async () => {
    const accounts = memoryAccounts(seed());

    const res = await handleDeleteAccount(deleteRequest('token-ada', 'GET'), accounts);

    expect(res.status).toBe(405);
    expect(accounts.users.has('ada')).toBe(true);
  });

  it('keeps the account when its avatar cannot be removed, so the User can try again', async () => {
    const accounts = memoryAccounts(seed());
    accounts.removeAvatars = async () => {
      throw new Error('storage unavailable');
    };

    const res = await handleDeleteAccount(deleteRequest('token-ada'), accounts);

    expect(res.status).toBe(500);
    expect(accounts.users.has('ada')).toBe(true);
  });

  it('fails when the account cannot be deleted', async () => {
    const accounts = memoryAccounts(seed());
    accounts.deleteUser = async () => {
      throw new Error('auth unavailable');
    };

    const res = await handleDeleteAccount(deleteRequest('token-ada'), accounts);

    expect(res.status).toBe(500);
  });

  it('reports the failure as an Error Report for the caller, with the request that carries their consent', async () => {
    const accounts = memoryAccounts(seed());
    const failure = new Error('auth unavailable');
    accounts.deleteUser = async () => {
      throw failure;
    };
    const report = jest.fn();
    const req = deleteRequest('token-ada');

    await handleDeleteAccount(req, accounts, report);

    expect(report).toHaveBeenCalledWith(failure, { status: 500, request: req, userId: 'ada' });
  });

  it('reports nothing when the account is deleted', async () => {
    const report = jest.fn();

    await handleDeleteAccount(deleteRequest('token-ada'), memoryAccounts(seed()), report);

    expect(report).not.toHaveBeenCalled();
  });

  it('removes the avatar before the account, so no photo outlives its User', async () => {
    const accounts = memoryAccounts(seed());
    accounts.deleteUser = async () => {
      throw new Error('auth unavailable');
    };

    await handleDeleteAccount(deleteRequest('token-ada'), accounts);

    expect(accounts.avatars.has('ada')).toBe(false);
  });

  describe('erasing the person from PostHog', () => {
    it('queues the User before deleting them, so the erasure survives the deletion', async () => {
      const accounts = memoryAccounts(seed());
      const queuedBeforeDeletion: boolean[] = [];
      const deleteUser = accounts.deleteUser;
      accounts.deleteUser = async (userId) => {
        queuedBeforeDeletion.push(accounts.erasures.has(userId));
        await deleteUser(userId);
      };

      await handleDeleteAccount(
        deleteRequest('token-ada'),
        accounts,
        () => {},
        () => {},
      );

      expect(queuedBeforeDeletion).toEqual([true]);
    });

    it('with PostHog up, erases the person after answering and empties the queue', async () => {
      const accounts = memoryAccounts(seed());
      const background = backgroundWork();

      const res = await handleDeleteAccount(
        deleteRequest('token-ada'),
        accounts,
        () => {},
        background.run,
      );
      expect(res.status).toBe(200);
      await background.finished();

      expect(accounts.erased).toEqual([['ada']]);
      expect(accounts.erasures.size).toBe(0);
    });

    it('with PostHog failing, still deletes the account and leaves the erasure queued for the retry', async () => {
      const accounts = memoryAccounts(seed());
      accounts.erasePersons = async () => {
        throw new Error('PostHog answered 503');
      };
      const background = backgroundWork();

      const res = await handleDeleteAccount(
        deleteRequest('token-ada'),
        accounts,
        () => {},
        background.run,
      );
      await background.finished();

      expect(res.status).toBe(200);
      expect(accounts.users.has('ada')).toBe(false);
      expect([...accounts.erasures]).toEqual(['ada']);
    });

    it('with PostHog slow, answers before PostHog does', async () => {
      const accounts = memoryAccounts(seed());
      accounts.erasePersons = () => new Promise(() => {});
      const background = backgroundWork();

      const res = await handleDeleteAccount(
        deleteRequest('token-ada'),
        accounts,
        () => {},
        background.run,
      );

      expect(res.status).toBe(200);
      expect(background.count()).toBe(1);
    });

    it('with no PostHog key set, deletes the account and leaves the erasure queued', async () => {
      const accounts = memoryAccounts(seed());
      accounts.erasePersons = null;
      const background = backgroundWork();

      const res = await handleDeleteAccount(
        deleteRequest('token-ada'),
        accounts,
        () => {},
        background.run,
      );
      await background.finished();

      expect(res.status).toBe(200);
      expect(accounts.users.has('ada')).toBe(false);
      expect([...accounts.erasures]).toEqual(['ada']);
    });

    it('erases nothing when the account could not be deleted, so the User can try again', async () => {
      const accounts = memoryAccounts(seed());
      accounts.deleteUser = async () => {
        throw new Error('auth unavailable');
      };
      const background = backgroundWork();

      await handleDeleteAccount(deleteRequest('token-ada'), accounts, () => {}, background.run);
      await background.finished();

      expect(accounts.erased).toEqual([]);
    });

    it('keeps the account when the erasure cannot be queued', async () => {
      const accounts = memoryAccounts(seed());
      accounts.erasureQueue.queue = async () => {
        throw new Error('database unavailable');
      };

      const res = await handleDeleteAccount(deleteRequest('token-ada'), accounts);

      expect(res.status).toBe(500);
      expect(accounts.users.has('ada')).toBe(true);
    });
  });
});
