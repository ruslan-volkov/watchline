import type { Caller } from '../_shared/caller';
import { senderOf } from './sender';

const user: Caller = { id: 'user-1', is_anonymous: false };
const guest: Caller = { id: 'guest-1', is_anonymous: true };

function request(body: unknown, authorization = 'Bearer token'): Request {
  return new Request('http://localhost/recommend-media', {
    method: 'POST',
    headers: { Authorization: authorization },
    body: JSON.stringify(body),
  });
}

const recommending = { mediaId: 'media-1', recipientIds: ['friend-1'] };
const nudging = { recommendationId: 'rec-1', message: 'Alors ?' };

describe('senderOf', () => {
  it.each([
    ['a new Recommendation', recommending],
    ['a Nudge', nudging],
  ])('refuses a Guest sending %s with 403, before reading the request', async (_, body) => {
    const req = request(body);

    const result = await senderOf(req, async () => guest);

    expect('refusal' in result && result.refusal.status).toBe(403);
    if ('refusal' in result) expect(await result.refusal.json()).toEqual({ error: 'guest' });
    expect(req.bodyUsed).toBe(false);
  });

  it('lets a User through as the sender, with the token from the request', async () => {
    const getUser = jest.fn(async () => user);

    expect(await senderOf(request(recommending), getUser)).toEqual({ sender: user });
    expect(getUser).toHaveBeenCalledWith('Bearer token');
  });

  it('treats a user without the flag as a User', async () => {
    const older: Caller = { id: 'user-2' };

    expect(await senderOf(request(nudging), async () => older)).toEqual({ sender: older });
  });

  it('refuses a request without a token with 401, without asking who it is', async () => {
    const getUser = jest.fn(async () => user);

    const result = await senderOf(request(nudging, ''), getUser);

    expect('refusal' in result && result.refusal.status).toBe(401);
    expect(getUser).not.toHaveBeenCalled();
  });

  it('refuses a token that names no user with 401', async () => {
    const result = await senderOf(request(recommending), async () => null);

    expect('refusal' in result && result.refusal.status).toBe(401);
  });
});
