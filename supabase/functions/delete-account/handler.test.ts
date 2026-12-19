import { type Accounts, handleDeleteAccount } from './handler';

function memoryAccounts(seed: {
  tokens: Record<string, string>;
  avatars: Record<string, string[]>;
}) {
  const users = new Set(Object.values(seed.tokens));
  const avatars = new Map(Object.entries(seed.avatars));
  const accounts: Accounts & { users: Set<string>; avatars: Map<string, string[]> } = {
    users,
    avatars,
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
});
