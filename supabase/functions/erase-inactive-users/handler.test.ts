import { memoryErasureQueue } from '../_shared/analyticsErasureFakes';
import { handleEraseInactiveUsers, warnedRecipients } from './handler';
import type { InactiveUsers, SendWarning } from './inactiveUsers';

function scheduledRun(secret = 'cron-secret'): Request {
  return new Request('http://localhost/erase-inactive-users', {
    method: 'POST',
    headers: { 'x-cron-secret': secret },
  });
}

const account = () => ({
  erasureQueue: memoryErasureQueue(),
  removeAvatars: async () => {},
  deleteUser: async () => {},
});

const users = (due: string[]): InactiveUsers => ({
  dueErasure: async () => due,
  toWarn: async () => [
    { userId: 'ines', email: 'ines@test.local', language: 'fr', eraseOn: '2029-07-01' },
  ],
  recordWarning: async () => {},
});

const accepting: SendWarning = async () => {};

beforeEach(() => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('the scheduled run', () => {
  it('refuses a caller without the cron secret, warning and erasing nothing', async () => {
    const send = jest.fn(accepting);
    const deleteUser = jest.fn(async () => {});

    const res = await handleEraseInactiveUsers(scheduledRun('guess'), {
      cronSecret: 'cron-secret',
      users: users(['nora']),
      account: { ...account(), deleteUser },
      send,
    });

    expect(res.status).toBe(401);
    expect(send).not.toHaveBeenCalled();
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it('answers what it did', async () => {
    const res = await handleEraseInactiveUsers(scheduledRun(), {
      cronSecret: 'cron-secret',
      users: users(['nora']),
      account: account(),
      send: accepting,
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ erased: 1, warned: 1, failed: 0 });
  });

  it('fails, and reports it, when one User could not be handled, so the job alert fires', async () => {
    const report = jest.fn();

    const res = await handleEraseInactiveUsers(scheduledRun(), {
      cronSecret: 'cron-secret',
      users: users([]),
      account: account(),
      send: async () => {
        throw new Error('Scaleway answered 503');
      },
      report,
    });

    expect(res.status).toBe(500);
    expect(report).toHaveBeenCalledWith(expect.any(Error), {
      status: 500,
      properties: { erased: 0, warned: 0, failed: 1 },
    });
  });

  it('fails without an email service, erasing only those already warned', async () => {
    const deleteUser = jest.fn(async () => {});

    const res = await handleEraseInactiveUsers(scheduledRun(), {
      cronSecret: 'cron-secret',
      users: users(['nora']),
      account: { ...account(), deleteUser },
      send: null,
    });

    expect(res.status).toBe(500);
    expect(deleteUser).toHaveBeenCalledWith('nora');
  });
});

describe('who may be warned', () => {
  it('is everyone in production', () => {
    expect(warnedRecipients('everyone')).toBeNull();
    expect(warnedRecipients(' Everyone ')).toBeNull();
  });

  it('is only the listed addresses otherwise, as on staging', () => {
    expect(warnedRecipients(' Me@Example.com, other@example.com ,')).toEqual([
      'me@example.com',
      'other@example.com',
    ]);
  });

  it('is nobody when nothing is set, so a local stack warns and erases no one', () => {
    expect(warnedRecipients(undefined)).toEqual([]);
    expect(warnedRecipients('')).toEqual([]);
  });
});
