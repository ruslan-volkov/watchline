import { type Caller, requireCaller } from './caller';

const ada: Caller = { id: 'ada' };

const asking = (authorization?: string) =>
  new Request('http://localhost/things', {
    method: 'POST',
    headers: authorization === undefined ? {} : { Authorization: authorization },
  });

async function refusalOf(req: Request, callerOf: () => Promise<Caller | null>) {
  const checked = await requireCaller(req, callerOf);
  if (!('refusal' in checked)) throw new Error('the caller was let through');
  const { refusal } = checked;
  return {
    status: refusal.status,
    type: refusal.headers.get('Content-Type'),
    body: await refusal.text(),
  };
}

const unauthorized = { status: 401, type: 'application/json', body: '{"error":"unauthorized"}' };

describe('requireCaller', () => {
  it('names the caller a token belongs to', async () => {
    const callerOf = jest.fn(async () => ada);

    expect(await requireCaller(asking('Bearer token'), callerOf)).toEqual({ caller: ada });
    expect(callerOf).toHaveBeenCalledWith('Bearer token');
  });

  it.each([
    ['no token', undefined],
    ['another scheme', 'Basic token'],
  ])('refuses %s without asking who it is', async (_, authorization) => {
    const callerOf = jest.fn(async () => ada);

    expect(await refusalOf(asking(authorization), callerOf)).toEqual(unauthorized);
    expect(callerOf).not.toHaveBeenCalled();
  });

  it('refuses a token that belongs to no one', async () => {
    expect(await refusalOf(asking('Bearer token'), async () => null)).toEqual(unauthorized);
  });
});
